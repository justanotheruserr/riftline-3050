"""Stage the official Cloudflare Tunnel connector alongside the Windows host."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import tempfile
from urllib.request import Request, urlopen


VERSION = '2026.12.2'
REPO = 'cloudflare/cloudflared'
PROJECT = f'https://github.com/{REPO}'
API = f'https://api.github.com/repos/{REPO}'
ASSET = 'cloudflared-windows-amd64.exe'
DOWNLOAD = f'{PROJECT}/releases/download/{VERSION}/{ASSET}'
SHA256 = '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'
SIZE = 56006800
LICENSE_HASH = '58d1e17ffe5109a7ae296caafcadfdbe6a7d176f0bc4ab01e12a689b0499d8bd'
LICENSE = 'cloudflared-LICENSE.txt'
NOTICES = 'cloudflared-NOTICES.txt'
ATTRIBUTION = f"""Cloudflare Tunnel connector (cloudflared) {VERSION} for Windows x64
Cloudflare, Inc. and contributors
Apache License 2.0, included in {LICENSE}.

The unmodified {ASSET} executable is distributed as cloudflared.exe.
Release: {PROJECT}/releases/tag/{VERSION}
Download: {DOWNLOAD}
SHA-256: {SHA256}
Source: {PROJECT}/tree/{VERSION}
Dependencies: {PROJECT}/blob/{VERSION}/go.mod
"""


def metadata(path):
    request = Request(API + path, headers={'Accept': 'application/vnd.github+json'})
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def fetch(stage):
    release = metadata(f'/releases/tags/{VERSION}')
    asset = next((item for item in release['assets'] if item['name'] == ASSET), {})
    if (release['tag_name'] != VERSION or release['prerelease'] or release['draft']
            or asset.get('browser_download_url') != DOWNLOAD
            or asset.get('digest') != 'sha256:' + SHA256 or asset.get('size') != SIZE):
        raise ValueError('Cloudflare release metadata differs from the pinned release')

    source = metadata(f'/contents/LICENSE?ref={VERSION}')
    license_bytes = base64.b64decode(source['content'])
    if hashlib.sha256(license_bytes).hexdigest() != LICENSE_HASH:
        raise ValueError('Unexpected Cloudflare license checksum')
    (stage / LICENSE).write_bytes(license_bytes)
    (stage / NOTICES).write_bytes(ATTRIBUTION.encode('utf-8'))

    print(f'Downloading {DOWNLOAD}', flush=True)
    digest = hashlib.sha256()
    written = 0
    with urlopen(DOWNLOAD, timeout=90) as response, (stage / 'cloudflared.exe').open('wb') as output:
        for block in iter(lambda: response.read(1024 * 1024), b''):
            written += len(block)
            if written > SIZE:
                raise ValueError('Unexpected Cloudflare executable size')
            digest.update(block)
            output.write(block)
    if written != SIZE or digest.hexdigest() != SHA256:
        raise ValueError('Cloudflare executable did not match its published checksum')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path, help='Host packaging directory')
    destination = parser.parse_args().destination.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination) as temp:
        stage = Path(temp)
        fetch(stage)
        for name in (LICENSE, NOTICES, 'cloudflared.exe'):
            (stage / name).replace(destination / name)
    print(f'Verified cloudflared {VERSION} and staged it in {destination}')
    print(f'SHA-256 {SHA256}')


if __name__ == '__main__':
    main()

