# Create / join household

Unauthenticated users land on `/join`, create a household or join with a 6-character invite code, then receive a cookie session and land on home.

## Sub-features

- `join-create` creates a household with display names and redirects to `/`.
- `join-invite` joins an existing household via invite code.
- `join-bad-code` shows an error when the invite code is unknown.
- `join-logout` returns to `/join` after logout from home.

## How to get to it (user POV)

- Open the app with no session → redirect to `/join`.
- On `/join`, fill 「はじめての方：世帯を作る」 and submit 「世帯を作ってはじめる」.
- On `/join`, fill 「家族から招待された方」 and submit 「この世帯に参加する」.
- On home, choose 「ログアウト」.

## Driving it with agent-browser (ab.sh)

Preconditions:

- Doctor OK at `http://localhost:3017`.
- Fresh verify DB (no prior cookie in session `uchi-verify`), or logout first.

- **Open join.** Run `ab.sh open /join` then `ab.sh snapshot -i -c`. Heading `うちのストック` and button `世帯を作ってはじめる` are present.
- **Create household.** Fill household and member names, then submit. Run `ab.sh find label "世帯の名前" fill "検証世帯"`, `ab.sh find label "あなたの表示名" fill "検証者"` (first form), `ab.sh find role button click --name "世帯を作ってはじめる"`. URL becomes `/` and page shows household name `検証世帯` plus `招待コード`.
- **Proof create.** Run `ab.sh snapshot -i -c > evidence/<run-id>/join-home.aria.txt` and `ab.sh screenshot evidence/<run-id>/join-home.png`. Artifacts show `検証世帯` and invite code text.
- **Logout.** Run `ab.sh find role button click --name "ログアウト"`. Lands on `/join`.
- **Bad invite.** Run `ab.sh open /join?error=code` or submit code `ZZZZZZ` with a display name via the join form. Page shows `招待コードが見つかりません。`.
- **Join with code.** From a second browser session or after noting the invite code on home before logout: fill `招待コード（6文字）` and display name, click `この世帯に参加する`. Home loads for that household.

## Gotchas

- Two 「あなたの表示名」 fields exist on `/join` — scope by form section (create vs join) via snapshot refs, not blind first match if both are visible.
- Invite codes are uppercase alphanumeric (no `0/1/I/O`); assert the code shown on home after create.
- Creating a household on a shared `:3000` DB pollutes real data — only use the verify instance.
