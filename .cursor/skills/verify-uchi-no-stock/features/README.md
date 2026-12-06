# うちのストック verification map

Maintained source for verifying user-facing behavior of うちのストック. Read this index, then the matching feature file.

## Baseline preconditions

- Launch via `.cursor/skills/verify-uchi-no-stock/scripts/launch.sh` (default `http://localhost:3017`, DB under skill `run/verify.db`).
- Pass `.cursor/skills/verify-uchi-no-stock/scripts/doctor.sh`.
- Drive only through `.cursor/skills/verify-uchi-no-stock/scripts/ab.sh` (session `uchi-verify`).
- Never drive an instance that was not started by `launch.sh` (especially not `:3000` / `data/dev.db`).
- Fresh verify DB starts with no household — begin at `/join` unless a feature says otherwise.

## Driving conventions

- Prefer accessible names and `agent-browser find role … --name "…"`.
- After navigation or form submit, re-run `ab.sh snapshot -i -c` before the next click.
- Treat Japanese labels as literal (exact strings from the UI).
- Capture evidence under `evidence/<run-id>/`; cleanup must not delete it.

## Proof and skip reporting

- Capture the user action and resulting state, not only the final screen.
- UI proof: ARIA snapshot + screenshot with brand `うちのストック` visible when on join/home chrome.
- Mutation proof: a second user-facing view (e.g. home list after add).
- Record feature ID and entry point in `NOTES.txt`.
- If a path is unreachable, report the unmet precondition — do not claim another path verified it.

## Features

- [Create / join household](./join-household.md) — first-run auth via invite cookie.
- [Add stock item](./add-stock.md) — manual add from `/add`.
- [Receipt import](./receipt-import.md) — photo → confirm → bulk register (`source: receipt`); fixture loop via `scripts/prove-receipt-fixture.sh`.
- [Home stock list](./home-stock.md) — filters, use-up, open, quantity.
- [Shopping list](./shopping-list.md) — manual add, toggle done, used-up auto-add.
- [Recipe suggestions](./recipes.md) — propose meals (API key or error path).
