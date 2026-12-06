"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { deleteReceiptJob, loadReceiptJob, saveReceiptJob } from "@/lib/receipt-jobs";
import { parseReceiptBuffer, type ReceiptParseOutcome } from "@/lib/receipt-parse";
import type { ReceiptJob, ReceiptLine, ReceiptParseResult } from "@/lib/receipt-types";

export type { ReceiptLine, ReceiptParseResult, ReceiptJob, ReceiptParseOutcome };
export { parseReceiptBuffer };

export async function parseReceiptImage(formData: FormData): Promise<ReceiptParseOutcome> {
  const s = await getSession();
  if (!s) redirect("/join");
  const file = formData.get("image");
  if (!(file instanceof Blob) || file.size === 0) {
    return { ok: false, error: "画像を読み取れませんでした。もう一度撮影してください。" };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  return parseReceiptBuffer({ mediaType: file.type || "image/jpeg", buffer });
}

/** フォーム送信用（互換）。現在の推奨経路は /api/receipt-upload + 画面内カメラ */
export async function uploadReceiptForm(formData: FormData) {
  const s = await getSession();
  if (!s) redirect("/join");

  const file = formData.get("image");
  if (!(file instanceof Blob) || file.size === 0) {
    redirect("/add/receipt?error=" + encodeURIComponent("画像を受け取れませんでした。もう一度選んでください。"));
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const mediaType = (file.type || "image/jpeg").toLowerCase();
  const out = await parseReceiptBuffer({ mediaType, buffer });
  if (!out.ok) {
    redirect("/add/receipt?error=" + encodeURIComponent(out.error));
  }

  let previewDataUrl: string | null = null;
  try {
    const mt = mediaType.startsWith("image/") ? mediaType.split(";")[0]! : "image/jpeg";
    if (buffer.length < 900_000) {
      previewDataUrl = `data:${mt};base64,${buffer.toString("base64")}`;
    }
  } catch {
    previewDataUrl = null;
  }

  const job = saveReceiptJob({
    householdId: s.householdId,
    result: out.result,
    previewDataUrl,
  });
  redirect(`/add/receipt?job=${job.id}`);
}

export async function getReceiptJobAction(jobId: string): Promise<ReceiptJob | null> {
  const s = await getSession();
  if (!s) redirect("/join");
  return loadReceiptJob(jobId, s.householdId);
}

export async function clearReceiptJobAction(jobId: string) {
  const s = await getSession();
  if (!s) return;
  const job = loadReceiptJob(jobId, s.householdId);
  if (job) deleteReceiptJob(jobId);
}
