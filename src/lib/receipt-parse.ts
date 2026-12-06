import Anthropic from "@anthropic-ai/sdk";
import { guardReceiptImage } from "@/lib/receipt-image";
import type { ReceiptLine, ReceiptParseResult } from "@/lib/receipt-types";

export type ReceiptParseOutcome =
  | { ok: true; result: ReceiptParseResult }
  | { ok: false; error: string };

const MEDIA = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function normalizeMediaType(raw: string): string {
  const t = raw.toLowerCase().split(";")[0]?.trim() ?? "";
  if (t === "image/jpg") return "image/jpeg";
  return t;
}

export async function parseReceiptBuffer(input: {
  mediaType: string;
  buffer: Buffer;
}): Promise<ReceiptParseOutcome> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: "ANTHROPIC_API_KEY が未設定です。.env に設定するとレシート読み取りが使えます。" };
  }
  if (input.buffer.length > 4_000_000) {
    return { ok: false, error: "画像が大きすぎます。もう少し離れて撮り直すか、画質を下げてください。" };
  }
  const mediaType = normalizeMediaType(input.mediaType || "image/jpeg");
  if (!MEDIA.has(mediaType)) {
    return {
      ok: false,
      error: "この写真形式には対応していません。アルバムから JPEG の写真を選ぶか、設定で「カメラを互換性優先」にしてください。",
    };
  }
  const guarded = guardReceiptImage({ mediaType, buffer: input.buffer });
  if (!guarded.ok) return guarded;

  const base64 = input.buffer.toString("base64");

  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 2500,
      system:
        "あなたは日本のスーパー・コンビニのレシートから購入品を読み取るアシスタントです。" +
        "食材・日用品の行だけを抽出し、合計・税・ポイント・釣り・値引きのみの行は除外してください。" +
        "白紙・極端に不鮮明・レシート以外の画像では lines を空配列にしてください。推測で品目を作らないでください。" +
        "必ず JSON オブジェクトのみを返してください。",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
                data: base64,
              },
            },
            {
              type: "text",
              text:
                "このレシート画像から購入品を抽出してください。" +
                '次の形式の JSON のみを出力: {"store":string|null,"purchasedAt":"YYYY-MM-DD"|null,"lines":[{"name":string,"quantity":number,"unit":string,"price":number|null}]}' +
                " quantity が不明なら 1。unit が不明なら「個」。price は税込の円（整数）。日付が読めなければ purchasedAt は null。" +
                " レシートが読めない場合は lines を [] にしてください。",
            },
          ],
        },
      ],
    });

    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return { ok: false, error: "レシートの解析に失敗しました。もう一度お試しください。" };

    const raw = JSON.parse(m[0]) as {
      store?: unknown;
      purchasedAt?: unknown;
      lines?: unknown;
    };
    const linesIn = Array.isArray(raw.lines) ? raw.lines : [];
    const lines: ReceiptLine[] = [];
    for (const row of linesIn) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      const name = String(r.name ?? "").trim();
      if (!name) continue;
      const quantity = Number(r.quantity);
      const unit = String(r.unit ?? "個").trim() || "個";
      const priceNum = r.price == null || r.price === "" ? null : Number(r.price);
      lines.push({
        name,
        quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
        unit,
        price: priceNum != null && Number.isFinite(priceNum) ? Math.round(priceNum) : null,
      });
    }
    if (lines.length === 0) {
      return { ok: false, error: "品目が見つかりませんでした。明るい場所でもう一度撮ってください。" };
    }
    const purchasedAt =
      typeof raw.purchasedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.purchasedAt) ? raw.purchasedAt : null;
    const store = typeof raw.store === "string" && raw.store.trim() ? raw.store.trim() : null;
    return { ok: true, result: { store, purchasedAt, lines } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/api[_ ]?key|authentication|401/i.test(msg)) {
      return { ok: false, error: "APIキーが無効のようです。.env の ANTHROPIC_API_KEY を確認してください。" };
    }
    if (/timeout|network|fetch failed|ECONNRESET/i.test(msg)) {
      return { ok: false, error: "通信に失敗しました。Wi‑Fi を確認してもう一度お試しください。" };
    }
    return { ok: false, error: "レシートの解析に失敗しました。もう一度お試しください。" };
  }
}
