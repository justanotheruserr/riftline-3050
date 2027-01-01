"""Private operations console. Accessible through the operator's SSH forward."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import re
import secrets
import time

root = Path('/opt/riftline')
stats = root/'stats'
control = root/'control'
host = '127.0.0.1:3060'
token = secrets.token_urlsafe(32)
assets = {'/': 'admin.html', '/console.js': 'console.js', '/console.css': 'console.css'}


def read(path):
    return json.loads(path.read_text())


def snapshot():
    builds = []
    for path in sorted((root/'releases').glob('*/manifest.json'), key=lambda item: item.stat().st_mtime, reverse=True):
        info = read(path)
        builds.append({key: info[key] for key in ('build','version','protocol','changed','bytes')})
    live = read(stats/'live.json')
    request = read(control/'request')
    feed = stats/'rooms.json'
    current = live['updated'] > time.time()-12 and request['id'] == live['request']
    if live['updated'] <= time.time()-12:
        live['state'] = 'Relay unavailable'
    elif request['id'] != live['request']:
        live['state'] = 'Update requested'
    elif live['state'].startswith('Update failed'):
        current = True
    elif live['state'] != 'Online':
        current = False
    protocol = next((item['protocol'] for item in builds if item['build'] == live['active']), 0)
    available = current and feed.exists() and feed.stat().st_mtime > time.time()-14
    data = read(feed) if available else {}
    available = available and data.get('protocol') == protocol
    rooms = data.get('rooms', []) if available else []
    log = control/'history'
    history = [json.loads(row) for row in log.read_text().splitlines()[-8:]] if log.exists() else []
    return dict(live=live, builds=builds, rooms=rooms, available=available, history=history,
                canSwitch=current and not rooms and available, token=token)


class Console(BaseHTTPRequestHandler):
    def send(self, code, data, mime='application/json'):
        if mime == 'application/json':
            data = json.dumps(data).encode()
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get('Host') != host:
            return self.send_error(403)
        if self.path == '/status':
            return self.send(200, snapshot())
        if self.path not in assets:
            return self.send_error(404)
        path = Path(__file__).with_name(assets[self.path])
        self.send(200, path.read_bytes(), {'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.suffix])

    def do_POST(self):
        if (self.headers.get('Host') != host or self.headers.get('Origin') != 'http://'+host
                or self.path != '/activate' or self.headers.get('X-Operator') != token
                or self.headers.get_content_type() != 'application/json'
                or not re.fullmatch(r'[1-9]\d{0,2}', self.headers.get('Content-Length',''))):
            return self.send_error(403)
        try:
            body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            target = body['build']
        except (ValueError, KeyError, TypeError):
            return self.send_error(400)
        state = snapshot()
        if target not in [item['build'] for item in state['builds']]:
            return self.send_error(404)
        if not state['canSwitch'] or body.get('from') != state['live']['active'] or body['from'] == target:
            return self.send(409, dict(error='The release changed or a match is active. Refresh and check again.'))
        request = dict(build=target, id=secrets.token_hex(12), previous=body['from'], time=int(time.time()))
        temp = control/'next'
        temp.write_text(json.dumps(request))
        temp.replace(control/'request')
        with (control/'history').open('a') as output:
            output.write(json.dumps(request)+'\n')
        self.send(202, dict(queued=target))

    def setup(self):
        super().setup()
        self.connection.settimeout(4)


HTTPServer(('127.0.0.1',3060),Console).serve_forever()
