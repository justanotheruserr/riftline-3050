"""Open the private dashboard until the operator closes this window."""
import json
import subprocess
import sys
import time
import urllib.request
import webbrowser

address = 'http://127.0.0.1:3060'
tunnel = subprocess.Popen(['ssh','-N','-oBatchMode=yes','-oStrictHostKeyChecking=yes',
                           '-oExitOnForwardFailure=yes','-oServerAliveInterval=30',
                           '-L','127.0.0.1:3060:127.0.0.1:3060','--',sys.argv[1]])
try:
    for attempt in range(30):
        time.sleep(.4)
        if tunnel.poll() is not None:
            sys.exit('Could not open the SSH connection. Check the host or close another console first.')
        try:
            with urllib.request.urlopen(address+'/status', timeout=1) as response:
                if 'builds' in json.load(response):
                    break
        except (OSError,ValueError):
            pass
    else:
        sys.exit('The dashboard did not respond.')
    print('Dashboard at '+address+'. Press Enter to disconnect.')
    webbrowser.open(address)
    input()
finally:
    tunnel.terminate()
    tunnel.wait()
