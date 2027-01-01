"""Resolve a compatible Windows host and game before opening the server window."""
import hashlib
import json
import os
from pathlib import Path
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from uuid import uuid4

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

PUBLIC_KEY = bytes.fromhex('316bf02477defe130439dce9f1f39fa6b0e1b7f618ab9f7960de6d592eadca25')
ORIGIN = 'https://riftline.129-225-73-191.sslip.io'
RELEASES = 'https://github.com/justanotheruserr/riftline-3050/releases/download/v'
EXE = 'RiftlineHost.exe'
RECORD = 'RiftlineHost.json'
MAX_HOST = 64 * 1024 * 1024
BUILD = re.compile(r'([0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6})(?:-r[1-9][0-9]{0,5})?')
DIGEST = re.compile('[a-f0-9]{64}')
ASSET = re.compile(r'(?:Play\.html|index\.html|Atlas\.html|roster\.js|viewer\.js|vendor/(?:three-r180\.js|LICENSE\.txt)|'
                   r'RTS/[\w-]+\.(?:js|css)|RTS/regions/[\w-]+\.jpg|GLB/[A-Z0-9-]+\.glb|(?:Views|Studio)/[\w-]+\.png|Blender/[\w-]+\.blend)', re.ASCII)
REQUIRED = {'Play.html', 'RTS/version.js', 'RTS/game.js', 'RTS/net.js', 'RTS/sim.js',
            'GLB/US-01.glb', 'vendor/three-r180.js'}


class ReleaseRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urlsplit(newurl)
        if (not req.full_url.startswith(RELEASES) or target.scheme != 'https'
                or target.netloc not in ('release-assets.githubusercontent.com', 'objects.githubusercontent.com')):
            raise ValueError('Unexpected download redirect')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url, limit):
    request = Request(url, headers={'Cache-Control':'no-cache', 'User-Agent':'RiftlineHost/1'})
    with build_opener(ReleaseRedirect()).open(request, timeout=5 if limit < 10000 else 30) as response:
        if response.status != 200:
            raise ValueError('Incomplete download')
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError('Download exceeds the size limit')
        return data


def signed_bytes(record):
    return b'RiftlineHost/win-x64/v1\n' + json.dumps(record, sort_keys=True, separators=(',', ':')).encode('ascii')


def verify_record(envelope, version, protocol):
    record = envelope['record']
    if (record['version'] != version or record['protocol'] != protocol
            or type(record['size']) is not int or not 0 < record['size'] <= MAX_HOST
            or not DIGEST.fullmatch(record['sha256'])):
        raise ValueError('Incompatible host release')
    try:
        Ed25519PublicKey.from_public_bytes(PUBLIC_KEY).verify(bytes.fromhex(envelope['signature']), signed_bytes(record))
    except InvalidSignature as error:
        raise ValueError('Host signature verification failed') from error
    return record


def validate(info):
    match = BUILD.fullmatch(info['build'])
    if not match or info['version'] != match[1] or type(info['protocol']) is not int or info['protocol'] < 1:
        raise ValueError('Invalid release information')
    return {key:info[key] for key in ('build', 'version', 'protocol')}


def inventory(manifest, info):
    if validate(manifest) != info:
        raise ValueError('Game release changed')
    files = {name:digest for name,digest in manifest['files'].items() if not name.startswith('delivery/')}
    if not REQUIRED.issubset(files) or len(files) > 3000 or len({s.lower() for s in files}) != len(files):
        raise ValueError('Incomplete game manifest')
    for name, digest in files.items():
        if not ASSET.fullmatch(name) or Path(name).is_reserved() or not DIGEST.fullmatch(digest):
            raise ValueError('Invalid game file')
    return files


def matches(path, expected):
    if not path.is_file() or path.is_symlink():
        return False
    with path.open('rb') as source:
        digest = hashlib.sha256()
        for chunk in iter(lambda:source.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest() == expected


def materialize(destination, candidates, url, digest, limit):
    destination.parent.mkdir(parents=True, exist_ok=True)
    for original in candidates:
        if matches(original, digest):
            try:
                os.link(original, destination)
            except OSError:
                shutil.copyfile(original, destination)
            return False
    content = fetch(url, limit)
    if hashlib.sha256(content).hexdigest() != digest:
        raise ValueError('File verification failed')
    destination.write_bytes(content)
    return True


def activated(cache, bundled):
    try:
        name = (cache/'current').read_text(encoding='ascii')
        if not re.fullmatch('[0-9a-f]{32}', name):
            return None
        folder = cache/name
        manifest = json.loads((folder/'game.json').read_bytes())
        info = validate(manifest)
        if tuple(map(int,info['version'].split('.'))) < tuple(map(int,bundled['version'].split('.'))):
            return None
        binary = None
        if (info['version'],info['protocol']) != (bundled['version'],bundled['protocol']):
            record = verify_record(json.loads((folder/RECORD).read_bytes()), info['version'], info['protocol'])
            binary = folder/EXE
            if binary.stat().st_size != record['size'] or not matches(binary,record['sha256']):
                return None
        game = folder/'game'
        if not all(matches(game/name,digest) for name,digest in inventory(manifest,info).items()):
            return None
        return info, game, binary
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError):
        return None


def latest():
    return validate(json.loads(fetch(ORIGIN+'/version.json',4096)))


def probe(binary, game, info):
    env = dict(os.environ, RIFTLINE_ROOT=str(game), PYINSTALLER_RESET_ENVIRONMENT='1')
    subprocess.run([str(binary),'--check-host',info['version'],str(info['protocol'])],
                   env=env,cwd=binary.parent,timeout=40,check=True,
                   stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)


def prepare(cache, bundled, sources, previous, progress):
    info = latest()
    version, protocol = info['version'], info['protocol']
    floor = previous[0]['version'] if previous else bundled['version']
    if tuple(map(int,version.split('.'))) < tuple(map(int,floor.split('.'))):
        raise ValueError('Refusing an older host')
    if previous and previous[0] == info:
        return previous
    manifest = json.loads(fetch(ORIGIN+'/manifest.json', 2000000))
    files = inventory(manifest,info)
    cache.mkdir(parents=True, exist_ok=True)
    name = uuid4().hex
    folder = cache/name
    with tempfile.TemporaryDirectory(dir=cache) as scratch:
        stage = Path(scratch)/'next'
        stage.mkdir()
        binary = None
        if (version,protocol) != (bundled['version'],bundled['protocol']):
            progress('Checking host ' + version)
            url = RELEASES+version+'/'
            envelope = json.loads(fetch(url+RECORD,4096))
            record = verify_record(envelope,version,protocol)
            progress('Updating host ' + version)
            existing = [previous[2]] if previous and previous[2] else []
            materialize(stage/EXE,existing,url+EXE,record['sha256'],record['size'])
            if (stage/EXE).stat().st_size != record['size']:
                raise ValueError('Incorrect host size')
            (stage/RECORD).write_text(json.dumps(envelope),encoding='ascii')
            binary = folder/EXE
        roots = list(dict.fromkeys(([previous[1]] if previous else [])+sources))
        for index,(asset,digest) in enumerate(files.items()):
            if index%10 == 0:
                progress('Checking game files   '+str(100*index//len(files))+'%')
            query = '?raw=' if asset.endswith('.html') else '?v='
            materialize(stage/'game'/asset, (root/asset for root in roots),
                        ORIGIN+'/'+asset+query+digest, digest, 64000000)
        if binary:
            progress('Verifying host compatibility')
            probe(stage/EXE,stage/'game',info)
        if latest() != info:
            raise ValueError('Release changed during update')
        (stage/'game.json').write_text(json.dumps(dict(info,files=files)),encoding='ascii')
        stage.rename(folder)
        try:
            pointer = Path(scratch)/'current'
            pointer.write_text(name,encoding='ascii')
            pointer.replace(cache/'current')
        except OSError:
            shutil.rmtree(folder,ignore_errors=True)
            raise
    return info, folder/'game', binary


def sources_for(game):
    roots = []
    if os.environ.get('RIFTLINE_INSTALLED_GAME'):
        roots.append(Path(os.environ['RIFTLINE_INSTALLED_GAME']))
    if os.environ.get('APPDATA'):
        patches = Path(os.environ['APPDATA'])/'Riftline 3050'/'game-releases'
        try:
            active = (patches/'current').read_text(encoding='ascii')
            if re.fullmatch('[0-9a-f-]{36}',active):
                roots.append(patches/active)
        except (OSError,ValueError):
            pass
    roots.append(game)
    return [root for root in roots if root.is_absolute() and (root/'Play.html').is_file()]


def fallback(roots, bundled):
    for root in roots:
        try:
            version = (root/'RTS/version.js').read_text(encoding='utf8')
            if "window.RIFTLINE_VERSION='"+bundled['version']+"'" in version and all((root/name).is_file() for name in REQUIRED):
                return bundled, root, None
        except (OSError, ValueError):
            continue
    return None


def resolve(cache, bundled, roots, progress):
    previous = activated(cache,bundled)
    try:
        return prepare(cache,bundled,roots,previous,progress), ''
    except Exception:
        usable = previous or fallback(roots,bundled)
        if not usable:
            raise RuntimeError('No compatible game files are available. Check your connection and reopen the host.') from None
        return usable, 'Update unavailable. Using installed version '+usable[0]['version']+'. Reopen the host to retry.'


def run_runtime(binary, game, host_dir, notice):
    env = dict(os.environ, RIFTLINE_ROOT=str(game), RIFTLINE_HOST_NOTICE=notice,
               PYINSTALLER_RESET_ENVIRONMENT='1')
    return subprocess.run([str(binary),'--host-runtime'],cwd=host_dir,env=env,
                          stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode


def start(game, host_dir):
    import ctypes
    import tkinter as tk
    from tkinter import messagebox
    ctypes.windll.user32.SetProcessDPIAware()
    cache = Path(os.environ['LOCALAPPDATA'])/'Riftline 3050'/'host-releases'
    bundled = json.loads((Path(sys._MEIPASS)/'host-release.json').read_bytes())
    root = tk.Tk()
    root.title('Riftline 3050 | Host update')
    root.iconbitmap(str(Path(sys._MEIPASS)/'riftline.ico'))
    root.resizable(False,False)
    root.configure(bg='#0a171e')
    tk.Label(root,text='RIFTLINE   /   HOST',font=('Segoe UI',13,'bold'),
             bg='#0a171e',fg='#cdff78').pack(anchor='w',padx=24,pady=(20,4))
    label = tk.Label(root,text='Checking for updates…',font=('Segoe UI',11),
                     width=38,anchor='w',bg='#0a171e',fg='#edf4f4')
    label.pack(padx=24,pady=(0,22))
    messages = queue.SimpleQueue()
    result = []

    def worker():
        try:
            messages.put(resolve(cache,bundled,sources_for(game),messages.put))
        except Exception as error:
            messages.put(error)

    def poll():
        while not messages.empty():
            message = messages.get()
            if isinstance(message,str):
                label.configure(text=message)
            else:
                result.append(message)
                root.destroy()
                return
        root.after(70,poll)

    threading.Thread(target=worker,daemon=True).start()
    root.after(70,poll)
    root.mainloop()
    if not result:
        raise SystemExit
    if isinstance(result[0], Exception):
        messagebox.showerror('Riftline host update',str(result[0]))
        raise SystemExit(1)
    (_, selected, binary), notice = result[0]
    if binary:
        try:
            if run_runtime(binary,selected,host_dir,notice) == 0:
                raise SystemExit
        except OSError:
            pass
        messagebox.showerror('Riftline host update','The updated host could not start. Reopen the manager to try again.')
        raise SystemExit(1)
    return selected, notice
