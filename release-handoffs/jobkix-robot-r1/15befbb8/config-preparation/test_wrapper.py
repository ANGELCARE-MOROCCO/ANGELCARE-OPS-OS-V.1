"""Exercise the pasted shell wrapper separately from Docker/key preparation."""
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest

COMMAND = Path(__file__).with_name('PREPARE_JOBKIX_ALL_VARIABLES_R2.txt').read_text()


def executable(root, name, body):
    p = root / name
    p.write_text('#!/bin/sh\n' + body + '\n')
    p.chmod(0o700)
    return p


class WrapperTests(unittest.TestCase):
    def test_wrong_terminal_stops_before_temp_file_or_python(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            marker = root / 'unexpected-action'
            executable(root, 'hostname', "printf 'application-container\\n'")
            for name in ('mktemp', 'python3', 'docker'):
                executable(root, name, 'touch ' + shlex.quote(str(marker)) + '; exit 99')
            env = {**os.environ, 'PATH': str(root) + ':' + os.environ['PATH']}
            r = subprocess.run(['sh'], input=COMMAND, text=True, capture_output=True, env=env)
            self.assertEqual(r.returncode, 4)
            self.assertIn('ACTUAL_HOST=application-container', r.stdout)
            self.assertFalse(marker.exists())

    def test_strict_mktemp_rule_reproduces_original_failure_and_accepts_r2_transport(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            trace = root / 'python-script-path'
            real_mktemp = shutil.which('mktemp')
            executable(root, 'hostname', "printf 'angelcare-coolify\\n'")
            executable(root, 'docker', 'exit 0')
            executable(root, 'id', "printf '0\\n'")
            strict = executable(root, 'mktemp', 'case "$1" in *.XXXXXX) exec ' + shlex.quote(real_mktemp) + ' "$1" ;; *) echo "Invalid argument" >&2; exit 1 ;; esac')
            executable(root, 'python3', 'printf "%s" "$1" > ' + shlex.quote(str(trace)) + '\nexec ' + shlex.quote(sys.executable) + ' "$@"')
            bad = subprocess.run([str(strict), '/tmp/jobkix-all-variables.XXXXXXXX.py'], capture_output=True, text=True)
            self.assertNotEqual(bad.returncode, 0)
            self.assertIn('Invalid argument', bad.stderr)
            delimiter = 'JOBKIX_COMPLETE_CONFIGURATION_PREPARATION'
            prefix, rest = COMMAND.split("<<'" + delimiter + "'\n", 1)
            _, suffix = rest.split('\n' + delimiter, 1)
            carrier = prefix + "<<'" + delimiter + "'\nprint('PYTHON_TRANSPORT=PASS')\n" + delimiter + suffix
            env = {**os.environ, 'PATH': str(root) + ':' + os.environ['PATH']}
            try:
                r = subprocess.run(['sh'], input=carrier, capture_output=True, text=True, env=env)
                self.assertEqual(r.returncode, 0, r.stderr)
                self.assertIn('PYTHON_TRANSPORT=PASS', r.stdout)
                self.assertTrue(trace.exists())
                generated = Path(trace.read_text())
                self.assertEqual(generated.stat().st_mode & 0o777, 0o600)
            finally:
                if trace.exists():
                    generated = Path(trace.read_text())
                    if generated.name.startswith('jobkix-all-variables.'):
                        generated.unlink(missing_ok=True)


if __name__ == '__main__':
    unittest.main()
