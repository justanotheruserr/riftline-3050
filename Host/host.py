"""Riftline 3050 Windows host. Networking starts only through the host window."""
import ipaddress
import json
import os
from pathlib import Path
import queue
import re
import socket
import subprocess
import sys
import threading
import time
from http.client import HTTPConnection

FROZEN = bool(getattr(sys, 'frozen', False))
HERE = Path(sys.executable if FROZEN else __file__).resolve().parent
if not FROZEN:
    sys.path.insert(0, str(HERE.parent))
BUNDLE = HERE.parent / 'resources' / 'app'
GAME = Path(os.getenv('RIFTLINE_ROOT') or (BUNDLE if (BUNDLE / 'Play.html').is_file() else HERE.parent)).resolve()
NOTICE = ''
if __name__ == '__main__' and FROZEN:
    if sys.argv[1:] == ['--host-runtime'] or sys.argv[1:2] == ['--check-host']:
        HERE = Path.cwd()
        NOTICE = os.environ.get('RIFTLINE_HOST_NOTICE','')
    else:
        from host_updates import start
        GAME, NOTICE = start(GAME, HERE)
os.environ['RIFTLINE_ROOT'] = str(GAME)
import LAN

QUICK_URL = re.compile(r'(?<!\S)https://[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.trycloudflare\.com(?=/?(?:\s|$))', re.I)
TUNNEL = HERE / 'cloudflared.exe'


def parse_port(text):
    value = str(text).strip()
    if not re.fullmatch(r'[0-9]{4,5}', value) or not 1024 <= int(value) <= 65535:
        raise ValueError('Choose a port between 1024 and 65535.')
    return int(value)


def tunnel_url(line):
    match = QUICK_URL.search(line)
    if match:
        return LAN.public_origin(match.group())


def lan_addresses(port):
    try:
        hosts = sorted(set(socket.gethostbyname_ex(socket.gethostname())[2]))
    except OSError:
        hosts = []
    local = (ipaddress.ip_address(host) for host in hosts)
    addresses = [f'http://{ip}:{port}/' for ip in local if ip.is_private and not ip.is_loopback and not ip.is_link_local]
    if not addresses:
        raise RuntimeError('No private IPv4 address found. Join your home Wi-Fi or use Internet mode.')
    return addresses


class SessionServer(LAN.GameServer):
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


class Host:
    def __init__(self):
        self.server = self.thread = self.tunnel = self.firewall = None
        self.urls = []
        self.mode = 'local'
        self.port = 3050
        self.messages = queue.SimpleQueue()
        self.deadline = 0

    def health(self):
        connection = HTTPConnection('127.0.0.1', self.port, timeout=2)
        try:
            connection.request('GET', '/healthz')
            response = connection.getresponse()
            data = json.loads(response.read())
            if response.status != 200 or data != dict(status='ok', release=LAN.RELEASE, protocol=LAN.PROTOCOL):
                raise RuntimeError('The local game server failed its health check. Choose another port.')
        finally:
            connection.close()

    def start(self, mode, port):
        if self.server or mode not in ('local', 'lan', 'internet'):
            raise RuntimeError('Stop your active server before starting another.')
        self.mode, self.port = mode, parse_port(port)
        if not all((GAME / name).is_file() for name in ('Play.html','RTS/game.js','GLB/US-01.glb','vendor/three-r180.js')):
            raise RuntimeError('Game files are missing. Extract the full archive and keep the Host folder beside the game.')
        if mode == 'internet' and not TUNNEL.is_file():
            raise RuntimeError('The internet connector is missing. Restore cloudflared.exe in the Host folder.')
        local = f'http://127.0.0.1:{self.port}/'
        urls = lan_addresses(self.port) if mode == 'lan' else [local] if mode == 'local' else []
        address = '0.0.0.0' if mode == 'lan' else '127.0.0.1'
        origin = 'https://pending.invalid' if mode == 'internet' else None
        try:
            self.server = SessionServer((address, self.port), origin)
        except OSError as error:
            raise RuntimeError(f'Port {self.port} is busy or reserved. Choose a different port.') from error
        try:
            self.thread = threading.Thread(target=self.server.serve_forever, args=(.1,), daemon=True)
            self.thread.start()
            self.health()
            self.urls = urls
            if mode == 'internet':
                env = {key:value for key,value in os.environ.items() if key.upper() in
                       {'SYSTEMROOT','WINDIR','TEMP','TMP','SYSTEMDRIVE','PROGRAMDATA'}}
                self.tunnel = subprocess.Popen([str(TUNNEL),'tunnel','--url',local.rstrip('/')],
                     cwd=str(HERE), env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                     stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace',
                     creationflags=subprocess.CREATE_NO_WINDOW)
                self.messages = queue.SimpleQueue()
                self.deadline = time.monotonic() + 60
                threading.Thread(target=self.read_link, args=(self.tunnel.stdout,self.messages), daemon=True).start()
        except Exception:
            self.stop()
            raise

    @staticmethod
    def read_link(output, messages):
        with output:
            for line in output:
                link = tunnel_url(line)
                if link:
                    messages.put(link)

    def poll(self):
        if not self.server:
            return
        if not self.thread.is_alive():
            raise RuntimeError('Hosting stopped unexpectedly. Start a new session.')
        if self.tunnel:
            if self.tunnel.poll() is not None:
                raise RuntimeError('The internet connection closed. Check your internet access, then try again.')
            if not self.urls:
                try:
                    link = self.messages.get_nowait()
                except queue.Empty:
                    if time.monotonic() >= self.deadline:
                        raise RuntimeError('No link arrived in 60 seconds. Check your connection and try again.')
                    return
                self.server.origin = link
                self.urls = [link + '/']

    def stop(self):
        self.urls = []
        if self.tunnel:
            if self.tunnel.poll() is None:
                self.tunnel.terminate()
                try:
                    self.tunnel.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    self.tunnel.kill()
                    self.tunnel.wait(timeout=2)
            self.tunnel = None
        if self.server:
            if self.thread and self.thread.is_alive():
                self.server.shutdown()
                self.thread.join(2)
            self.server.server_close()
            self.server = self.thread = None
            with LAN.LOCK:
                LAN.ROOMS.clear()
        if self.firewall:
            rule, self.firewall = self.firewall, None
            rule.stop()


if __name__=='__main__':
    from panel import launch
    if sys.argv[1:2] == ['--check-host']:
        version = (GAME/'RTS/version.js').read_text(encoding='utf8')
        compatible = (sys.argv[2:] == [LAN.RELEASE,str(LAN.PROTOCOL)]
                      and "window.RIFTLINE_VERSION='"+LAN.RELEASE+"'" in version
                      and all(name in LAN.FILES for name in ['RTS/sim.js','RTS/game.js','GLB/US-01.glb']))
        raise SystemExit(0 if compatible else 1)
    launch(Host(), LAN.RELEASE, NOTICE)
