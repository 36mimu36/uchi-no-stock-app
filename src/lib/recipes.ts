"use server";

import Anthropic from "@anthropic-ai/sdk";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { listStock } from "@/lib/actions";
import { daysUntil, STORAGE_LABEL } from "@/lib/stock";

export type Recipe = {
  title: string;
  minutes: number;
  uses: string[]; // 在庫から使う食材
  missing: string[]; // 買い足しが必要な食材
  ingredients: string[]; // 分量つき
  steps: string[];
  why: string; // なぜ提案したか
};

export type RecipeResult = { ok: true; recipes: Recipe[] } | { ok: false; error: string };

export async function suggestRecipes(mood: string): Promise<RecipeResult> {
  const s = await getSession();
  if (!s) redirect("/join");
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: "ANTHROPIC_API_KEY が未設定です。.env に設定するとレシピ提案が使えます。" };
  }
  const stock = await listStock(s.householdId);
  if (stock.length === 0) return { ok: false, error: "在庫がありません。まずストックを追加してください。" };

  const lines = stock.map((i) => {
    const d = daysUntil(i.expiryDate);
    const exp = d === null ? "期限なし" : d < 0 ? `期限切れ${-d}日` : `あと${d}日`;
    return `- ${i.name}（${i.quantity}${i.unit}、${STORAGE_LABEL[i.storage] ?? i.storage}、${exp}）`;
  });

  const client = new Anthropic();
  const res = await client.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 2000,
    system:
      "あなたは家庭料理のアドバイザーです。家にある食材の在庫リストをもとに、期限が近い食材を優先して使い切れる献立を提案します。" +
      "日本の家庭で一般的な調味料（醤油・味噌・塩・砂糖・油・みりん・酒など）は常備されているとみなしてよいですが、それ以外で在庫にないものは missing に入れてください。" +
      "必ず JSON のみを返してください。",
    messages: [
      {
        role: "user",
        content:
          `今日の在庫:\n${lines.join("\n")}\n\n` +
          (mood ? `希望: ${mood}\n\n` : "") +
          `3品提案してください。期限が近いものを優先し、1品目は在庫だけで作れるものにしてください。` +
          `次の形式の JSON 配列のみを出力: [{"title":string,"minutes":number,"uses":string[],"missing":string[],"ingredients":string[],"steps":string[],"why":string}]`,
      },
    ],
  });

  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return { ok: false, error: "提案の解析に失敗しました。もう一度お試しください。" };
  try {
    const recipes = JSON.parse(m[0]) as Recipe[];
    return { ok: true, recipes };
  } catch {
    return { ok: false, error: "提案の解析に失敗しました。もう一度お試しください。" };
  }
}
