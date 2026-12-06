# うちのストック

家の食材・日用品の在庫と賞味期限を家族で共有する Web アプリ。

- 期限が近い順の在庫一覧（冷蔵 / 冷凍 / 常温で絞り込み、開封・減らす・使い切り）
- 手入力での追加（よく買うものチップ、+3日/+1週 などのクイック期限）
- 買い物リスト（家族と共有。使い切りで自動追加、購入履歴から「そろそろ切れる」を予測）
- レシピ提案（Claude API。期限が近い食材を優先し、足りない材料は買い物リストへ）
- 世帯は招待コード（6文字）で家族を招待

## セットアップ

```bash
npm install
cp .env.example .env
npx drizzle-kit migrate   # data/dev.db を作成
npm run dev               # http://localhost:3000
```

スマホから試すときは同じ Wi-Fi で、`.env` の `UCHI_DEV_ORIGINS` にこのパソコンの LAN IP（スキームなし）を入れてから開く。HTTP なら `npm run dev` の `http://（そのIP）:3000`、カメラ撮影なら `npm run dev:phone` の `https://（そのIP）:3000`。

レシピ提案を使う場合は `.env` に `ANTHROPIC_API_KEY` を設定。

## 構成

- Next.js 16（App Router / Server Actions）+ Tailwind v4
- Drizzle ORM + libsql（ローカルは SQLite ファイル）
- 認証は「招待コードを知っている人 = 家族」の最小構成。Cookie にメンバー ID を保存

```
src/
  app/            画面（/ ホーム, /add 追加, /shopping 買い物, /recipes レシピ, /join 参加）
  components/     UI 部品
  db/schema.ts    テーブル定義
  lib/actions.ts  Server Actions（在庫・買い物リスト・世帯）
  lib/predict.ts  不足予測ロジック
  lib/recipes.ts  Claude API でレシピ提案
```

## DB 項目（items）

| 項目 | 内容 |
|---|---|
| name / category | 品名、カテゴリ |
| quantity / unit | 数量・単位（残量を減らせる） |
| storage | fridge / freezer / pantry |
| expiryDate / expiryType | 期限日と種別（use_by 消費 / best_before 賞味 / none） |
| openedAt | 開封日 |
| purchasedAt / store / price | 購入日・購入場所・価格 |
| source | manual / receipt / email / barcode（将来の取り込み元） |
| status | in_stock / used / discarded |
| addedById | 追加したメンバー |

在庫追加時に `purchase_logs` に自動記録し、不足予測に使います。

## クラウドに載せる

1. DB: [Turso](https://turso.tech)（libsql、無料枠あり）でDBを作り、`.env` の `DATABASE_URL` / `DATABASE_AUTH_TOKEN` を差し替え → `npx drizzle-kit migrate`
2. アプリ: Vercel にデプロイし、環境変数に同じ値と `ANTHROPIC_API_KEY` を設定

Supabase(Postgres) を使いたい場合は `src/db/schema.ts` を `drizzle-orm/pg-core` に書き換え、`drizzle.config.ts` の dialect を `postgresql` に、`src/db/index.ts` を `drizzle-orm/postgres-js` に変えます（型はほぼ1対1で対応）。

## 今後の入力方法（設計メモ）

- **レシート**: 写真をアップロード → Claude の画像入力で `[{name, quantity, price}]` を抽出 → 確認画面で期限を入れて一括登録（`source: receipt`）
- **注文メール**: Gmail API でラベル付きメールを取得 → 同様に抽出（`source: email`）
- **バーコード**: ブラウザの BarcodeDetector API で JAN を読み、品名マスタから補完
