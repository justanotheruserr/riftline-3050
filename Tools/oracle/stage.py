"""Stage a version over an authenticated SSH connection. Activation is separate."""
import argparse
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile

BASE = Path('/opt/riftline')
RELEASES = BASE / 'releases'
FIXED = {'LAN.py', 'Play.html', 'index.html', 'Atlas.html', 'viewer.js', 'roster.js',
         'vendor/three-r180.js', 'vendor/LICENSE.txt'}
FOLDERS = {'RTS': ('.js', '.css'), 'RTS/regions': ('.jpg',), 'GLB': ('.glb',),
           'Blender': ('.blend',), 'Studio': ('.png',), 'Views': ('.png',)}


def version(value):
    if not re.fullmatch(r'\d+\.\d+\.\d+(?:-r[1-9]\d*)?', value):
        raise ValueError('Expected a build such as 1.0.8 or 1.0.8-r2')
    return value


def inventory(root):
    paths = {name for name in FIXED if (root/name).is_file()}
    for folder, extensions in FOLDERS.items():
        for path in (root/folder).glob('*'):
            if path.is_file() and not path.is_symlink() and path.suffix in extensions:
                paths.add(path.relative_to(root).as_posix())
    return {name: hashlib.sha256((root/name).read_bytes()).hexdigest() for name in sorted(paths)}


def seal(root, build, files, prior=None):
    from packs import pack
    pack(root)
    if not (FIXED-{'Atlas.html'}).issubset(files) or 'RTS/game.js' not in files:
        raise ValueError('Incomplete game')
    source = (root/'LAN.py').read_text(encoding='utf8')
    protocol = int(re.search(r'(?m)^PROTOCOL\s*=\s*(\d+)', source)[1])
    release = build.split('-')[0]
    if (root/'RTS/version.js').exists():
        if f"RELEASE = '{release}'" not in source or f"RIFTLINE_VERSION='{release}'" not in (root/'RTS/version.js').read_text():
            raise ValueError('Game and server versions differ')
    changed = [name for name in files if not prior or prior['files'].get(name) != files[name]]
    for name in files:
        asset = root/name
        if asset.suffix not in {'.js', '.css', '.glb'} or asset.stat().st_size < 1024:
            continue
        zipped = root/(name+'.gz')
        if name not in changed:
            old = RELEASES/prior['build']/(name+'.gz')
            if old.exists():
                os.link(old, zipped)
                continue
        with asset.open('rb') as source_file, gzip.open(zipped, 'wb', compresslevel=4) as dest:
            shutil.copyfileobj(source_file, dest)
    info = dict(build=build, version=release, protocol=protocol, files=files, requireBuild=True,
                changed=len(changed), bytes=sum((root/name).stat().st_size for name in changed))
    (root/'manifest.json').write_text(json.dumps(info))
    print(build, len(files), 'files,', len(changed), 'new or modified,', info['bytes'], 'bytes')


def install(build, base):
    previous = RELEASES/base
    prior = json.loads((previous/'manifest.json').read_text())
    if (RELEASES/build).exists():
        raise ValueError('Already staged, use a fresh revision')
    with tempfile.TemporaryDirectory(dir=RELEASES) as temp:
        root = Path(temp)
        with tarfile.open(fileobj=sys.stdin.buffer, mode='r|gz') as archive:
            first = archive.next()
            if first.name != 'index.json' or first.size > 2000000:
                raise ValueError('Missing file index')
            files = json.load(archive.extractfile(first))
            for name, digest in files.items():
                path = Path(name)
                if name not in FIXED and (not re.fullmatch(r'[\w.-]+', path.name)
                        or path.suffix not in FOLDERS.get(path.parent.as_posix(), ())
                        or path.as_posix() != name):
                    raise ValueError('Unexpected path')
                (root/path).parent.mkdir(exist_ok=True, parents=True)
                if prior['files'].get(name) == digest:
                    os.link(previous/path, root/path)
            while (item := archive.next()) is not None:
                if not item.isfile() or item.name not in files:
                    raise ValueError('Unexpected asset')
                with (root/item.name).open('xb') as dest:
                    shutil.copyfileobj(archive.extractfile(item), dest)
        actual = inventory(root)
        if actual != files:
            raise ValueError('Asset verification failed for ' + ', '.join(
                name for name in actual.keys() | files.keys() if actual.get(name) != files.get(name)))
        seal(root, build, files, prior)
        root.chmod(0o755)
        root.rename(RELEASES/build)


def upload(server, build, base):
    root = Path(__file__).resolve().parents[2]
    if json.loads((root/'package.json').read_text())['version'] != build.split('-')[0]:
        raise ValueError('Update package version first')
    ssh = ['ssh', '-oBatchMode=yes', '-oStrictHostKeyChecking=yes', '--', server]
    prior = json.loads(subprocess.check_output(ssh + [f'cat {RELEASES.as_posix()}/{base}/manifest.json']))
    files = inventory(root)
    with tempfile.TemporaryFile() as payload:
        with tarfile.open(fileobj=payload, mode='w:gz', compresslevel=4) as archive:
            data = json.dumps(files).encode()
            index = tarfile.TarInfo('index.json')
            index.size = len(data)
            archive.addfile(index, io.BytesIO(data))
            for name, digest in files.items():
                if prior['files'].get(name) != digest:
                    content = (root/name).read_bytes()
                    if hashlib.sha256(content).hexdigest() != digest:
                        raise ValueError(f'{name} changed while preparing the update')
                    entry = tarfile.TarInfo(name)
                    entry.size = len(content)
                    archive.addfile(entry, io.BytesIO(content))
        print('Sending', payload.tell(), 'compressed bytes', flush=True)
        payload.seek(0)
        subprocess.run(ssh + [f'python3 -B {BASE.as_posix()}/service/stage.py install {build} {base}'], stdin=payload, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['index', 'install', 'upload'])
    parser.add_argument('build', type=version)
    parser.add_argument('base', type=version, nargs='?')
    parser.add_argument('--server')
    options = parser.parse_args()
    if options.action == 'index':
        folder = RELEASES/options.build
        if (folder/'manifest.json').exists():
            raise ValueError('Already indexed')
        seal(folder, options.build, inventory(folder))
    elif options.action == 'install' and options.base:
        install(options.build, options.base)
    elif options.action == 'upload' and options.server and options.base:
        upload(options.server, options.build, options.base)
    else:
        parser.error('Provide a base version and an SSH host for uploads')
