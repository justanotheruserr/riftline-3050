"""Apply release requests, with an automatic fallback on startup failure."""
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import time
from urllib.request import urlopen

stats = Path('/stats')
process = None


def save(name, data):
    temp = stats/(name+'.tmp')
    temp.write_text(json.dumps(data))
    temp.replace(stats/name)


def status(state):
    save('live.json', dict(active=active, state=state, updated=int(time.time()), request=last))


def stop():
    if process and process.poll() is None:
        process.terminate()
        try:
            process.wait(3)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def launch(build):
    global process
    if not re.fullmatch(r'\d+\.\d+\.\d+(?:-r[1-9]\d*)?', build):
        return False
    root = Path('/releases')/build
    if not (root/'manifest.json').exists():
        return False
    process = subprocess.Popen([sys.executable, '-Bu', '/service/serve.py', '--hosted'],
                               env=dict(os.environ, RIFTLINE_ROOT=str(root)))
    for attempt in range(40):
        if process.poll() is not None:
            return False
        try:
            with urlopen('http://127.0.0.1:3050/healthz', timeout=1) as response:
                if json.load(response)['build'] == build:
                    return True
        except OSError:
            pass
        time.sleep(.2)
    stop()
    return False


def shutdown(*args):
    raise SystemExit


signal.signal(signal.SIGTERM, shutdown)
previous = stats/'live.json'
drain = stats/'draining'
drain.unlink(missing_ok=True)
record = json.loads(previous.read_text()) if previous.exists() else {}
active = record.get('active', '')
last = record.get('request', '')
try:
    if active and not launch(active):
        raise SystemExit(1)
    if active:
        status('Online')
    while True:
        request = json.loads(Path('/control/request').read_text())
        if request['id'] != last:
            if active:
                if not drain.exists():
                    drain.touch()
                feed = stats/'rooms.json'
                if (not feed.exists() or feed.stat().st_mtime <= drain.stat().st_mtime
                        or json.loads(feed.read_text())['rooms']):
                    status('Waiting for rooms to close')
                    time.sleep(1)
                    continue
            last = request['id']
            stop()
            drain.unlink(missing_ok=True)
            if launch(request['build']):
                active = request['build']
                status('Online')
            elif active and launch(active):
                status('Update failed. Previous build restored')
            else:
                status('Offline')
                raise SystemExit(1)
        elif not process or process.poll() is not None:
            raise SystemExit(1)
        else:
            status(json.loads(previous.read_text())['state'])
        time.sleep(2)
finally:
    stop()
