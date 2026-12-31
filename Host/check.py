"""Loopback regression suite. No public connection or system setting changes."""
import io
import os
import socket
import threading
import time
import tkinter as tk
import unittest
from unittest.mock import patch
from http.client import HTTPConnection

import host
from panel import Panel
from private_lan import permission_command


def local_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        return sock.getsockname()[1]


class Launcher(unittest.TestCase):
    def setUp(self):
        self.game = host.Host()
        self.addCleanup(self.game.stop)

    def test_validation(self):
        for value in ['0','65536','3000.5','443','*','1e+5']:
            with self.assertRaises(ValueError):
                host.parse_port(value)
        self.assertEqual(host.parse_port(' 3050 '),3050)
        self.assertEqual(host.parse_port('65535'),65535)

    def test_local(self):
        port=local_port()
        self.game.start('local',port)
        self.game.health()
        self.assertEqual(self.game.urls,[f'http://127.0.0.1:{port}/'])
        conn=HTTPConnection('127.0.0.1',port,timeout=2)
        try:
            conn.request('GET','/')
            self.assertIn(b'Riftline 3050',conn.getresponse().read())
        finally:
            conn.close()
        with self.assertRaisesRegex(RuntimeError,'busy'):
            host.Host().start('local', port)
        self.game.stop()
        self.assertIsNone(self.game.server)
        self.assertFalse(host.LAN.ROOMS)
        with self.assertRaises(OSError):
            socket.create_connection(('127.0.0.1',port),timeout=1)

    def test_simulated_tunnel(self):
        with patch.object(host,'TUNNEL',host.GAME/'Play.html'), patch.object(host.subprocess,'Popen') as popen:
            proc=popen.return_value
            proc.poll.return_value=None
            proc.stdout=io.StringIO('example\n |  https://quiet-field-test.trycloudflare.com  |\n')
            self.game.start('internet',local_port())
            for _ in range(40):
                self.game.poll()
                if self.game.urls:
                    break
                time.sleep(.01)
            self.assertEqual(self.game.server.server_address[0],'127.0.0.1')
            self.assertEqual(self.game.urls,['https://quiet-field-test.trycloudflare.com/'])
            self.assertEqual(self.game.server.origin,self.game.urls[0].rstrip('/'))
            self.game.stop()
            proc.terminate.assert_called_once()
            self.assertFalse(self.game.urls)
        for value in ('http://wrong.trycloudflare.com','https://sample.trycloudflare.com.invalid','https://other.example'):
            self.assertIsNone(host.tunnel_url(value))

    def test_private_rule_scope_without_applying(self):
        command=permission_command(3050,'a'*32)
        for part in ['RiftlineHost.exe','-Program $program','-Profile Private','-RemoteAddress LocalSubnet',
                     '-Protocol TCP -LocalPort 3050','Remove-NetFirewallRule','-Direction Inbound']:
            self.assertIn(part,command)
        with self.assertRaises(ValueError):
            permission_command('3050','invalid')

    def test_window(self):
        root=tk.Tk()
        root.withdraw()
        try:
            panel=Panel(root,self.game,host.LAN.RELEASE)
            root.update_idletasks()
            self.assertIsNone(self.game.server)
            for mode in ['internet','lan','local']:
                panel.choose(mode)
                self.assertIsNone(self.game.server)
            panel.port.delete(0,tk.END)
            panel.port.insert(0,str(local_port()))
            panel.toggle()
            panel.update()
            self.assertTrue(panel.active_link.startswith('http://127.0.0.1:'))
            panel.toggle()
            self.assertFalse(panel.running)
            self.assertIsNone(self.game.server)
        finally:
            root.destroy()


if __name__=='__main__':
    unittest.main(verbosity=2)
