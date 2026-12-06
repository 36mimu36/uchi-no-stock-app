# Receipt fixtures

Committed images for the receipt-import verification loop (local skill + Cloud Automation). Not for production.

| File | Use |
|---|---|
| `receipt-sample.jpg` | Happy path: Claude Vision should extract 牛乳 / 卵 / トマト (see `receipt-sample.expected.json`) |
| `receipt-blank.jpg` | Tiny 8×8 JPEG: must be rejected **before** Vision (HTTP 422, 小さすぎ / 読めません). Never confirm screen. |
| `receipt-sample.expected.json` | Substrings that must appear in parsed line names on happy path |

Daily / Automation DoD: `MODE=suite` (empty 400 + blank 422 + sample happy-or-soft-fail).

