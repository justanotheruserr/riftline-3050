"""Build the standalone Windows launcher. No system configuration is changed."""
import argparse
import os
from pathlib import Path
import platform
import subprocess
import sys
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--out',type=Path,default=root/'dist'/'Host')
args = parser.parse_args()
if os.name!='nt' or platform.machine().lower() not in ('amd64','x86_64') or sys.maxsize <= 2**32:
    parser.error('Run with 64-bit Python on Windows x64.')
icon = root/'desktop'/'riftline.ico'
destination = args.out.resolve()
destination.mkdir(parents=True,exist_ok=True)
with TemporaryDirectory(prefix='build-host-',dir=destination.parent) as build:
    subprocess.run([sys.executable,'-m','PyInstaller','--onefile','--windowed','--noupx',
                    '--noconfirm','--name','RiftlineHost','--icon',str(icon),'--add-data',str(icon)+';.',
                    '--paths',str(root),'--workpath',build,'--specpath',build,
                    '--distpath',str(destination),str(root/'Host'/'host.py')],check=True)
print(destination/'RiftlineHost.exe')
