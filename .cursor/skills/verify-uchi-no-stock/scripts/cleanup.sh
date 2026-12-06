#!/usr/bin/env bash
# Tear down the instance this skill started. Never kill by process name.
# Evidence under evidence/ is retained.
set -euo pipefail
source "$(dirname "$0")/common.sh"

stop_pid() {
  local pid="$1"
  [[ -n "${pid}" ]] || return 0
  if ! kill -0 "${pid}" 2>/dev/null; then
    echo "pid ${pid} already gone"
    return 0
  fi
  echo "stopping pid=${pid}"
  kill "${pid}" 2>/dev/null || true
  for _ in $(seq 1 20); do
    kill -0 "${pid}" 2>/dev/null || return 0
    sleep 0.25
  done
  kill -TERM "${pid}" 2>/dev/null || true
  sleep 0.5
  kill -KILL "${pid}" 2>/dev/null || true
}

pids_to_stop=()
if [[ -f "${PID_FILE}" ]]; then
  pids_to_stop+=("$(cat "${PID_FILE}")")
fi
if [[ -f "${META_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${META_FILE}"
  [[ -n "${PID:-}" ]] && pids_to_stop+=("${PID}")
  [[ -n "${LAUNCHER_PID:-}" ]] && pids_to_stop+=("${LAUNCHER_PID}")
fi
# Also stop whoever currently owns VERIFY_PORT if meta says this is our run
listen="$(listener_pid || true)"
if [[ -n "${listen}" && -f "${META_FILE}" ]]; then
  pids_to_stop+=("${listen}")
fi

if [[ ${#pids_to_stop[@]} -eq 0 ]]; then
  echo "no pid file/meta; nothing to stop"
else
  # unique
  printf '%s\n' "${pids_to_stop[@]}" | sort -u | while read -r p; do
    stop_pid "${p}"
  done
fi
rm -f "${PID_FILE}"

# Close the named browser session if agent-browser is available
if command -v agent-browser >/dev/null 2>&1; then
  agent-browser --session "${AB_SESSION}" close >/dev/null 2>&1 || true
fi

# Scratch state only — keep evidence/
rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm" "${LOG_FILE}" "${META_FILE}"
rm -rf "${RUN_DIR}/next-dist"
# Custom distDir makes Next rewrite tsconfig include paths; restore tracked file.
if git -C "${ROOT}" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git -C "${ROOT}" checkout -- tsconfig.json >/dev/null 2>&1 || true
fi
# Accidental absolute-path scratch dirs Next may create under the repo
rm -rf "${ROOT}/Users"
rmdir "${RUN_DIR}" 2>/dev/null || true

echo "cleanup done; evidence remains in ${EVIDENCE_DIR}"
ls -la "${EVIDENCE_DIR}" 2>/dev/null || true
