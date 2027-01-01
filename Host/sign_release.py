"""Sign the Windows host release on the publisher's PC. Never bundled."""
import argparse
import hashlib
import json
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
import win32crypt


def create_key(path):
    key = Ed25519PrivateKey.generate()
    protected = win32crypt.CryptProtectData(key.private_bytes_raw(), 'Riftline host release', None, None, None, 1)
    with path.open('xb') as output:
        output.write(protected)
    print('Public verification key:', key.public_key().public_bytes_raw().hex())


def sign(directory, key_file, version, protocol):
    from host_updates import PUBLIC_KEY, signed_bytes
    raw = win32crypt.CryptUnprotectData(key_file.read_bytes(), None, None, None, 1)[1]
    key = Ed25519PrivateKey.from_private_bytes(raw)
    if key.public_key().public_bytes_raw() != PUBLIC_KEY:
        raise ValueError('The release key does not match the host launcher.')
    binary = (directory / 'RiftlineHost.exe').read_bytes()
    record = dict(version=version, protocol=protocol, size=len(binary), sha256=hashlib.sha256(binary).hexdigest())
    signature = key.sign(signed_bytes(record)).hex()
    (directory / 'RiftlineHost.json').write_text(json.dumps(dict(record=record, signature=signature)), encoding='ascii')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--create-key', required=True, type=Path)
    options = parser.parse_args()
    create_key(options.create_key)
