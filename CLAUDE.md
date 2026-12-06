@AGENTS.md

# うちのストック — Claude Code 向けガイド

家庭の食材・日用品の在庫と期限を家族で共有する Web アプリ（個人開発）。
詳しい経緯・未着手タスクは `docs/HANDOFF.md` を最初に読むこと。

## 作業ルール
- 不明点・仕様の判断が必要な点は、実装前にユーザーに確認する
- UI文言は日本語。スマホ（幅390px前後）優先で作る
- DBスキーマを変えたら `npx drizzle-kit generate` → `npx drizzle-kit migrate` し、生成された `drizzle/*.sql` もコミットする
- 変更後は `npm run build` が通ることを確認する

## コマンド
- `npm run dev` … 開発サーバー（http://localhost:3000）
- `npm run build` … 型チェック込みの本番ビルド
- `npx drizzle-kit generate` / `npx drizzle-kit migrate` … マイグレーション

## 構成
- Next.js 16（App Router / Server Actions / typed routes の `PageProps<"/path">`）+ Tailwind v4（`src/app/globals.css` の `@theme` にデザイントークン）
- Drizzle ORM + libsql（ローカル: `data/dev.db`、クラウド: Turso 想定）
- 認証なし・招待コード方式。Cookie `uchi_member` に member id（`src/lib/session.ts`）
- データ更新は `src/lib/actions.ts` の Server Actions。必ず `householdId` で絞り込む

## 注意
- `node_modules` `.next` `data` はリポジトリに含めない（`.gitignore` 済み。ローカル DB `data/dev.db` の破損・漏洩を防ぐ）
- スマホから同じ LAN で開くときは `.env` の `UCHI_DEV_ORIGINS` にホスト名だけを書く（プライベート IP はリポジトリに置かない）
- 日付計算は `src/lib/stock.ts` / `src/lib/predict.ts` のローカル日付ベースの関数を使う（UTCずれ対策済み）
