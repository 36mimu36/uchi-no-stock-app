#!/usr/bin/env bash
# Shared paths/env for verify-uchi-no-stock helpers. Source this; do not execute.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="${SKILL_DIR}/run"
EVIDENCE_DIR="${SKILL_DIR}/evidence"
PID_FILE="${RUN_DIR}/dev.pid"
LOG_FILE="${RUN_DIR}/dev.log"
META_FILE="${RUN_DIR}/meta.env"
DB_FILE="${RUN_DIR}/verify.db"
VERIFY_PORT="${VERIFY_PORT:-3017}"
# Use localhost (not 127.0.0.1) to avoid Next.js allowedDevOrigins HMR blocks.
BASE_URL="http://localhost:${VERIFY_PORT}"
AB_SESSION="${AB_SESSION:-uchi-verify}"
DATABASE_URL="file:${DB_FILE}"

mkdir -p "${RUN_DIR}" "${EVIDENCE_DIR}"

# PID bound to VERIFY_PORT. lsof first; if it cannot see the server (it misses
# next-server's ::1 socket in this environment), match the listening inode under /proc.
listener_pid() {
  local via_lsof=""
  via_lsof="$(lsof -nP -iTCP:"${VERIFY_PORT}" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 {print $2; exit}')" || true
  if [[ -n "${via_lsof}" ]]; then
    printf '%s\n' "${via_lsof}"
    return 0
  fi
  python3 - "${VERIFY_PORT}" <<'PY'
import os, sys
port = int(sys.argv[1])
hexport = f"{port:04X}"
inodes = set()
for fn in ("/proc/net/tcp", "/proc/net/tcp6"):
    try:
        f = open(fn)
    except OSError:
        continue
    with f:
        next(f, None)
        for line in f:
            parts = line.split()
            if len(parts) < 10:
                continue
            local, state, inode = parts[1], parts[3], parts[9]
            if state == "0A" and local.rsplit(":", 1)[-1].upper() == hexport:
                inodes.add(inode)
if not inodes:
    sys.exit(0)
for pid in os.listdir("/proc"):
    if not pid.isdigit():
        continue
    fd_dir = f"/proc/{pid}/fd"
    try:
        fds = os.listdir(fd_dir)
    except OSError:
        continue
    for fd in fds:
        try:
            target = os.readlink(f"{fd_dir}/{fd}")
        except OSError:
            continue
        if target.startswith("socket:[") and target[8:-1] in inodes:
            print(pid)
            sys.exit(0)
PY
}
