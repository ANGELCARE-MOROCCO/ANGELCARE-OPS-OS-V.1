#!/usr/bin/env python3
"""Prepare a complete private JobKix configuration batch; do not deploy or change SQL."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import socket
import subprocess
import sys

MARKET = 'ghcr.io/angelcare-morocco/angelcare-marketplace'
WORKER = 'ghcr.io/angelcare-morocco/jobkix-supply-robot'
IMAGE = WORKER + '@sha256:aa06e3e934b0a90ab9586808508f26b9bdc4927bc40ae554ad5be7110a92bb77'
ROOT = Path('/data/angelcare/jobkix-robot-r1/config-15befbb8')


class Stop(Exception):
    pass


def require(condition, message):
    if not condition:
        raise Stop(message)


def docker(*args):
    result = subprocess.run(['docker', *args], capture_output=True, text=True, timeout=30)
    require(result.returncode == 0, 'DOCKER_COMMAND_FAILED_CHECK_HOST_ACCESS')
    return result.stdout.strip()


def env(container):
    return dict(v.split('=', 1) for v in container['Config'].get('Env', []) if '=' in v)


def unique(values, code):
    choices = {v for v in values if v}
    require(len(choices) <= 1, code)
    return next(iter(choices), '')


def choose_network(container):
    names = [n for n in container['NetworkSettings']['Networks'] if n not in ('bridge', 'host', 'none')]
    require(bool(names), 'MARKETPLACE_PRIVATE_NETWORK_MISSING')
    if 'coolify' in names:
        return 'coolify'
    require(len(names) == 1, 'MULTIPLE_PRIVATE_NETWORKS_REQUIRE_IDENTIFICATION')
    return names[0]


def select_keys(market_env, worker_envs, saved, private_backups, volumes):
    running_shared = unique([w.get('JOBKIX_SUPPLY_WORKER_KEY') for w in worker_envs], 'EXISTING_WORKERS_HAVE_DIFFERENT_SHARED_KEYS')
    live_shared = market_env.get('JOBKIX_SUPPLY_WORKER_KEY', '')
    require(not running_shared or not live_shared or running_shared == live_shared, 'MARKETPLACE_AND_WORKER_SHARED_KEYS_DIFFER_STOP')
    shared = live_shared or running_shared or saved.get('JOBKIX_SUPPLY_WORKER_KEY', '')
    if not shared:
        shared = unique([b.get('JOBKIX_SUPPLY_WORKER_KEY') for b in private_backups], 'MULTIPLE_BACKUP_SHARED_KEYS_REQUIRE_REVIEW')
    shared = shared or secrets.token_hex(32)
    # Keep files directly importable without dotenv interpolation or multiline ambiguity.
    require(bool(re.fullmatch(r'[A-Za-z0-9+/=_:.!\-]{32,512}', shared)), 'EXISTING_SHARED_KEY_NEEDS_LITERAL_FORMAT_REVIEW_NO_KEY_ROTATED')
    profile = unique([w.get('JOBKIX_ROBOT_PROFILE_KEY') for w in worker_envs], 'EXISTING_WORKERS_HAVE_DIFFERENT_PROFILE_KEYS')
    if profile and saved.get('JOBKIX_ROBOT_PROFILE_KEY'):
        require(profile == saved['JOBKIX_ROBOT_PROFILE_KEY'], 'SAVED_AND_DEPLOYED_PROFILE_KEYS_DIFFER_STOP')
    profile = profile or saved.get('JOBKIX_ROBOT_PROFILE_KEY', '')
    if not profile:
        profile = unique([b.get('JOBKIX_ROBOT_PROFILE_KEY') for b in private_backups], 'MULTIPLE_BACKUP_PROFILE_KEYS_REQUIRE_REVIEW')
    require(not worker_envs or bool(profile), 'EXISTING_WORKER_PROFILE_KEY_MISSING_RECOVER_KEY_FIRST')
    require(not volumes or bool(profile), 'EXISTING_ROBOT_VOLUME_FOUND_RECOVER_PROFILE_KEY_FIRST')
    profile = profile or base64.b64encode(secrets.token_bytes(32)).decode()
    try:
        require(len(base64.b64decode(profile, validate=True)) == 32, 'PROFILE_KEY_LENGTH_INVALID')
    except (ValueError, TypeError):
        raise Stop('PROFILE_KEY_INVALID') from None
    return shared, profile


def atomic_file(path, data):
    temporary = path.with_name(path.name + '.' + secrets.token_hex(6) + '.tmp')
    flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY
    if hasattr(os, 'O_NOFOLLOW'):
        flags |= os.O_NOFOLLOW
    fd = os.open(temporary, flags, 0o600)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(data.encode() if isinstance(data, str) else data)
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(temporary, path)
    directory_fd = os.open(path.parent, os.O_RDONLY | getattr(os, 'O_DIRECTORY', 0))
    try:
        os.fsync(directory_fd)
    finally:
        os.close(directory_fd)


def prepare():
    require(socket.gethostname().lower() == 'angelcare-coolify', 'USE_ANGELCARE_COOLIFY_SERVER_HOST_TERMINAL')
    require(os.geteuid() == 0, 'ROOT_HOST_ACCESS_REQUIRED')
    os.umask(0o077)
    rows = [json.loads(line) for line in docker('ps', '-a', '--no-trunc', '--format', '{{json .}}').splitlines() if line]
    matches = [r for r in rows if r['Image'].startswith((MARKET + ':', MARKET + '@')) and r.get('State') == 'running']
    require(len(matches) == 1, 'RUNNING_MARKETPLACE_NOT_UNIQUE')
    market = json.loads(docker('inspect', matches[0]['ID']))[0]
    workers = [json.loads(docker('inspect', r['ID']))[0] for r in rows if r['Image'].startswith((WORKER + ':', WORKER + '@'))]
    active_workers = [w for w in workers if w.get('State', {}).get('Running') is True]
    relevant_workers = active_workers or workers
    require(len(active_workers) <= 1, 'MULTIPLE_RUNNING_JOBKIX_WORKERS_STOP')
    for worker in relevant_workers:
        require(worker['Config']['Image'] in (IMAGE, WORKER + ':15befbb8340c6145c8ba863a5a23272ae6c473f9'), 'EXISTING_WORKER_IS_ANOTHER_RELEASE_STOP')
    network = choose_network(market)
    net = json.loads(docker('network', 'inspect', network))[0]
    require(net.get('Driver') == 'bridge' and net.get('Internal') is not True, 'NETWORK_MUST_SUPPORT_PRIVATE_SERVICE_AND_PUBLIC_EGRESS')
    require(re.fullmatch(r'[A-Za-z0-9_.\-]+', network), 'NETWORK_NAME_UNSUPPORTED')
    if ROOT.exists():
        require(not ROOT.is_symlink() and ROOT.is_dir() and ROOT.stat().st_uid == 0, 'PRIVATE_CONFIG_DIRECTORY_OWNERSHIP_INVALID')
    else:
        ROOT.mkdir(parents=True, mode=0o700)
    os.chmod(ROOT, 0o700)
    saved_path = ROOT / 'private-values.json'
    require(not saved_path.is_symlink(), 'PRIVATE_VALUES_PATH_INVALID')
    saved = json.loads(saved_path.read_text()) if saved_path.exists() else {}
    backups = []
    for p in ROOT.parent.glob('*/worker-environment.json'):
        require(not p.is_symlink() and p.stat().st_uid == 0 and p.stat().st_mode & 0o077 == 0, 'PRIVATE_BACKUP_PERMISSIONS_INVALID')
        backups.append(json.loads(p.read_text()))
    volumes = [v for v in docker('volume', 'ls', '--format', '{{.Name}}').splitlines() if re.search(r'robot[-_]data', v, re.I)]
    shared, profile = select_keys(env(market), [env(w) for w in relevant_workers], saved, backups, volumes)
    values = {'JOBKIX_ROBOT_IMAGE': IMAGE, 'JOBKIX_MARKETPLACE_ORIGIN': 'https://my.angelcarehub.com',
              'JOBKIX_SUPPLY_WORKER_KEY': shared, 'JOBKIX_ROBOT_PROFILE_KEY': profile,
              'COOLIFY_NETWORK': network, 'JOBKIX_ROBOT_WORKER_ORIGIN': 'http://jobkix-supply-robot:8765'}
    # Persist generated keys first so repeating an interrupted preparation never rotates them.
    atomic_file(saved_path, json.dumps(values, indent=2) + '\n')
    groups = {
        'marketplace.runtime.env': ['JOBKIX_ROBOT_WORKER_ORIGIN', 'JOBKIX_SUPPLY_WORKER_KEY'],
        'worker.compose.env': ['JOBKIX_ROBOT_IMAGE', 'JOBKIX_MARKETPLACE_ORIGIN', 'JOBKIX_SUPPLY_WORKER_KEY', 'JOBKIX_ROBOT_PROFILE_KEY', 'COOLIFY_NETWORK'],
    }
    for filename, keys in groups.items():
        atomic_file(ROOT / filename, ''.join(k + '=' + values[k] + '\n' for k in keys))
    atomic_file(ROOT / 'compose.yml', COMPOSE)
    report = {'configurationBatch': 'COMPLETE', 'marketplaceImageObserved': market['Config']['Image'],
              'networkObserved': network, 'files': {n: hashlib.sha256((ROOT / n).read_bytes()).hexdigest() for n in [*groups, 'compose.yml']},
              'applicationsChanged': False, 'databaseChanged': False, 'deployed': False}
    atomic_file(ROOT / 'COMPLETE.json', json.dumps(report, indent=2) + '\n')
    print('CONFIGURATION_BATCH=COMPLETE')
    for name in [*groups, 'compose.yml']:
        print('PRIVATE_FILE=' + str(ROOT / name))
    print('MARKETPLACE_IMAGE=' + market['Config']['Image'])
    print('NETWORK=' + network)
    print('EXISTING_WORKER_COUNT=' + str(len(relevant_workers)))
    print('SECRETS_PRINTED=NO\nCOOLIFY_CHANGES=NONE\nSQL_CHANGES=NONE\nDEPLOYMENTS=0\nFINAL_EXIT=0')


COMPOSE = '# Add this single application to the Dell Coolify host\'s existing private network.\n# No host port or public domain is required for the worker.\nservices:\n  jobkix-supply-robot:\n    image: ${JOBKIX_ROBOT_IMAGE:?Use the verified immutable worker digest}\n    restart: unless-stopped\n    init: true\n    environment:\n      JOBKIX_MARKETPLACE_ORIGIN: ${JOBKIX_MARKETPLACE_ORIGIN:?Required Marketplace origin}\n      JOBKIX_SUPPLY_WORKER_KEY: ${JOBKIX_SUPPLY_WORKER_KEY:?Same private worker key as Marketplace}\n      JOBKIX_ROBOT_PROFILE_KEY: ${JOBKIX_ROBOT_PROFILE_KEY:?Base64 encoded random 32 bytes}\n      JOBKIX_ROBOT_ID: dell-jobkix-robot-01\n    expose:\n      - "8765"\n    volumes:\n      - robot-data:/data\n    tmpfs:\n      - /tmp:rw,nosuid,size=1073741824,uid=10001,gid=10001,mode=1777\n    shm_size: 1gb\n    read_only: true\n    security_opt:\n      - no-new-privileges:true\n    cap_drop:\n      - ALL\n    stop_grace_period: 45s\n    networks:\n      coolify:\n        aliases:\n          - jobkix-supply-robot\nvolumes:\n  robot-data:\nnetworks:\n  coolify:\n    external: true\n    name: ${COOLIFY_NETWORK:-coolify}\n'

if __name__ == '__main__':
    try:
        prepare()
    except Stop as exc:
        print('STOP=' + str(exc) + '\nFINAL_EXIT=4')
        sys.exit(4)
    except Exception as exc:
        print('STOP=' + type(exc).__name__ + '_NO_CONFIGURATION_APPLIED\nFINAL_EXIT=4')
        sys.exit(4)
