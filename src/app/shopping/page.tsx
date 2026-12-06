import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { ShoppingRow } from "@/components/ShoppingRow";
import { getSession } from "@/lib/session";
import { addShoppingItem, clearDoneShopping } from "@/lib/actions";
import { predictShortages } from "@/lib/predict";

export default async function ShoppingPage() {
  const s = await getSession();
  if (!s) redirect("/join");

  const list = await db
    .select()
    .from(schema.shoppingItems)
    .where(eq(schema.shoppingItems.householdId, s.householdId))
    .orderBy(schema.shoppingItems.done, desc(schema.shoppingItems.createdAt));
  const open = list.filter((i) => !i.done);
  const done = list.filter((i) => i.done);
  const predictions = await predictShortages(s.householdId);

  return (
    <Shell title="買い物リスト" subtitle="購入履歴のペースから、切れそうなものを予測します">
      {predictions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[12px] font-bold text-amber tracking-wide">もうすぐ切れそう（自動予測）</h2>
          {predictions.map((p) => (
            <form key={p.name} action={addShoppingItem} className="card p-3 flex items-center gap-3">
              <input type="hidden" name="name" value={p.name} />
              <input type="hidden" name="reason" value="predicted" />
              <input type="hidden" name="note" value={p.reason} />
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <div className="text-[15px] font-medium truncate">{p.name}</div>
                <div className="text-[12px] text-muted truncate">
                  {p.reason}
                  {p.inStock ? "" : " ・ 在庫なし"}
                </div>
              </div>
              <span className={`text-[11px] font-bold px-2 py-1 rounded-lg ${p.daysLeft <= 3 ? "bg-amber-soft text-amber" : "bg-sand text-muted"}`}>
                {p.daysLeft <= 0 ? "今" : `${p.daysLeft}日`}
              </span>
              <button className="h-9 px-3 rounded-full bg-moss text-white text-[12px] font-bold" type="submit">
                リストへ
              </button>
            </form>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-[12px] font-bold text-moss tracking-wide">リスト（{s.householdName}で共有）</h2>
        {open.length === 0 && <p className="text-[13px] text-muted">リストは空です。</p>}
        {open.map((i) => (
          <ShoppingRow key={i.id} item={i} />
        ))}
        <form action={addShoppingItem} className="flex gap-2">
          <input name="name" className="field" placeholder="品名を追加…" aria-label="品名を追加" required />
          <button className="w-12 h-12 rounded-xl bg-moss text-white text-2xl shrink-0" type="submit" aria-label="追加">
            ＋
          </button>
        </form>
      </section>

      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[12px] font-bold text-muted tracking-wide">購入済み</h2>
            <form action={clearDoneShopping}>
              <button className="text-[12px] text-muted underline">すべて消す</button>
            </form>
          </div>
          {done.map((i) => (
            <ShoppingRow key={i.id} item={i} />
          ))}
        </section>
      )}
    </Shell>
  );
}
