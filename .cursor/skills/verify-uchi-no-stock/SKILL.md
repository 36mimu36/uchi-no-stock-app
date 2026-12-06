---
name: verify-uchi-no-stock
description: Drive the うちのストック Next.js web UI (join, stock, shopping, recipes) with an isolated local server and agent-browser. Use when proving user-facing behavior, regressions, or that a feature still works after a change.
---

# verify-uchi-no-stock

Agent-facing verification for **うちのストック** — a family household stock / expiry / shopping web app.

Primary surface: **web UI** at routes `/join`, `/`, `/add`, `/shopping`, `/recipes`.
Secondary: SQLite side effects in the isolated verify DB (not `data/dev.db`).
Recipes call Anthropic when `ANTHROPIC_API_KEY` is set; without it, prove the visible error path only.

Harness: **agent-browser** via `scripts/ab.sh` (named session `uchi-verify`). Fallback: Cursor `cursor-ide-browser` MCP against the same `BASE_URL` if agent-browser is unavailable — still require launch/doctor first.

Never drive the user's everyday `npm run dev` on port 3000 or `data/dev.db`. If doctor fails or port ownership is wrong, stop and fix isolation.

## Launch

From repo root:

```bash
.cursor/skills/verify-uchi-no-stock/scripts/launch.sh
```

What it does:

1. Refuses if a prior verify PID is still alive or if `VERIFY_PORT` (default `3017`) is already taken.
2. Creates a fresh SQLite at `.cursor/skills/verify-uchi-no-stock/run/verify.db`.
3. Runs `DATABASE_URL=file:<that> npx drizzle-kit migrate`.
4. Double-forks `npx next dev -H localhost -p 3017` with isolated `DATABASE_URL` and `UCHI_VERIFY_DIST_DIR=run/next-dist` (avoids fighting everyday `:3000` / `.next/dev/lock`); writes the **listener** PID/meta/log under `run/`.
5. Waits until `http://localhost:3017/join` responds.

Ready signal: HTTP 200 on `/join` and doctor OK.

First-time browser deps (once per machine): install Chromium for the `agent-browser` Playwright build:

```bash
node "$(npm root -g)/agent-browser/node_modules/playwright-core/cli.js" install chromium
# or: agent-browser install  (then ensure the matching playwright-core build is present)
```

Teardown:

```bash
.cursor/skills/verify-uchi-no-stock/scripts/cleanup.sh
```

Override port: `VERIFY_PORT=3027 .cursor/skills/verify-uchi-no-stock/scripts/launch.sh`.

## Doctor

Run before every drive, and whenever anything looks off:

```bash
.cursor/skills/verify-uchi-no-stock/scripts/doctor.sh
```

Pass criteria: verify PID alive, port owned by that PID, `/join` returns brand text `うちのストック`, `DATABASE_URL` is the verify DB (not `data/dev.db`).

## Drive

```bash
S=.cursor/skills/verify-uchi-no-stock/scripts
$S/ab.sh open /join
$S/ab.sh snapshot -i -c
```

Stable handles (prefer these over coordinates):

| Intent | Handle |
|---|---|
| Create household | textbox name `世帯の名前`, `あなたの表示名` (first form); button `世帯を作ってはじめる` |
| Join household | textbox `招待コード（6文字）`, display name; button `この世帯に参加する` |
| Nav | links `ホーム`, `追加`, `買い物`, `レシピ` |
| Add item | textbox `品名`; buttons `冷蔵`/`冷凍`/`常温`; `保存` / `保存して続けて追加` |
| Receipt | link `レシート` on `/add` → `/add/receipt`; file control aria-label `フォトライブラリから選ぶ` |
| Receipt error fallback | link `手入力で追加` on `/add/receipt` when a pick-phase error is shown → `/add` |
| Receipt fixture loop | `scripts/prove-receipt-fixture.sh` (`MODE=suite` for daily DoD: empty+blank+sample) |
| Stock actions | buttons `1つ減らす`, `使い切った`, `開封した` |
| Shopping add | textbox `品名を追加`, button `追加` |
| Recipes | textbox `気分で聞く（任意）`, button `提案` |

Feature recipes live in `features/`. Pick a feature file and follow its drive steps literally.

Cookie auth: after create/join, agent-browser session keeps `uchi_member`. Do not reuse a session that might have hit port 3000 — cleanup closes the session.

## Evidence

Proof root: `.cursor/skills/verify-uchi-no-stock/evidence/<run-id>/`.

```bash
DIR=$(.cursor/skills/verify-uchi-no-stock/scripts/ab.sh evidence-dir)
# then e.g.
.cursor/skills/verify-uchi-no-stock/scripts/ab.sh screenshot "${DIR}/home.png"
.cursor/skills/verify-uchi-no-stock/scripts/ab.sh snapshot -i -c > "${DIR}/home.aria.txt"
```

Proof standards:

- Exercise the real UI path (forms → Server Actions), not internal DB writes.
- Capture action + resulting state (ARIA snapshot and/or screenshot showing brand + changed data).
- Confirm side effects when relevant (item visible on `/`, shopping row present, verify DB row count via a second UI view).
- Recipes without API key: prove the error string about `ANTHROPIC_API_KEY`, not a fabricated success.
- Receipt fixture loop: `prove-receipt-fixture.sh` evidence must include `NOTES.txt` and either `job.json` (happy) or error body (nokey). Do not claim Vision success from the blank fixture.
- Record which feature file and entry point were used in `evidence/<run-id>/NOTES.txt`.

Cleanup must leave `evidence/` intact.

## Cleanup

```bash
.cursor/skills/verify-uchi-no-stock/scripts/cleanup.sh
```

Kills only the PID in `run/dev.pid`, closes browser session `uchi-verify`, deletes verify DB + run scratch. Does not delete `evidence/`. Never `pkill -f next` or kill by name.

## Helpers

All under `.cursor/skills/verify-uchi-no-stock/scripts/` (executable):

| Script | Purpose |
|---|---|
| `launch.sh` | Migrate + start isolated Next on 3017 |
| `doctor.sh` | Read-only health / ownership check |
| `ab.sh` | `agent-browser --session uchi-verify` (+ `open /path`, `evidence-dir`) |
| `prove-receipt-fixture.sh` | Fixture loop: seed member + `POST /api/receipt-upload` + assert happy/nokey |
| `seed-verify-member.mjs` | Insert household/member into verify DB; prints `memberId` |
| `cleanup.sh` | Stop our PID, drop scratch, keep evidence |
| `common.sh` | Sourced paths/env (not invoked alone) |

## Isolate

- Port default `3017`, DB under skill `run/`, browser session `uchi-verify`.
- Two verify runs on the same machine: different `VERIFY_PORT` and you must also change `AB_SESSION` / RUN_DIR manually — default helpers assume one verify instance.
- If the user already has the app open on `:3000`, leave it alone; only drive the verify instance after doctor passes.

## Feature map

See [features/README.md](features/README.md).
