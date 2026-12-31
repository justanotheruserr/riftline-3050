"""Session-bound LAN permission, invoked only from the Windows launcher."""
import ctypes
from ctypes import wintypes
import os
import re
import secrets
import sys
from pathlib import Path


def permission_command(port, nonce):
    if type(port) is not int or not 1024 <= port <= 65535 or not re.fullmatch('[a-f0-9]{32}', nonce):
        raise ValueError('Invalid LAN permission settings.')
    prefix = 'Riftline-' + nonce
    return f"""
$ErrorActionPreference = 'Stop'
$stop = [Threading.EventWaitHandle]::OpenExisting('Local\\{prefix}-stop')
$ready = [Threading.EventWaitHandle]::OpenExisting('Local\\{prefix}-ready')
$done = [Threading.EventWaitHandle]::OpenExisting('Local\\{prefix}-done')
$failed = [Threading.EventWaitHandle]::OpenExisting('Local\\{prefix}-failed')
$created = $false
try {{
  $launcher = [Diagnostics.Process]::GetProcessById({os.getpid()})
  $program = $launcher.MainModule.FileName
  if ([IO.Path]::GetFileName($program) -ne 'RiftlineHost.exe' -or $stop.WaitOne(0)) {{ return }}
  Import-Module (Join-Path $PSHOME 'Modules\\NetSecurity\\NetSecurity.psd1')
  New-NetFirewallRule -Name '{prefix}' -DisplayName 'Riftline 3050 LAN (TCP {port})' -Program $program -Direction Inbound -Protocol TCP -LocalPort {port} -RemoteAddress LocalSubnet -Profile Private -Action Allow -EdgeTraversalPolicy Block -Enabled True | Out-Null
  $created = $true
  $ready.Set() | Out-Null
  while (-not $launcher.HasExited -and -not $stop.WaitOne(500)) {{}}
}} catch {{
  $failed.Set() | Out-Null
}} finally {{
  if ($created) {{ Remove-NetFirewallRule -Name '{prefix}' }}
  $done.Set() | Out-Null
}}
"""


class FirewallSession:
    def __init__(self, port):
        if os.name != 'nt' or not getattr(sys,'frozen',False) or Path(sys.executable).name.lower() != 'riftlinehost.exe':
            raise RuntimeError('Use the packaged Windows host to request LAN access.')
        self.nonce = secrets.token_hex(16)
        self.port = port
        self.events = {}
        self.kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        self.kernel.CreateEventW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.BOOL, wintypes.LPCWSTR]
        self.kernel.CreateEventW.restype = wintypes.HANDLE
        self.kernel.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
        self.kernel.WaitForSingleObject.restype = wintypes.DWORD
        self.kernel.SetEvent.argtypes = [wintypes.HANDLE]
        self.kernel.CloseHandle.argtypes = [wintypes.HANDLE]

    def request(self):
        for name in ('stop','ready','done','failed'):
            event = self.kernel.CreateEventW(None, True, False, 'Local\\Riftline-' + self.nonce + '-' + name)
            if not event:
                self.close()
                raise OSError('Windows could not monitor this session.')
            self.events[name] = event
        root = ctypes.create_unicode_buffer(32768)
        if not self.kernel.GetSystemDirectoryW(root, len(root)):
            self.close()
            raise OSError('Unable to find Windows system tools.')
        shell = Path(root.value) / 'WindowsPowerShell' / 'v1.0' / 'powershell.exe'
        execute = ctypes.windll.shell32.ShellExecuteW
        execute.restype = ctypes.c_void_p
        execute.argtypes = [wintypes.HWND, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.LPCWSTR, ctypes.c_int]
        command = permission_command(self.port, self.nonce)
        params = '-NoProfile -NoLogo -NonInteractive -WindowStyle Hidden -Command "' + command + '"'
        result = execute(None,'runas',str(shell),params,root.value,0)
        if not result or result <= 32:
            self.close()
            raise RuntimeError('Windows did not grant permission. The LAN host is still running.')

    def signalled(self, name, timeout=0):
        return self.kernel.WaitForSingleObject(self.events[name], timeout)==0

    def stop(self):
        try:
            if self.events:
                self.kernel.SetEvent(self.events['stop'])
                if not self.signalled('done', 7000):
                    raise RuntimeError(f'Windows could not confirm removal of LAN rule Riftline-{self.nonce}.')
        finally:
            self.close()

    def close(self):
        for handle in self.events.values():
            self.kernel.CloseHandle(handle)
        self.events.clear()
