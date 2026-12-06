# Recipe suggestions

`/recipes` proposes meals from current stock via Claude when `ANTHROPIC_API_KEY` is set; otherwise shows a clear configuration error.

## Sub-features

- `recipe-suggest` returns recipe cards after 「提案」.
- `recipe-missing-key` shows the ANTHROPIC_API_KEY error without inventing recipes.
- `recipe-empty-stock` errors when stock is empty.
- `recipe-to-shopping` can add missing ingredients to the shopping list (when recipes return).

## How to get to it (user POV)

- Bottom nav 「レシピ」.
- Home banner 「期限が近い食材でレシピを提案」 when urgent items exist.
- Direct `/recipes` while signed in.

## Driving it with agent-browser (ab.sh)

Preconditions:

- Doctor OK; signed-in session.
- For success path: stock has ≥1 item and host `.env` (or process env) has `ANTHROPIC_API_KEY` visible to the verify Next process (launch inherits the environment; `.env` is loaded by Next).
- For no-key path: ensure the verify process has no key, or assert whichever path the running instance actually has.

- **Open recipes.** Run `ab.sh open /recipes` then `ab.sh snapshot -i -c`. Title area `今日のレシピ提案`; button `提案`.
- **No-key / empty proof (default on fresh verify without key).** Click `提案`. Observable: brick-colored error text either `ANTHROPIC_API_KEY が未設定です` or `在庫がありません`. Capture snapshot + screenshot — this is a valid proof for the configured environment.
- **With key + stock.** Fill optional mood, click `提案`, wait for cards (titles, 使う/足りない). Expand a title; optionally add missing items to shopping.
- **Proof.** `NOTES.txt` must state which path ran (key present or not). Do not claim recipe generation succeeded without recipe titles in the snapshot.

## Gotchas

- Launch does not strip `ANTHROPIC_API_KEY` from the parent environment; if the machine has a key, the success path may run — still prove via visible recipe titles.
- Network call can take several seconds; wait and re-snapshot rather than failing immediately.
- Never mock the Anthropic API inside the app for verification; use the real boundary behavior.
