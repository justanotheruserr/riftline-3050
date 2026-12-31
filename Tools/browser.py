"""Loopback two-browser regression."""
import subprocess
import sys
import threading
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root))
from LAN import Relay, ThreadingHTTPServer

with ThreadingHTTPServer(('127.0.0.1',0), Relay) as server:
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        script = Path(__file__).with_suffix('.cjs')
        subprocess.run(['node',str(script),str(server.server_port)],check=True)
    finally:
        server.shutdown()
        thread.join()
