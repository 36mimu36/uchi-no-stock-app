#!/usr/bin/env bash
# Start an isolated Next.js instance for verification. Never reuse the user's :3000/dev.db.
# Double-forks via Python so the server survives Cursor shell teardown between tool calls.
set -euo pipefail
source "$(dirname "$0")/common.sh"

if [[ -f "${PID_FILE}" ]]; then
  old="$(cat "${PID_FILE}" 2>/dev/null || true)"
  if [[ -n "${old}" ]] && kill -0 "${old}" 2>/dev/null; then
    echo "verify instance already running pid=${old} url=${BASE_URL}" >&2
    echo "run scripts/doctor.sh; if stale, scripts/cleanup.sh first" >&2
    exit 1
  fi
fi

existing="$(listener_pid || true)"
if [[ -n "${existing}" ]]; then
  echo "port ${VERIFY_PORT} already in use; refuse to share (pid=${existing})" >&2
  exit 1
fi

rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm" "${LOG_FILE}"
: > "${LOG_FILE}"

cd "${ROOT}"
if [[ ! -d node_modules ]]; then
  npm install
fi

echo "migrating ${DATABASE_URL}"
DATABASE_URL="${DATABASE_URL}" npx drizzle-kit migrate

# Relative to repo root so Next does not materialize absolute path mirrors under ./Users/
DIST_DIR_REL=".cursor/skills/verify-uchi-no-stock/run/next-dist"
mkdir -p "${ROOT}/${DIST_DIR_REL}"

python3 - "$ROOT" "$DB_FILE" "$LOG_FILE" "$PID_FILE" "$META_FILE" "$VERIFY_PORT" "$BASE_URL" "$AB_SESSION" "$DATABASE_URL" "$DIST_DIR_REL" "$(dirname "$0")/common.sh" <<'PY'
import os, sys, time, subprocess, urllib.request

root, db_file, log_file, pid_file, meta_file, port, base_url, ab_session, database_url, dist_dir, common_sh = sys.argv[1:]

def ready():
    try:
        urllib.request.urlopen(f"{base_url}/join", timeout=1).read()
        return True
    except Exception:
        return False

# First fork
if os.fork() > 0:
    # Parent waits for readiness then exits 0/1
    for _ in range(90):
        if ready():
            break
        time.sleep(0.5)
    else:
        sys.stderr.write("timed out waiting for server\n")
        try:
            sys.stderr.write(open(log_file, encoding="utf-8", errors="replace").read()[-4000:])
        except Exception:
            pass
        sys.exit(1)
    listen = subprocess.check_output(
        ["bash", "-c", 'export VERIFY_PORT="$2"; source "$1" && listener_pid', "listener_pid", common_sh, port],
        text=True,
    ).strip()
    if not listen.isdigit():
        sys.stderr.write(f"could not resolve listener pid on port {port}\n")
        sys.exit(1)
    open(pid_file, "w").write(listen + "\n")
    open(meta_file, "w").write(
        f"VERIFY_PORT={port}\nBASE_URL={base_url}\nDATABASE_URL={database_url}\n"
        f"AB_SESSION={ab_session}\nPID={listen}\n"
        f"UCHI_VERIFY_DIST_DIR={dist_dir}\n"
        f"STARTED_AT={time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}\n"
    )
    print(f"launched pid={listen} url={base_url} db={database_url}")
    sys.exit(0)

os.setsid()
if os.fork() > 0:
    os._exit(0)

os.chdir(root)
env = {
    **os.environ,
    "DATABASE_URL": database_url,
    "UCHI_VERIFY_DIST_DIR": dist_dir,
}
with open(log_file, "ab", buffering=0) as lf:
    subprocess.Popen(
        ["npx", "next", "dev", "-H", "localhost", "-p", port],
        env=env,
        stdout=lf,
        stderr=subprocess.STDOUT,
        stdin=subprocess.DEVNULL,
        start_new_session=True,
    )
os._exit(0)
PY
