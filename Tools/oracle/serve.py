"""Serve versioned game files alongside the live command relay."""
import json
import mimetypes
from pathlib import Path
import os
import re
import shutil
import sys
import threading
import time
from urllib.parse import parse_qs, urlsplit

root = Path(os.environ['RIFTLINE_ROOT'])
sys.path.insert(0, str(root))
import LAN

manifest = json.loads((root/'manifest.json').read_text())
files = {name: digest for name, digest in manifest['files'].items() if name in LAN.FILES or name == 'Atlas.html'}
info = {key: manifest[key] for key in ('version', 'build', 'protocol')}
models = {name: digest for name, digest in files.items() if name.startswith('GLB/')}
bootstrap = '<script>window.RIFTLINE_BUILD=' + json.dumps(info['build']) + ';window.RIFTLINE_ASSETS=' + json.dumps(models).replace('<', '\\u003c') + '</script>'


def html(name):
    def stamp(match):
        path = match[2]
        if path not in files or path.endswith('.html'):
            return match[0]
        return match[1] + path + '?v=' + files[path] + match[3]
    raw = (root/name).read_text(encoding='utf8')
    raw = re.sub(r"""((?:src|href)=["'])([^"']+)(["'])""", stamp, raw)
    return raw.replace('<head>', '<head>' + bootstrap, 1).encode()


pages = {name: html(name) for name in files if name.endswith('.html')}
catalog = root/'delivery/index.json'
if catalog.exists():
    for source, parts in json.loads(catalog.read_text()).items():
        original = f'<script src="{source}?v={files[source]}"></script>'.encode()
        scripts = ''.join(f'<script src="{name}?v={digest}"></script>' for name,digest in parts.items())
        if original not in pages['Play.html']:
            raise ValueError('Asset tag not found for '+source)
        pages['Play.html'] = pages['Play.html'].replace(original, scripts.encode())
        files.update(parts)


class Delivery(LAN.Relay):
    def end_headers(self):
        if self.path == '/version.json':
            self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def do_GET(self):
        url = urlsplit(self.path)
        name = url.path.strip('/') or 'Play.html'
        if name == 'healthz':
            return self.reply(dict(info, status='ok'))
        if name == 'version.json':
            return self.reply(info)
        if name == 'manifest.json':
            return self.reply(dict(info, files=files))
        if name not in files:
            return super().do_GET()
        if name in pages:
            raw = url.query == 'raw=' + files[name]
            data = (root/name).read_bytes() if raw else pages[name]
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream' if raw else 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(data)
            return
        digest = files[name]
        requested = parse_qs(url.query).get('v', [None])[0]
        if requested and requested != digest:
            return self.send_error(409, 'Refresh to load the active release')
        path = root/name
        etag = 'W/"'+digest+'"'
        unchanged = self.headers.get('If-None-Match') == etag
        self.send_response(304 if unchanged else 200)
        self.send_header('Cache-Control', 'public, max-age=31536000, immutable' if requested else 'no-cache')
        self.send_header('ETag', etag)
        self.send_header('Vary', 'Accept-Encoding')
        if unchanged:
            return self.end_headers()
        self.send_header('Content-Type', mimetypes.guess_type(name)[0] or 'application/octet-stream')
        zipped = root/(name+'.gz')
        if 'gzip' in self.headers.get('Accept-Encoding','') and zipped.exists():
            self.send_header('Content-Encoding', 'gzip')
            path = zipped
        self.send_header('Content-Length', str(path.stat().st_size))
        self.end_headers()
        if self.command != 'HEAD':
            with path.open('rb') as stream:
                shutil.copyfileobj(stream, self.wfile, 262144)


dispatch = LAN.handle


def accept_orders(data):
    if manifest.get('requireBuild') and isinstance(data, dict) and data.get('action') in ('create','join'):
        if data.get('build') != info['build']:
            return dict(error='Game version changed. Update before joining.', requiredBuild=info['build'])
    if isinstance(data, dict) and data.get('action') == 'create' and Path('/stats/draining').exists():
        raise ValueError('Server updating. Refresh the lobby in a moment.')
    return dispatch(data)


def legacy_feed():
    while True:
        now = time.monotonic()
        rooms = []
        with LAN.LOCK:
            for room in LAN.ROOMS.values():
                if room['left'] is not None or now-max(room['seen'])>LAN.LOADING_GRACE:
                    continue
                players = [dict(seat=index, faction=side, connected=now-room['seen'][index]<5)
                           for index, side in enumerate(room['sides'])]
                rooms.append(dict(players=players, mode=room['rules']['mode'], theme=room['theme'],
                                  seconds=int(now-room['created']), started=room['start'] is not None))
        temp = Path('/stats/legacy.tmp')
        temp.write_text(json.dumps(dict(protocol=LAN.PROTOCOL, rooms=rooms)))
        temp.chmod(0o640)
        temp.replace('/stats/rooms.json')
        time.sleep(5)


if not hasattr(LAN, 'stats_feed'):
    threading.Thread(target=legacy_feed, daemon=True).start()
LAN.handle = accept_orders
LAN.Relay = Delivery
LAN.main()
