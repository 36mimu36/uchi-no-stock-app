import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { ItemCard } from "@/components/ItemCard";
import { getSession } from "@/lib/session";
import { listStock, logout } from "@/lib/actions";
import { predictShortages } from "@/lib/predict";
import { daysUntil, urgency } from "@/lib/stock";

const filters = [
  { key: "all", label: "期限が近い順" },
  { key: "fridge", label: "冷蔵" },
  { key: "freezer", label: "冷凍" },
  { key: "pantry", label: "常温" },
];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const s = await getSession();
  if (!s) redirect("/join");
  const sp = await searchParams;
  const filter = typeof sp.f === "string" ? sp.f : "all";

  const all = await listStock(s.householdId);
  const items = filter === "all" ? all : all.filter((i) => i.storage === filter);
  const counts = { expired: 0, soon: 0 };
  for (const i of all) {
    const u = urgency(daysUntil(i.expiryDate));
    if (u === "expired") counts.expired++;
    if (u === "soon") counts.soon++;
  }
  const predictions = await predictShortages(s.householdId);
  const urgent = all.filter((i) => ["expired", "soon"].includes(urgency(daysUntil(i.expiryDate)))).slice(0, 4);

  const today = new Date();
  const wd = ["日", "月", "火", "水", "木", "金", "土"][today.getDay()];

  return (
    <Shell title={s.householdName} subtitle={`${today.getMonth() + 1}月${today.getDate()}日（${wd}） ・ 在庫 ${all.length}品`}>
      <div className="grid grid-cols-3 gap-2.5">
        <Stat n={counts.expired} label="期限切れ" cls="bg-brick-soft text-brick" />
        <Stat n={counts.soon} label="3日以内" cls="bg-amber-soft text-amber" />
        <Link href="/shopping" className="rounded-xl p-3 bg-moss-soft text-moss flex flex-col gap-0.5">
          <div className="text-[24px] font-bold leading-none">{predictions.length}</div>
          <div className="text-[11px] text-moss-deep">買い足し</div>
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-5 px-5">
        {filters.map((f) => (
          <Link key={f.key} href={f.key === "all" ? "/" : `/?f=${f.key}`} className="chip whitespace-nowrap" data-active={filter === f.key}>
            {f.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="card p-6 text-center flex flex-col gap-3">
          <p className="text-[14px] text-muted">まだ在庫がありません。</p>
          <Link href="/add" className="btn-primary">最初のストックを追加</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      )}

      {urgent.length > 0 && (
        <Link href="/recipes" className="bg-moss text-white rounded-[14px] p-4 flex items-center gap-3">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11h18M5 11a7 7 0 0 1 14 0M4 15h16v2H4z" /></svg>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-bold">期限が近い食材でレシピを提案</div>
            <div className="text-[12px] opacity-90 truncate">{urgent.map((i) => i.name).join("・")} を使うメニュー</div>
          </div>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
        </Link>
      )}

      <div className="text-[12px] text-muted flex items-center justify-between pt-2">
        <span>
          招待コード <b className="tracking-widest text-ink">{s.inviteCode}</b>（{s.memberName}）
        </span>
        <form action={logout}>
          <button className="underline">ログアウト</button>
        </form>
      </div>
    </Shell>
  );
}

function Stat({ n, label, cls }: { n: number; label: string; cls: string }) {
  return (
    <div className={`rounded-xl p-3 flex flex-col gap-0.5 ${cls}`}>
      <div className="text-[24px] font-bold leading-none">{n}</div>
      <div className="text-[11px] opacity-80">{label}</div>
    </div>
  );
}
