# Add stock item

Signed-in users add inventory from `/add` (manual form). Saving returns to home or stays on `/add?saved=1` when continuing.

## Sub-features

- `add-save` saves one item and returns to home list.
- `add-again` saves and stays on add with 「保存しました」.
- `add-storage` sets 冷蔵 / 冷凍 / 常温.
- `add-expiry` sets 消費期限 / 賞味期限 / 期限なし and quick offsets.

## How to get to it (user POV)

- Bottom nav 「追加」.
- Empty home CTA 「最初のストックを追加」.
- Direct `/add` while signed in.

## Driving it with agent-browser (ab.sh)

Preconditions:

- Doctor OK; session already has a household (see join-household).
- Prefer a unique item name such as `検証牛乳-<run-id>`.

- **Open add.** Run `ab.sh open /add` then `ab.sh snapshot -i -c`. Form shows textbox `品名` and buttons `保存`, `保存して続けて追加`.
- **Fill item.** Run `ab.sh find label "品名" fill "検証牛乳"`. Optionally click storage `冷蔵` and leave default 賞味期限.
- **Save.** Run `ab.sh find role button click --name "保存"`. Navigates to `/`; home list includes `検証牛乳`.
- **Save-and-continue.** Return to `/add`, fill another name, click `保存して続けて追加`. URL has `saved=1` and text `保存しました。続けてどうぞ。`.
- **Proof.** Snapshot/screenshot home showing the new name; optionally open `/` filter chips. Write feature id `add-stock` / entry `nav-追加` in `NOTES.txt`.

## Gotchas

- Empty name does not save (server returns without redirect) — always fill `品名`.
- Storage / expiry type buttons are `type="button"`; they must be clicked before submit so hidden fields update.
- 「よく買うもの」 chips only appear after prior purchases exist.
