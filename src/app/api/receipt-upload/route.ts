import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { parseReceiptBuffer } from "@/lib/receipt-parse";
import { saveReceiptJob } from "@/lib/receipt-jobs";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) {
    return NextResponse.json({ ok: false, error: "ログインが必要です。" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "画像を受け取れませんでした。" }, { status: 400 });
  }

  const file = form.get("image");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "画像を受け取れませんでした。" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const mediaType = (file.type || "image/jpeg").toLowerCase();
  const out = await parseReceiptBuffer({ mediaType, buffer });
  if (!out.ok) {
    return NextResponse.json({ ok: false, error: out.error }, { status: 422 });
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

  return NextResponse.json({ ok: true, jobId: job.id });
}
