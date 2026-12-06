import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { createHousehold, joinHousehold } from "@/lib/actions";

export default async function JoinPage({ searchParams }: PageProps<"/join">) {
  if (await getSession()) redirect("/");
  const sp = await searchParams;
  const error = sp.error === "code";

  return (
    <div className="mx-auto w-full max-w-md px-5 pt-14 pb-10 flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[30px] font-bold">うちのストック</h1>
        <p className="text-[14px] text-muted">家の食材・日用品の在庫と期限を、家族みんなで共有します。</p>
      </header>

      <section className="card p-5 flex flex-col gap-4">
        <h2 className="text-[16px] font-bold">はじめての方：世帯を作る</h2>
        <form action={createHousehold} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
            世帯の名前
            <input name="householdName" className="field" placeholder="例：三村家" />
          </label>
          <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
            あなたの表示名
            <input name="memberName" className="field" placeholder="例：まさと" />
          </label>
          <button className="btn-primary" type="submit">世帯を作ってはじめる</button>
        </form>
      </section>

      <section className="card p-5 flex flex-col gap-4">
        <h2 className="text-[16px] font-bold">家族から招待された方</h2>
        {error && <p className="text-[13px] text-brick font-medium">招待コードが見つかりません。</p>}
        <form action={joinHousehold} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
            招待コード（6文字）
            <input name="inviteCode" className="field uppercase tracking-widest" maxLength={6} placeholder="ABC123" required />
          </label>
          <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
            あなたの表示名
            <input name="memberName" className="field" placeholder="例：はな" />
          </label>
          <button className="btn-secondary" type="submit">この世帯に参加する</button>
        </form>
      </section>
    </div>
  );
}
