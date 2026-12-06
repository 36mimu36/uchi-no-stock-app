# Home stock list

Home (`/`) lists in-stock items by expiry urgency, with storage filters and per-item actions (decrement, use up, open).

## Sub-features

- `home-filter` filters by 冷蔵 / 冷凍 / 常温 / 期限が近い順.
- `home-decrement` reduces quantity via `1つ減らす` (quantity 0 → used).
- `home-used` marks 使い切った and may auto-add shopping.
- `home-open` marks 開封した (hidden for freezer / already opened).

## How to get to it (user POV)

- After login, land on `/` or choose bottom nav 「ホーム」.
- Choose filter chips 「冷蔵」「冷凍」「常温」「期限が近い順」.
- Use icon buttons on an item card.

## Driving it with agent-browser (ab.sh)

Preconditions:

- At least one in-stock item (use add-stock). Note its visible name.
- Doctor OK; signed-in session.

- **Open home.** Run `ab.sh open /` then `ab.sh snapshot -i -c`. Subtitle includes `在庫 N品`; item name visible.
- **Filter.** Run `ab.sh find role link click --name "冷蔵"`. URL is `/?f=fridge`; only fridge items remain (or empty state).
- **Use up.** On an item card, run `ab.sh find role button click --name "使い切った"`. Item disappears from home; if no other same-name stock, `/shopping` gains a row with note about 使い切り.
- **Proof.** Snapshot home without the used item; open shopping and snapshot the auto-added row. Screenshots under `evidence/<run-id>/`.

## Gotchas

- Filter 「期限が近い順」 links to `/` without `?f=`.
- Decrement at quantity 1 triggers used status (same shopping side effect).
- Freezer items omit the 開封した button.
