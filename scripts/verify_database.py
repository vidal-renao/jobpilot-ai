"""Replay captured JobPilot history in a NEW local cluster; no remote URL accepted."""
import difflib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / 'supabase' / 'reconciliation'


def binary(name):
    executable = shutil.which(name)
    if executable:
        return executable
    pg_config = shutil.which('pg_config')
    if pg_config:
        directory = subprocess.check_output([pg_config, '--bindir'], text=True).strip()
        candidate = Path(directory) / (name + ('.exe' if os.name == 'nt' else ''))
        if candidate.exists():
            return str(candidate)
    raise RuntimeError(f'PostgreSQL binary missing: {name}. Add its bin directory to PATH.')


def main():
    bins = {name: binary(name) for name in ('initdb', 'pg_ctl', 'psql')}
    # Ignore inherited connection/service options, including developer credentials.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith('PG')}
    env['PGCLIENTENCODING'] = 'UTF8'
    env['PGCONNECT_TIMEOUT'] = '5'
    env['PGAPPNAME'] = 'jobpilot-local-reconciliation'
    workspace = ROOT / '.local-db'
    workspace.mkdir(exist_ok=True)
    run = Path(tempfile.mkdtemp(prefix='replay-', dir=workspace))
    cluster = run / 'cluster'
    flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0

    def command(args, input_text=None):
        # Windows postgres children can retain pg_ctl pipe handles after it exits.
        # Files avoid waiting for the server to close inherited output pipes.
        with tempfile.TemporaryFile(mode='w+', encoding='utf-8', errors='replace') as out, \
             tempfile.TemporaryFile(mode='w+', encoding='utf-8', errors='replace') as err:
            result = subprocess.run(args, input=input_text, text=True, encoding='utf-8',
                                    stdout=out, stderr=err, env=env,
                                    creationflags=flags, timeout=120)
            out.seek(0)
            err.seek(0)
            stdout, stderr = out.read(), err.read()
        if result.returncode:
            raise RuntimeError(stderr or stdout)
        return stdout, stderr

    command([bins['initdb'], '-D', str(cluster), '-U', 'postgres',
             '--auth-local=trust', '--auth-host=trust', '--encoding=UTF8', '--locale=C'])
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        port = listener.getsockname()[1]
    # Only loopback; no unix socket on Linux. No connection argument can be supplied.
    options = f"-h 127.0.0.1 -p {port}" + (" -k ''" if os.name != 'nt' else '')
    started = False
    try:
        command([bins['pg_ctl'], '-D', str(cluster), '-l', str(run / 'postgres.log'),
                 '-o', options, '-w', 'start'])
        started = True
        psql = [bins['psql'], '-X', '-h', '127.0.0.1', '-p', str(port), '-U', 'postgres',
                '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-A', '-t']

        def sql(content):
            return command(psql, content)

        sql((FIXTURES / 'bootstrap.sql').read_text(encoding='utf-8'))
        history = json.loads((FIXTURES / 'applied-history.json').read_text(encoding='utf-8'))
        expected_files = {m['version'] + '_' + m['name'] + '.sql' for m in history['migrations']}
        actual_files = {p.name for p in (ROOT / 'supabase' / 'migrations').glob('*.sql')}
        if not expected_files.issubset(actual_files) or any(f[:14] <= max(m['version'] for m in history['migrations']) for f in actual_files - expected_files):
            raise RuntimeError('Migration inventory changed: review and update the replay baseline intentionally.')
        for migration in history['migrations']:
            filename = migration['version'] + '_' + migration['name'] + '.sql'
            content = (ROOT / 'supabase' / 'migrations' / filename).read_text(encoding='utf-8')
            if content.strip() != '\n'.join(migration['statements']).strip():
                raise RuntimeError(f'Applied historical migration was modified: {filename}')
            sql('BEGIN;\n' + content + '\nCOMMIT;')
            print(f"REPLAY {migration['version']} {migration['name']}")
        captured, _ = sql((FIXTURES / 'catalog.sql').read_text(encoding='utf-8'))
        actual = json.loads(captured)
        expected = json.loads((FIXTURES / 'live-catalog.json').read_text(encoding='utf-8'))
        (run / 'actual-catalog.json').write_text(json.dumps(actual, indent=2), encoding='utf-8')
        before = json.dumps(expected, indent=2, sort_keys=True).splitlines()
        after = json.dumps(actual, indent=2, sort_keys=True).splitlines()
        diff = '\n'.join(difflib.unified_diff(before, after, fromfile='live', tofile='replay'))
        (run / 'catalog.diff').write_text(diff, encoding='utf-8')
        if diff:
            print(diff[:12000])
            raise RuntimeError(f'Catalog differs from captured live state. Full diff: {run / "catalog.diff"}')
        print('PASS: replay catalog matches captured live catalog (9 categories).')
        for test in ('phase2c_rls_isolation.test.sql', 'reconciliation_contract.test.sql'):
            stdout, stderr = sql((ROOT / 'supabase' / 'tests' / test).read_text(encoding='utf-8'))
            print(stdout.strip())
            print(stderr.strip())
        for filename in sorted(actual_files - expected_files):
            if filename.endswith('_quarantine_legacy_job_matches.sql'):
                fixture = ROOT / 'supabase' / 'tests' / 'fixtures' / 'legacy_matches_drift.sql'
                sql('BEGIN;\n' + fixture.read_text(encoding='utf-8') + '\nCOMMIT;')
                print('FIXTURE: reproduce legacy match privilege drift in disposable database.')
            sql('BEGIN;\n' + (ROOT / 'supabase' / 'migrations' / filename).read_text(encoding='utf-8') + '\nCOMMIT;')
            print(f'FORWARD {filename}')
        for test in ('phase2c_rls_isolation.test.sql', 'multiuser.test.sql', 'workspace.test.sql', 'radar.test.sql', 'regional_catalogue.test.sql', 'legacy_matches.test.sql', 'email_ingestion.test.sql', 'mail_connections.test.sql', 'portfolio_sync.test.sql', 'application_packages.test.sql', 'link_import.test.sql', 'mail_status.test.sql', 'delete_user_job.test.sql', 'enrich_user_job.test.sql', 'work_commitment.test.sql', 'job_company_address.test.sql', 'hidden_jobs.test.sql', 'enrich_user_job_workload.test.sql', 'candidate_mail_responses.test.sql', 'review_mail_event_links.test.sql'):
            stdout, stderr = sql((ROOT / 'supabase' / 'tests' / test).read_text(encoding='utf-8'))
            print(stdout.strip())
            print(stderr.strip())
        print('PASS: offline database verification. This is NOT Auth/Storage HTTP or browser E2E.')
    finally:
        if started or (cluster / 'postmaster.pid').exists():
            command([bins['pg_ctl'], '-D', str(cluster), '-m', 'fast', '-w', 'stop'])
        print(f'Local evidence retained at {run}; no remote database was used.')


if __name__ == '__main__':
    main()
