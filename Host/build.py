"""Build the standalone Windows launcher. No system configuration is changed."""
import argparse
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--out',type=Path,default=root/'dist'/'Host')
parser.add_argument('--sign-key',type=Path,default=os.getenv('RIFTLINE_HOST_SIGNING_KEY'))
args = parser.parse_args()
if os.name!='nt' or platform.machine().lower() not in ('amd64','x86_64') or sys.maxsize <= 2**32:
    parser.error('Run with 64-bit Python on Windows x64.')
icon = root/'desktop'/'riftline.ico'
destination = args.out.resolve()
destination.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(root))
import LAN
if args.sign_key and (not args.sign_key.is_file() or args.sign_key.resolve().is_relative_to(root)):
    parser.error('Provide the publisher key from outside the repository.')
with TemporaryDirectory(prefix='build-host-',dir=destination.parent) as build:
    info = Path(build)/'host-release.json'
    info.write_text(json.dumps(dict(version=LAN.RELEASE, protocol=LAN.PROTOCOL)), encoding='ascii')
    subprocess.run([sys.executable,'-m','PyInstaller','--onefile','--windowed','--noupx',
                    '--noconfirm','--name','RiftlineHost','--icon',str(icon),'--add-data',str(icon)+';.',
                    '--add-data',str(info)+';.',
                    '--paths',str(root),'--workpath',build,'--specpath',build,
                    '--distpath',str(destination),str(root/'Host'/'host.py')],check=True)
print(destination/'RiftlineHost.exe')
if args.sign_key:
    from sign_release import sign
    sign(destination, args.sign_key, LAN.RELEASE, LAN.PROTOCOL)
    print(destination/'RiftlineHost.json')
else:
    (destination/'RiftlineHost.json').unlink(missing_ok=True)
    print('Local build only. Supply --sign-key to produce the host update metadata.')
