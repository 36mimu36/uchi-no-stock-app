import { and, eq, asc } from "drizzle-orm";
import { db, schema } from "@/db";

export type Prediction = {
  name: string;
  daysLeft: number; // 切れると推定される日数（0以下 = もう切れているはず）
  reason: string;
  inStock: boolean;
};

/**
 * 不足予測（シンプル版）
 * 購入履歴が2回以上ある品名について、平均購入間隔を消費ペースとみなし、
 * 直近の購入日 + 平均間隔 を「次に必要になる日」と推定する。
 * 在庫が残っていても、その日が近ければ候補に出す。
 */
export async function predictShortages(householdId: string, horizonDays = 7): Promise<Prediction[]> {
  const logs = await db
    .select({ name: schema.purchaseLogs.name, purchasedAt: schema.purchaseLogs.purchasedAt })
    .from(schema.purchaseLogs)
    .where(eq(schema.purchaseLogs.householdId, householdId))
    .orderBy(asc(schema.purchaseLogs.purchasedAt));

  const byName = new Map<string, Date[]>();
  for (const l of logs) {
    const arr = byName.get(l.name) ?? [];
    arr.push(new Date(l.purchasedAt));
    byName.set(l.name, arr);
  }

  const stock = await db
    .select({ name: schema.items.name })
    .from(schema.items)
    .where(and(eq(schema.items.householdId, householdId), eq(schema.items.status, "in_stock")));
  const inStockNames = new Set(stock.map((s) => s.name));

  const pending = await db
    .select({ name: schema.shoppingItems.name })
    .from(schema.shoppingItems)
    .where(and(eq(schema.shoppingItems.householdId, householdId), eq(schema.shoppingItems.done, false)));
  const alreadyListed = new Set(pending.map((p) => p.name));

  // ローカル日付ベースの「日番号」（タイムゾーンずれ防止）
  const dayIndex = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const fromDayIndex = (n: number) => new Date(n * 86400000 + new Date().getTimezoneOffset() * 60000);
  const todayDay = dayIndex(new Date());
  const out: Prediction[] = [];

  for (const [name, dates] of byName) {
    if (dates.length < 2 || alreadyListed.has(name)) continue;
    // 同日複数購入は1回にまとめる
    const days = Array.from(new Set(dates.map(dayIndex))).sort((a, b) => a - b);
    if (days.length < 2) continue;
    const gaps = days.slice(1).map((d, i) => d - days[i]);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const last = days[days.length - 1];
    const nextNeeded = last + avg;
    const daysLeft = Math.round(nextNeeded - todayDay);
    if (daysLeft <= horizonDays) {
      const lastDate = fromDayIndex(last);
      out.push({
        name,
        daysLeft,
        reason: `約${Math.round(avg)}日ごとに購入（前回 ${lastDate.getMonth() + 1}/${lastDate.getDate()}）`,
        inStock: inStockNames.has(name),
      });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}
