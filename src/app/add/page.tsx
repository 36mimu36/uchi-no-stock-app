import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { AddForm } from "@/components/AddForm";
import { getSession } from "@/lib/session";
import { frequentNames } from "@/lib/actions";

const comingSoon = [
  { label: "注文メール", icon: <><path d="M3 6h18v12H3z" /><path d="m3 7 9 6 9-6" /></> },
  { label: "バーコード", icon: <path d="M4 5v14M8 5v14M11 5v14M15 5v14M19 5v14" /> },
];

export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const s = await getSession();
  if (!s) redirect("/join");
  const sp = await searchParams;
  const frequent = await frequentNames(s.householdId);

  return (
    <Shell title="ストックを追加">
      {sp.saved === "1" && <p className="text-[13px] text-moss font-medium -mt-2">保存しました。続けてどうぞ。</p>}
      <div className="grid grid-cols-3 gap-2">
        <Link
          href="/add/receipt"
          className="h-16 rounded-xl border border-moss bg-moss-soft text-[12px] text-moss-deep flex flex-col items-center justify-center gap-1 font-medium"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h3l2-3h6l2 3h3v12H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          レシート
        </Link>
        {comingSoon.map((c) => (
          <button key={c.label} type="button" disabled className="h-16 rounded-xl border border-line bg-white text-[12px] text-muted flex flex-col items-center justify-center gap-1 opacity-60">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {c.icon}
            </svg>
            {c.label}
            <span className="text-[10px]">（今後）</span>
          </button>
        ))}
      </div>
      <AddForm key={String(sp.saved)} frequent={frequent} />
    </Shell>
  );
}
