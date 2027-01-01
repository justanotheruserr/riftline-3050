"""Exercise native host updates against a local, ephemeral signing key."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.request import Request

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
import host_updates as updates


class HostUpdates(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.cache, self.original = root/'cache', root/'game'
        self.bundled = dict(version='1.0.9', protocol=13)
        self.content = {asset:asset.encode() for asset in updates.REQUIRED}
        self.content['RTS/version.js'] = b"window.RIFTLINE_VERSION='1.0.9'"
        for asset,data in self.content.items():
            path = self.original/asset
            path.parent.mkdir(exist_ok=True,parents=True)
            path.write_bytes(data)
        self.key = Ed25519PrivateKey.generate()
        for change in (patch.object(updates,'PUBLIC_KEY',self.key.public_key().public_bytes_raw()),
                       patch.object(updates,'fetch',side_effect=self.download)):
            change.start()
            self.addCleanup(change.stop)
        self.requests = []
        check = patch.object(updates,'probe')
        self.probe = check.start()
        self.addCleanup(check.stop)
        self.release('1.0.10',14)

    def release(self, version, protocol, revision=''):
        self.info = dict(build=version+revision, version=version, protocol=protocol)
        self.binary = b'host '+version.encode()
        self.content['RTS/version.js'] = ("window.RIFTLINE_VERSION='"+version+"'").encode()
        self.manifest = dict(self.info, files={k:hashlib.sha256(v).hexdigest() for k,v in self.content.items()})
        record = dict(version=version,protocol=protocol,size=len(self.binary),sha256=hashlib.sha256(self.binary).hexdigest())
        self.signed = dict(record=record,signature=self.key.sign(updates.signed_bytes(record)).hex())

    def download(self,url,limit):
        self.requests.append(url)
        prefix = updates.RELEASES+self.info['version']+'/'
        if url == prefix+updates.EXE:
            return self.binary
        if url == prefix+updates.RECORD:
            return json.dumps(self.signed).encode()
        if url == updates.ORIGIN+'/version.json':
            return json.dumps(self.info).encode()
        if url == updates.ORIGIN+'/manifest.json':
            return json.dumps(self.manifest).encode()
        return self.content[url.removeprefix(updates.ORIGIN+'/').split('?')[0]]

    def run_update(self):
        return updates.resolve(self.cache,self.bundled,[self.original],lambda _:None)

    def test_incremental_install_reuse_and_revision(self):
        (info,game,binary),notice = self.run_update()
        self.assertFalse(notice)
        self.assertEqual(binary.read_bytes(),self.binary)
        self.assertEqual(info,self.info)
        self.assertEqual((game/'RTS/version.js').read_bytes(),self.content['RTS/version.js'])
        self.assertEqual([url.split('?')[0] for url in self.requests if '?' in url],[updates.ORIGIN+'/RTS/version.js'])
        self.requests.clear()
        self.assertEqual(self.run_update()[0],(info,game,binary))
        self.assertEqual(self.requests,[updates.ORIGIN+'/version.json'])
        self.content['Play.html'] = b'next'
        self.release('1.0.10',14,'-r2')
        (revised,root,host),notice = self.run_update()
        self.assertFalse(notice)
        self.assertEqual(revised['build'],'1.0.10-r2')
        self.assertEqual((root/'Play.html').read_bytes(),b'next')
        self.assertNotEqual(root,game)
        self.assertEqual((game/'Play.html').read_bytes(),b'Play.html')
        self.assertEqual(host.read_bytes(),self.binary)
        self.assertFalse(any(url.endswith('.exe') for url in self.requests))

    def test_forged_metadata_rejected_before_binary_request(self):
        self.signed['record']['sha256']='a'*64
        (_,game,binary),notice = self.run_update()
        self.assertTrue(notice)
        self.assertIsNone(binary)
        self.assertEqual(game,self.original)
        self.assertFalse(any(url.endswith('.exe') for url in self.requests))

    def test_failed_transfer_build_race_and_offline_keep_known_good_pair(self):
        original,notice = self.run_update()
        self.assertFalse(notice)
        self.release('1.0.11',15)
        self.binary = b'corrupt'
        for fail in ['digest','race','offline','bad-path']:
            with self.subTest(fail=fail):
                if fail == 'race':
                    self.release('1.0.11',15)
                    with patch.object(updates,'latest',side_effect=[self.info,dict(self.info,build='1.0.11-r2')]):
                        result,notice = self.run_update()
                elif fail == 'offline':
                    with patch.object(updates,'fetch',side_effect=OSError()):
                        result,notice = self.run_update()
                else:
                    if fail == 'bad-path':
                        self.manifest['files']['RTS/../../bad.js']='b'*64
                    result,notice = self.run_update()
                self.assertTrue(notice)
                self.assertEqual(result,original)
                self.assertEqual(updates.activated(self.cache,self.bundled),original)

    def test_incompatible_runtime_never_replaces_installed_pair(self):
        original,_ = self.run_update()
        self.release('1.0.11',15)
        self.probe.side_effect = OSError('Could not start host')
        selected,notice = self.run_update()
        self.assertTrue(notice)
        self.assertEqual(selected,original)
        self.assertEqual(updates.activated(self.cache,self.bundled),original)

    def test_recheck_cached_executable_before_offline_launch(self):
        (_,_,binary),_ = self.run_update()
        binary.write_bytes(b'changed')
        with patch.object(updates,'fetch',side_effect=OSError()):
            (_,game,exe),notice = self.run_update()
        self.assertTrue(notice)
        self.assertIsNone(exe)
        self.assertEqual(game,self.original)

    def test_bundled_host_can_patch_older_game_without_a_native_download(self):
        self.release('1.0.9',13)
        (self.original/'RTS/version.js').write_bytes(b'old')
        (_,game,binary),notice = self.run_update()
        self.assertFalse(notice)
        self.assertIsNone(binary)
        self.assertEqual((game/'RTS/version.js').read_bytes(),self.content['RTS/version.js'])
        self.assertFalse(any(url.startswith(updates.RELEASES) for url in self.requests))

    def test_redirects_are_limited_to_github_asset_delivery(self):
        handler = updates.ReleaseRedirect()
        for target in ['http://release-assets.githubusercontent.com/file','https://example.org/file']:
            with self.assertRaises(ValueError):
                handler.redirect_request(Request(updates.RELEASES+'1.0.10/'+updates.EXE),None,302,'',{},target)

    def test_runtime_uses_original_connector_directory_and_selected_game(self):
        (info,game,binary),_ = self.run_update()
        with patch.object(updates.subprocess,'run') as spawn:
            updates.run_runtime(binary,game,self.original,'')
        self.assertEqual(spawn.call_args.args[0],[str(binary),'--host-runtime'])
        self.assertEqual(spawn.call_args.kwargs['cwd'],self.original)
        self.assertEqual(spawn.call_args.kwargs['env']['RIFTLINE_ROOT'],str(game))
        self.assertEqual(spawn.call_args.kwargs['env']['PYINSTALLER_RESET_ENVIRONMENT'],'1')


if __name__=='__main__':
    unittest.main(verbosity=2)
