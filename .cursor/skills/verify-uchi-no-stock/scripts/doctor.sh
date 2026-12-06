#!/usr/bin/env bash
# Read-only: is this verification instance worth driving?
set -euo pipefail
source "$(dirname "$0")/common.sh"

fail=0
ok() { echo "OK  $*"; }
bad() { echo "BAD $*"; fail=1; }

if [[ -f "${META_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${META_FILE}"
  ok "meta BASE_URL=${BASE_URL:-?} DATABASE_URL=${DATABASE_URL:-?}"
else
  bad "missing meta ${META_FILE}"
fi

listen_pid="$(listener_pid || true)"
file_pid=""
if [[ -f "${PID_FILE}" ]]; then
  file_pid="$(cat "${PID_FILE}")"
fi

if [[ -n "${listen_pid}" ]] && kill -0 "${listen_pid}" 2>/dev/null; then
  ok "listener alive pid=${listen_pid} port=${VERIFY_PORT}"
else
  bad "nothing healthy listening on ${VERIFY_PORT}"
fi

if [[ -n "${file_pid}" && -n "${listen_pid}" && "${file_pid}" != "${listen_pid}" ]]; then
  bad "pid file (${file_pid}) != listener (${listen_pid})"
elif [[ -n "${file_pid}" ]]; then
  ok "pid file matches listener"
fi

if [[ -f "${DB_FILE}" ]]; then
  ok "verify db present ${DB_FILE}"
else
  bad "verify db missing ${DB_FILE}"
fi

if [[ "${DATABASE_URL:-}" == *"data/dev.db"* ]]; then
  bad "DATABASE_URL points at shared data/dev.db — refuse"
else
  ok "DATABASE_URL is isolated"
fi

if curl -fsS -o /dev/null "${BASE_URL}/join" 2>/dev/null; then
  ok "HTTP ${BASE_URL}/join responds"
else
  bad "HTTP ${BASE_URL}/join failed"
fi

body="$(curl -fsS "${BASE_URL}/join" 2>/dev/null || true)"
if echo "${body}" | grep -q "うちのストック"; then
  ok "join page contains brand うちのストック"
else
  bad "join page missing expected brand text"
fi

if [[ "${fail}" -ne 0 ]]; then
  echo "doctor FAILED" >&2
  exit 1
fi
echo "doctor OK — safe to drive ${BASE_URL}"
