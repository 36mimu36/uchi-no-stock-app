#!/usr/bin/env bash
# Loop-friendly receipt verification against the isolated verify server.
# Modes:
#   MODE=auto   (default) sample happy-or-soft-fail; if happy, also assert blank JPEG → 422
#   MODE=happy  require successful parse + expected name substrings
#   MODE=nokey  empty image → 400 (works with API key set)
#   MODE=blank  tiny blank JPEG → 422 (too small / unreadable; no Vision hallucination)
#   MODE=suite  DoD loop: empty + blank + sample (preferred for daily Automation)
#
# Does not drive iPhone camera. Prefer this for Cloud Automation / CI-style loops.
set -euo pipefail
source "$(dirname "$0")/common.sh"

MODE="${MODE:-auto}"
FIXTURE_DIR="${SKILL_DIR}/fixtures"
SAMPLE_JPG="${FIXTURE_DIR}/receipt-sample.jpg"
BLANK_JPG="${FIXTURE_DIR}/receipt-blank.jpg"
EXPECTED_JSON="${FIXTURE_DIR}/receipt-sample.expected.json"
ROOT_DATA_JOBS="${ROOT}/data/receipt-jobs"

if [[ ! -f "${SAMPLE_JPG}" || ! -f "${BLANK_JPG}" || ! -f "${EXPECTED_JSON}" ]]; then
  echo "missing fixtures under ${FIXTURE_DIR}" >&2
  exit 1
fi

if ! "${SKILL_DIR}/scripts/doctor.sh" >/dev/null 2>&1; then
  echo "doctor failed; launching verify instance…"
  "${SKILL_DIR}/scripts/launch.sh"
fi
# shellcheck disable=SC1090
source "${META_FILE}"

RUN_ID="${1:-receipt-fixture-$(date -u +%Y%m%dT%H%M%SZ)}"
EVIDENCE="$("${SKILL_DIR}/scripts/ab.sh" evidence-dir "${RUN_ID}")"
NOTES="${EVIDENCE}/NOTES.txt"
{
  echo "feature: receipt-import (fixture loop)"
  echo "mode: ${MODE}"
  echo "base: ${BASE_URL}"
  echo "started: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
} > "${NOTES}"

cd "${ROOT}"
MEMBER_ID="$(DATABASE_URL="${DATABASE_URL}" node "${SKILL_DIR}/scripts/seed-verify-member.mjs")"
echo "memberId: ${MEMBER_ID}" >> "${NOTES}"

upload() {
  local file="$1"
  local out="${2:-${EVIDENCE}/upload.json}"
  curl -sS -o "${out}" -w "%{http_code}" \
    -b "uchi_member=${MEMBER_ID}" \
    -F "image=@${file};type=image/jpeg" \
    "${BASE_URL}/api/receipt-upload"
}

upload_empty() {
  local out="${1:-${EVIDENCE}/upload.json}"
  : > "${EVIDENCE}/empty.jpg"
  curl -sS -o "${out}" -w "%{http_code}" \
    -b "uchi_member=${MEMBER_ID}" \
    -F "image=@${EVIDENCE}/empty.jpg;type=image/jpeg" \
    "${BASE_URL}/api/receipt-upload"
}

assert_expected_names() {
  local job_file="$1"
  python3 - "$job_file" "${EXPECTED_JSON}" <<'PY'
import json, sys
job = json.load(open(sys.argv[1], encoding="utf-8"))
exp = json.load(open(sys.argv[2], encoding="utf-8"))
names = [str(l.get("name", "")) for l in (job.get("result") or {}).get("lines") or []]
joined = " / ".join(names)
missing = [s for s in exp["mustIncludeNameSubstrings"] if not any(s in n for n in names)]
if missing:
    print(f"missing substrings {missing} in names: {joined}", file=sys.stderr)
    sys.exit(1)
print(joined)
PY
}

ERROR_RE='ANTHROPIC_API_KEY|品目が見つかりません|解析に失敗|APIキー|画像を受け取れません|ログインが必要|小さすぎ|レシートとして読めません|画像を読み取れません'

pass_error_json() {
  local code="$1"
  local body_file="${2:-${EVIDENCE}/upload.json}"
  local label="${3:-error-path}"
  local body
  body="$(cat "${body_file}")"
  echo "${label} http: ${code}" >> "${NOTES}"
  echo "${label} body: ${body}" >> "${NOTES}"
  if [[ "${code}" != "422" && "${code}" != "400" && "${code}" != "401" ]]; then
    echo "expected error status for ${label}, got ${code}" >&2
    exit 1
  fi
  if ! grep -Eq "${ERROR_RE}" "${body_file}"; then
    echo "error JSON missing expected Japanese message (${label})" >&2
    cat "${body_file}" >&2
    exit 1
  fi
  echo "${label} result: OK" >> "${NOTES}"
}

pass_happy() {
  local code="$1"
  local body_file="${2:-${EVIDENCE}/upload.json}"
  echo "happy http: ${code}" >> "${NOTES}"
  cp "${body_file}" "${EVIDENCE}/upload.raw.json"
  if [[ "${code}" != "200" ]]; then
    echo "happy path expected HTTP 200, got ${code}" >&2
    cat "${body_file}" >&2
    exit 1
  fi
  local job_id
  job_id="$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert d.get("ok") and d.get("jobId"); print(d["jobId"])' "${body_file}")"
  echo "jobId: ${job_id}" >> "${NOTES}"
  local job_path="${ROOT_DATA_JOBS}/${job_id}.json"
  if [[ ! -f "${job_path}" ]]; then
    echo "job file missing: ${job_path}" >&2
    exit 1
  fi
  cp "${job_path}" "${EVIDENCE}/job.json"
  local names
  names="$(assert_expected_names "${EVIDENCE}/job.json")"
  echo "names: ${names}" >> "${NOTES}"
  echo "happy result: OK" >> "${NOTES}"
}

run_empty() {
  local out="${EVIDENCE}/empty-upload.json"
  local code
  code="$(upload_empty "${out}")"
  pass_error_json "${code}" "${out}" "empty"
}

run_blank() {
  local out="${EVIDENCE}/blank-upload.json"
  local code
  code="$(upload "${BLANK_JPG}" "${out}")"
  pass_error_json "${code}" "${out}" "blank"
  if ! grep -Eq '小さすぎ|レシートとして読めません|画像を読み取れません' "${out}"; then
    echo "blank path must reject before Vision (すぎ/読めません message)" >&2
    cat "${out}" >&2
    exit 1
  fi
}

run_sample_auto() {
  local out="${EVIDENCE}/sample-upload.json"
  local code
  code="$(upload "${SAMPLE_JPG}" "${out}")"
  if [[ "${code}" == "200" ]]; then
    pass_happy "${code}" "${out}"
    return 0
  fi
  echo "auto: sample upload not 200 (${code}); accepting soft-fail" >> "${NOTES}"
  pass_error_json "${code}" "${out}" "sample-soft-fail"
  return 1
}

case "${MODE}" in
  nokey)
    run_empty
    echo "prove-receipt-fixture: nokey/empty OK (${EVIDENCE})"
    ;;
  blank)
    run_blank
    echo "prove-receipt-fixture: blank OK (${EVIDENCE})"
    ;;
  happy)
    code="$(upload "${SAMPLE_JPG}")"
    pass_happy "${code}"
    echo "prove-receipt-fixture: happy OK (${EVIDENCE})"
    ;;
  auto)
    if run_sample_auto; then
      run_blank
    fi
    echo "prove-receipt-fixture: auto OK (${EVIDENCE})"
    ;;
  suite)
    run_empty
    run_blank
    if run_sample_auto; then
      :
    fi
    echo "result: suite OK" >> "${NOTES}"
    echo "prove-receipt-fixture: suite OK (${EVIDENCE})"
    ;;
  *)
    echo "unknown MODE=${MODE} (use auto|happy|nokey|blank|suite)" >&2
    exit 2
    ;;
esac
