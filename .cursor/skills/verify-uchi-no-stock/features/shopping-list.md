# Shopping list

`/shopping` shows shared open/done items, manual add, predictions (when purchase history exists), and cleanup of purchased rows.

## Sub-features

- `shop-add` adds a named item to the open list.
- `shop-toggle` marks purchased via checkbox.
- `shop-delete` removes a row.
- `shop-clear-done` clears all 購入済み.
- `shop-from-used` receives auto-adds when stock is used up (see home-stock).

## How to get to it (user POV)

- Bottom nav 「買い物」.
- Home stat link 「買い足し」.
- Direct `/shopping` while signed in.

## Driving it with agent-browser (ab.sh)

Preconditions:

- Doctor OK; signed-in household session.

- **Open shopping.** Run `ab.sh open /shopping` then `ab.sh snapshot -i -c`. Heading area shows `買い物リスト`.
- **Add.** Run `ab.sh find role textbox --name "品名を追加" fill "検証ティッシュ"`, then `ab.sh find role button click --name "追加"`. Open list shows `検証ティッシュ` with note `手動で追加`.
- **Toggle done.** Run `ab.sh find role checkbox click --name "検証ティッシュ"` (or check). Item moves under 「購入済み」 with purchaser name.
- **Clear done.** Run `ab.sh find role button click --name "すべて消す"`. Purchased section gone.
- **Proof.** Snapshots before/after add and after toggle; `NOTES.txt` records entry `nav-買い物`.

## Gotchas

- Duplicate open names are ignored by the server (no second row).
- Prediction block 「もうすぐ切れそう」 only appears with enough `purchase_logs` history — do not fail the feature if it is absent on a fresh verify DB.
- Adding stock with the same name marks matching open shopping items done.
