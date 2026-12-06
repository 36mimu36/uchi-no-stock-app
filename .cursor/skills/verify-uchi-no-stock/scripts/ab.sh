#!/usr/bin/env bash
# agent-browser wrapper pinned to the verification session + base URL helpers.
# Usage:
#   scripts/ab.sh open /join
#   scripts/ab.sh snapshot -i -c
#   scripts/ab.sh find role button click --name "保存"
#   scripts/ab.sh screenshot path/to.png
set -euo pipefail
source "$(dirname "$0")/common.sh"

if [[ -f "${META_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${META_FILE}"
fi

cmd="${1:-}"
shift || true

# evidence-dir only creates a folder. Receipt fixture proofs call it without a browser.
if [[ "${cmd}" != "evidence-dir" ]] && ! command -v agent-browser >/dev/null 2>&1; then
  echo "agent-browser not on PATH; install or use Cursor browser MCP as fallback" >&2
  exit 1
fi

case "${cmd}" in
  open)
    path_or_url="${1:-/}"
    if [[ "${path_or_url}" == http* ]]; then
      url="${path_or_url}"
    else
      url="${BASE_URL}${path_or_url}"
    fi
    exec agent-browser --session "${AB_SESSION}" open "${url}"
    ;;
  evidence-dir)
    run_id="${1:-$(date -u +%Y%m%dT%H%M%SZ)}"
    dir="${EVIDENCE_DIR}/${run_id}"
    mkdir -p "${dir}"
    echo "${dir}"
    ;;
  "")
    echo "usage: ab.sh <open|snapshot|click|fill|find|screenshot|get|...> [args]" >&2
    exit 2
    ;;
  *)
    exec agent-browser --session "${AB_SESSION}" "${cmd}" "$@"
    ;;
esac
