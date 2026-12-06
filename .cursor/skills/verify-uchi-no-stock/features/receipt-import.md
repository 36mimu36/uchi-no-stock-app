# Receipt import

Receipt import lets a signed-in user photograph a receipt, extract line items with Claude Vision, set expiry/storage per line, and bulk-register stock with `source: receipt`.

## Sub-features

- `receipt-entry` opens `/add/receipt` from the レシート control on `/add`.
- `receipt-pick` chooses a camera or gallery image.
- `receipt-parse-error` shows a Japanese error when the API key is missing or parse fails. On the pick phase, the error block also includes link `手入力で追加` → `/add` (manual entry). Camera and library retry stay on the same screen. The quieter top link `手入力に戻る` is always present.
- `receipt-confirm` edits lines, requires expiry or 期限なし, and registers included rows.
- `receipt-fixture-loop` runs the committed fixture image through `/api/receipt-upload` on the isolated verify server (happy or no-key). Prefer this for Cloud Automation / scheduled loops. iPhone in-page camera is out of scope.

## How to get to it (user POV)

- Bottom nav 「追加」 then 「レシート」.
- Direct `/add/receipt` while signed in.

## Fixture loop (preferred for Automation / CI)

From repo root, with optional `ANTHROPIC_API_KEY` in the environment or project `.env` (Next loads it for the verify server):

```bash
.cursor/skills/verify-uchi-no-stock/scripts/prove-receipt-fixture.sh
# MODE=suite|auto|happy|nokey|blank  (daily Automation: suite)
MODE=suite .cursor/skills/verify-uchi-no-stock/scripts/prove-receipt-fixture.sh
```

What it does:

1. `doctor.sh` or `launch.sh` (isolated port 3017 + verify DB).
2. Seeds a household/member into the verify DB and calls `POST /api/receipt-upload` with cookie `uchi_member`.
3. **suite (DoD):** empty → 400; blank JPEG → 422（小さすぎ／読めません、Vision 前）; sample → happy names 牛乳/卵/トマト or soft-fail JSON.
4. **auto:** sample happy-or-soft-fail; if happy, also blank → 422.
5. **nokey:** empty → 400. **blank:** blank → 422. **happy:** sample only.
6. Writes `evidence/<run-id>/NOTES.txt` (+ `job.json` on happy).
7. Does **not** require agent-browser for pass/fail.

Tiny images are rejected in `src/lib/receipt-image.ts` (min bytes / min edge) before Anthropic is called.

## Driving it with agent-browser (ab.sh)

Preconditions:

- Doctor OK; signed-in household session (see join-household).
- For the no-key path: verify process has no usable Anthropic key, or assert the error the running instance actually returns.

- **Open entry.** Run `ab.sh open /add` then click link/button `レシート`. URL is `/add/receipt`. Snapshot shows library control `フォトライブラリから選ぶ`.
- **No-key / parse error.** Without a key, picking a tiny image still ends in the brick error containing `ANTHROPIC_API_KEY` (or a parse error after a failed call). The same screen shows link `手入力で追加` (goes to `/add`) plus the camera/library retry controls. Query `?error=` on `/add/receipt` (for example 品目が見つかりませんでした) shows the same fallback. Capture snapshot + screenshot.
- **Fixture upload (UI).** Prefer the script above for loops. For a manual UI drive: `ab.sh upload 'input[aria-label="フォトライブラリから選ぶ"]' fixtures/receipt-sample.jpg` then wait for confirm cards.
- **With key.** Upload a clear receipt photo (or the sample fixture), wait for confirm cards with product names, set expiry on each included line, click `N品を登録`, land on `/` with those names visible.
- **Proof.** `NOTES.txt` states which path ran. Do not claim successful extract without confirm-phase product names in the snapshot (UI) or `job.json` names (fixture loop).

## Gotchas

- Images are not stored long-term; parse uses a one-shot Vision call; confirm jobs are short-lived JSON under `data/receipt-jobs/` (gitignored).
- Expiry is required unless 期限なし is selected; save blocks otherwise.
- File input uses library selection on purpose (no `capture`) so iPhone camera-app handoff does not wipe the pick; in-page camera is a separate secure-context path.
- Fixture loop skips real-device camera; keep that as an optional local smoke only.
