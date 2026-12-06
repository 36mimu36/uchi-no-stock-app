import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { ReceiptWizard } from "@/components/ReceiptWizard";
import { getSession } from "@/lib/session";
import { loadReceiptJob } from "@/lib/receipt-jobs";

export default async function ReceiptAddPage({ searchParams }: PageProps<"/add/receipt">) {
  const s = await getSession();
  if (!s) redirect("/join");
  const sp = await searchParams;
  const jobId = typeof sp.job === "string" ? sp.job : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const initialJob = jobId ? loadReceiptJob(jobId, s.householdId) : null;

  return (
    <Shell title="レシートから追加" subtitle="写真を読み取り、期限を入れて一括登録します">
      <Link href="/add" className="text-[13px] text-muted underline -mt-2 w-fit">
        手入力に戻る
      </Link>
      <ReceiptWizard initialJob={initialJob} initialError={error} />
    </Shell>
  );
}
