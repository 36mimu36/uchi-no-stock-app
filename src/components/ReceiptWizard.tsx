"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { addItemsFromReceipt } from "@/lib/actions";
import { clearReceiptJobAction } from "@/lib/receipt";
import type { ReceiptLine, ReceiptParseResult, ReceiptJob } from "@/lib/receipt-types";
import { CATEGORIES, toInputDate } from "@/lib/stock";

type ConfirmLine = ReceiptLine & {
  id: string;
  include: boolean;
  category: string;
  storage: string;
  expiryType: "use_by" | "best_before" | "none";
  expiryDate: string;
};

type Phase = "pick" | "camera" | "uploading" | "confirm";

const storages = [
  { key: "fridge", label: "冷蔵" },
  { key: "freezer", label: "冷凍" },
  { key: "pantry", label: "常温" },
];

function guessCategory(name: string): string {
  if (/肉|豚|鶏|牛|魚|刺身/.test(name)) return "肉・魚";
  if (/野菜|果物|サラダ|レタス|トマト|バナナ/.test(name)) return "野菜・果物";
  if (/牛乳|卵|ヨーグルト|チーズ|バター/.test(name)) return "乳製品・卵";
  if (/米|パン|麺|パスタ/.test(name)) return "主食";
  if (/醤油|味噌|塩|砂糖|油|みりん/.test(name)) return "調味料";
  if (/水|茶|ジュース|飲料|ビール/.test(name)) return "飲料";
  if (/ティッシュ|洗剤|石鹸|シャンプー/.test(name)) return "日用品";
  return "その他";
}

function guessStorage(category: string): string {
  if (category === "肉・魚" || category === "乳製品・卵" || category === "野菜・果物") return "fridge";
  if (category === "日用品" || category === "調味料") return "pantry";
  return "fridge";
}

function toConfirmLines(result: ReceiptParseResult): ConfirmLine[] {
  const week = toInputDate(new Date(Date.now() + 7 * 86400000));
  return result.lines.map((l, i) => {
    const category = guessCategory(l.name);
    return {
      ...l,
      id: `${i}-${l.name}`,
      include: true,
      category,
      storage: guessStorage(category),
      expiryType: "best_before" as const,
      expiryDate: week,
    };
  });
}

async function uploadJpegAndGo(jpeg: Blob, router: ReturnType<typeof useRouter>, setError: (s: string | null) => void, setPhase: (p: Phase) => void) {
  setPhase("uploading");
  setError(null);
  const fd = new FormData();
  fd.append("image", jpeg, "receipt.jpg");
  const res = await fetch("/api/receipt-upload", { method: "POST", body: fd });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; jobId?: string; error?: string } | null;
  if (!res.ok || !data?.ok || !data.jobId) {
    setError(data?.error || "読み取りに失敗しました。もう一度お試しください。");
    setPhase("pick");
    return;
  }
  // ハード遷移で確認画面を確実に開く（SPA 状態に依存しない）
  window.location.assign(`/add/receipt?job=${encodeURIComponent(data.jobId)}`);
}

export function ReceiptWizard({
  initialJob,
  initialError,
}: {
  initialJob?: ReceiptJob | null;
  initialError?: string | null;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [phase, setPhase] = useState<Phase>(initialJob ? "confirm" : "pick");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [preview, setPreview] = useState<string | null>(initialJob?.previewDataUrl ?? null);
  const [store, setStore] = useState(initialJob?.result.store ?? "");
  const [purchasedAt, setPurchasedAt] = useState(initialJob?.result.purchasedAt ?? toInputDate(new Date()));
  const [lines, setLines] = useState<ConfirmLine[]>(initialJob ? toConfirmLines(initialJob.result) : []);
  const [jobId, setJobId] = useState<string | null>(initialJob?.id ?? null);
  const [pending, start] = useTransition();
  const [secureOk, setSecureOk] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    setSecureOk(typeof window !== "undefined" && window.isSecureContext);
  }, []);

  const stopCamera = () => {
    const video = videoRef.current;
    if (video) {
      video.srcObject = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraReady(false);
  };

  useEffect(() => () => stopCamera(), []);

  // Attach stream only after the <video> is mounted (iPhone: rAF before commit → black screen).
  useEffect(() => {
    if (phase !== "camera") return;
    const stream = streamRef.current;
    const video = videoRef.current;
    if (!stream || !video) return;

    let cancelled = false;
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;

    const markReady = () => {
      if (!cancelled && video.videoWidth > 0) setCameraReady(true);
    };

    const onMeta = () => {
      markReady();
      void video.play().then(markReady).catch(() => {
        /* autoplay policy; still try ready on metadata */
        markReady();
      });
    };

    video.addEventListener("loadedmetadata", onMeta);
    if (video.readyState >= 1) onMeta();
    else void video.play().then(markReady).catch(() => undefined);

    return () => {
      cancelled = true;
      video.removeEventListener("loadedmetadata", onMeta);
    };
  }, [phase]);

  const openCamera = async () => {
    setError(null);
    stopCamera();
    if (!window.isSecureContext) {
      setError("カメラには HTTPS が必要です。Mac で npm run dev:phone を起動し、https:// の URL で開き直してください。");
      return;
    }
    try {
      let stream: MediaStream;
      try {
        // Prefer back camera; avoid over-constrained 1080p which can black-screen on some iPhones.
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }
      streamRef.current = stream;
      setCameraReady(false);
      setPhase("camera");
    } catch {
      setError("カメラを開けませんでした。ブラウザのカメラ許可を確認するか、アルバムから選んでください。");
      setPhase("pick");
    }
  };

  const snapCamera = async () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    const max = 1280;
    const scale = Math.min(1, max / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const jpeg: Blob | null = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.72));
    if (!jpeg) {
      setError("撮影に失敗しました。");
      return;
    }
    stopCamera();
    setPreview(URL.createObjectURL(jpeg));
    try {
      await uploadJpegAndGo(jpeg, router, setError, setPhase);
    } catch {
      setError("通信に失敗しました。Wi‑Fi とサーバー起動を確認してください。");
      setPhase("pick");
    }
  };

  const onAlbum = (file: File | null) => {
    if (!file) return;
    void (async () => {
      try {
        // 可能なら JPEG 化（HEIC 対策）。失敗したら元ファイルを送る
        let blob: Blob = file;
        try {
          const bmp = await createImageBitmap(file);
          const max = 1280;
          const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(bmp.width * scale));
          canvas.height = Math.max(1, Math.round(bmp.height * scale));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
            const j = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.72));
            if (j) blob = j;
          }
          bmp.close();
        } catch {
          /* use original */
        }
        setPreview(URL.createObjectURL(blob));
        await uploadJpegAndGo(blob, router, setError, setPhase);
      } catch {
        setError("画像の処理に失敗しました。フォトライブラリから選び直してください。");
        setPhase("pick");
      }
    })();
  };

  const updateLine = (id: string, patch: Partial<ConfirmLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const save = () => {
    setError(null);
    const selected = lines.filter((l) => l.include);
    if (selected.length === 0) {
      setError("登録する品目を1つ以上選んでください。");
      return;
    }
    for (const l of selected) {
      if (l.expiryType !== "none" && !l.expiryDate) {
        setError(`「${l.name}」の期限を入力するか、期限なしにしてください。`);
        return;
      }
    }
    start(async () => {
      const res = await addItemsFromReceipt(
        selected.map((l) => ({
          name: l.name,
          quantity: l.quantity,
          unit: l.unit,
          category: l.category,
          storage: l.storage,
          expiryType: l.expiryType,
          expiryDate: l.expiryType === "none" ? null : l.expiryDate,
          price: l.price,
          store: store.trim() || null,
          purchasedAt,
        })),
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (jobId) await clearReceiptJobAction(jobId);
      router.push("/");
      router.refresh();
    });
  };

  if (phase === "camera") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[14px] text-muted">この画面のまま撮影します（アプリを切り替えません）。</p>
        <div className="relative overflow-hidden rounded-xl bg-black aspect-[3/4]">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="absolute inset-0 h-full w-full object-cover bg-black"
          />
        </div>
        {error && <p className="text-[13px] text-brick font-medium">{error}</p>}
        <button type="button" className="btn-primary" disabled={!cameraReady} onClick={() => void snapCamera()}>
          {cameraReady ? "シャッター（この場で撮影）" : "カメラ準備中…"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            stopCamera();
            setPhase("pick");
          }}
        >
          キャンセル
        </button>
      </div>
    );
  }

  if (phase === "pick" || phase === "uploading") {
    return (
      <div className="flex flex-col gap-4">
        {!secureOk && (
          <p className="text-[13px] text-brick font-medium rounded-xl bg-brick-soft px-3 py-2">
            いまは HTTP 接続です。iPhone のシステムカメラに切り替えると、戻ったときに写真が消えます。パソコンで{" "}
            <code className="text-[12px]">npm run dev:phone</code> を実行し、
            <strong> https://（このパソコンのLAN IP）:3000 </strong>
            で開き直してください（警告が出たら「詳細」→続行）。その IP は{" "}
            <code className="text-[12px]">UCHI_DEV_ORIGINS</code> に入れてください。
          </p>
        )}
        {secureOk && (
          <p className="text-[14px] text-muted">「この画面で撮る」なら、カメラアプリに切り替わらないので安定します。</p>
        )}
        {error && (
          <div className="rounded-xl bg-brick-soft px-3 py-3 flex flex-col gap-2.5" role="alert">
            <p className="text-[13px] text-brick font-medium">{error}</p>
            <Link href="/add" className="btn-secondary">
              手入力で追加
            </Link>
          </div>
        )}
        {secureOk ? (
          <button type="button" className="btn-primary" disabled={phase === "uploading"} onClick={() => void openCamera()}>
            この画面で撮る
          </button>
        ) : null}
        <label className={`${secureOk ? "btn-secondary" : "btn-primary"} cursor-pointer ${phase === "uploading" ? "opacity-60 pointer-events-none" : ""}`}>
          {phase === "uploading" ? "読み取り中…" : "フォトライブラリから選ぶ"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="フォトライブラリから選ぶ"
            disabled={phase === "uploading"}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = "";
              // capture 無し。シートで「写真を撮る」を選ぶと同じ問題が起きるので、ライブラリ選択を促す
              onAlbum(f);
            }}
          />
        </label>
        <p className="text-[12px] text-muted">
          ライブラリから選ぶときは、シートで「写真を撮る」ではなく「フォトライブラリ」を選んでください。先にカメラアプリで撮って保存しておくのが確実です。
        </p>
        {phase === "uploading" && <p className="text-[13px] text-muted text-center">解析中です。このまま待ってください…</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="選択したレシート" className="w-full rounded-xl border border-line object-cover max-h-40" />
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
          購入日
          <input type="date" className="field" value={purchasedAt} onChange={(e) => setPurchasedAt(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
          購入場所
          <input className="field" value={store} onChange={(e) => setStore(e.target.value)} placeholder="店名" />
        </label>
      </div>
      <p className="text-[12px] text-muted">期限は必須です（または期限なし）。不要な行はチェックを外してください。</p>
      <div className="flex flex-col gap-3">
        {lines.map((l) => (
          <div key={l.id} className={`card p-3 flex flex-col gap-2.5 ${l.include ? "" : "opacity-50"}`}>
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1 w-[22px] h-[22px] accent-moss shrink-0"
                checked={l.include}
                aria-label={`${l.name}を登録`}
                onChange={(e) => updateLine(l.id, { include: e.target.checked })}
              />
              <div className="flex-1 flex flex-col gap-2">
                <input className="field" value={l.name} onChange={(e) => updateLine(l.id, { name: e.target.value })} aria-label="品名" />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    className="field"
                    type="number"
                    step="0.5"
                    min="0"
                    value={l.quantity}
                    onChange={(e) => updateLine(l.id, { quantity: Number(e.target.value) || 1 })}
                    aria-label="数量"
                  />
                  <input className="field" value={l.unit} onChange={(e) => updateLine(l.id, { unit: e.target.value })} aria-label="単位" />
                  <input
                    className="field"
                    type="number"
                    inputMode="numeric"
                    placeholder="¥"
                    value={l.price ?? ""}
                    onChange={(e) => updateLine(l.id, { price: e.target.value === "" ? null : Number(e.target.value) || null })}
                    aria-label="価格"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select className="field" value={l.category} onChange={(e) => updateLine(l.id, { category: e.target.value })} aria-label="カテゴリ">
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select className="field" value={l.storage} onChange={(e) => updateLine(l.id, { storage: e.target.value })} aria-label="保管場所">
                    {storages.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["use_by", "消費"],
                      ["best_before", "賞味"],
                      ["none", "なし"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => updateLine(l.id, { expiryType: k })}
                      className={`h-9 rounded-xl border text-[12px] ${l.expiryType === k ? "bg-moss border-moss text-white font-medium" : "bg-white border-line"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {l.expiryType !== "none" && (
                  <input
                    type="date"
                    className="field"
                    value={l.expiryDate}
                    required
                    onChange={(e) => updateLine(l.id, { expiryDate: e.target.value })}
                    aria-label="期限日"
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {error && (
        <p className="text-[13px] text-brick font-medium rounded-xl bg-brick-soft px-3 py-2" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2.5">
        <button
          type="button"
          className="btn-secondary"
          disabled={pending}
          onClick={() => {
            if (jobId) void clearReceiptJobAction(jobId);
            setJobId(null);
            setLines([]);
            setPreview(null);
            setError(null);
            setPhase("pick");
            router.replace("/add/receipt");
          }}
        >
          撮り直す
        </button>
        <button type="button" className="btn-primary" disabled={pending} onClick={save}>
          {pending ? "保存中…" : `${lines.filter((l) => l.include).length}品を登録`}
        </button>
      </div>
    </div>
  );
}
