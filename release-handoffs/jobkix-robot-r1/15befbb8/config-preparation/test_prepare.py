import base64
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('prepare', Path(__file__).with_name('prepare.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class PrepareTests(unittest.TestCase):
    def test_fresh_complete_keys(self):
        key, profile = m.select_keys({}, [], {}, [], [])
        self.assertEqual(len(key), 64)
        self.assertEqual(len(base64.b64decode(profile)), 32)

    def test_existing_live_keys_preserved(self):
        key = 'a' * 64
        profile = base64.b64encode(b'p' * 32).decode()
        actual = m.select_keys({'JOBKIX_SUPPLY_WORKER_KEY': key}, [{'JOBKIX_SUPPLY_WORKER_KEY': key, 'JOBKIX_ROBOT_PROFILE_KEY': profile}], {}, [], ['robot-data'])
        self.assertEqual(actual, (key, profile))

    def test_repeated_preparation_keeps_saved_keys(self):
        key, profile = m.select_keys({}, [], {}, [], [])
        self.assertEqual(m.select_keys({}, [], {'JOBKIX_SUPPLY_WORKER_KEY': key, 'JOBKIX_ROBOT_PROFILE_KEY': profile}, [], []), (key, profile))

    def test_conflicting_existing_keys_rejected(self):
        with self.assertRaises(m.Stop):
            m.select_keys({'JOBKIX_SUPPLY_WORKER_KEY': 'a' * 64}, [{'JOBKIX_SUPPLY_WORKER_KEY': 'b' * 64}], {}, [], [])

    def test_volume_without_profile_key_never_receives_new_key(self):
        with self.assertRaisesRegex(m.Stop, 'RECOVER_PROFILE_KEY'):
            m.select_keys({}, [], {}, [], ['existing_robot-data'])

    def test_ambiguous_network_is_not_guessed(self):
        with self.assertRaises(m.Stop):
            m.choose_network({'NetworkSettings': {'Networks': {'first': {}, 'second': {}}}})
        self.assertEqual(m.choose_network({'NetworkSettings': {'Networks': {'coolify': {}, 'app-private': {}}}}), 'coolify')

    def test_backup_key_recovery_does_not_rotate_existing_data(self):
        key = 'c' * 64
        profile = base64.b64encode(b'x' * 32).decode()
        self.assertEqual(m.select_keys({}, [], {}, [{'JOBKIX_SUPPLY_WORKER_KEY': key, 'JOBKIX_ROBOT_PROFILE_KEY': profile}], ['existing_robot-data']), (key, profile))

    def test_complete_private_batch_and_no_deployment_commands(self):
        key = 'd' * 64
        rows = [{'ID': 'market', 'Image': m.MARKET + ':15befbb8340c6145c8ba863a5a23272ae6c473f9', 'State': 'running'}]
        container = {'Config': {'Image': rows[0]['Image'], 'Env': ['JOBKIX_SUPPLY_WORKER_KEY=' + key]}, 'NetworkSettings': {'Networks': {'coolify': {}}}}
        calls = []
        def docker(*args):
            calls.append(args)
            if args[0] == 'ps': return json.dumps(rows[0])
            if args == ('inspect', 'market'): return json.dumps([container])
            if args[:2] == ('network', 'inspect'): return json.dumps([{'Driver': 'bridge', 'Internal': False}])
            if args[:2] == ('volume', 'ls'): return ''
            raise AssertionError(args)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'private'
            output = io.StringIO()
            with patch.object(m, 'ROOT', root), patch.object(m.socket, 'gethostname', return_value='angelcare-coolify'), patch.object(m.os, 'geteuid', return_value=0), patch.object(m, 'docker', side_effect=docker), contextlib.redirect_stdout(output):
                m.prepare()
            self.assertIn('CONFIGURATION_BATCH=COMPLETE', output.getvalue())
            self.assertNotIn(key, output.getvalue())
            for name in ('marketplace.runtime.env', 'worker.compose.env', 'compose.yml', 'private-values.json', 'COMPLETE.json'):
                self.assertEqual((root / name).stat().st_mode & 0o777, 0o600)
            market = (root / 'marketplace.runtime.env').read_text()
            worker = (root / 'worker.compose.env').read_text()
            self.assertIn('JOBKIX_SUPPLY_WORKER_KEY=' + key, market)
            self.assertIn('JOBKIX_SUPPLY_WORKER_KEY=' + key, worker)
            self.assertIn('COOLIFY_NETWORK=coolify', worker)
            self.assertIn('JOBKIX_ROBOT_PROFILE_KEY=', worker)
            self.assertEqual(set(json.loads((root / 'COMPLETE.json').read_text())['files']), {'marketplace.runtime.env', 'worker.compose.env', 'compose.yml'})
            self.assertTrue(all(c[0] in ('ps', 'inspect', 'network', 'volume') for c in calls))


if __name__ == '__main__':
    unittest.main()
