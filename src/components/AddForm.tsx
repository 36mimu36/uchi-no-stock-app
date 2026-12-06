"use client";

import { useState } from "react";
import { addItem } from "@/lib/actions";
import { CATEGORIES, toInputDate } from "@/lib/stock";

const storages = [
  { key: "fridge", label: "冷蔵" },
  { key: "freezer", label: "冷凍" },
  { key: "pantry", label: "常温" },
];

export function AddForm({ frequent }: { frequent: string[] }) {
  const today = new Date();
  const [name, setName] = useState("");
  const [storage, setStorage] = useState("fridge");
  const [expiryType, setExpiryType] = useState<"use_by" | "best_before" | "none">("best_before");
  const [expiry, setExpiry] = useState(toInputDate(new Date(today.getTime() + 7 * 86400000)));

  const plus = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setExpiry(toInputDate(d));
    if (expiryType === "none") setExpiryType("best_before");
  };

  return (
    <form action={addItem} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
        品名
        <input name="name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="例：鶏もも肉" required autoFocus />
      </label>
      {frequent.length > 0 && (
        <div className="flex gap-1.5 flex-wrap items-center -mt-2">
          {frequent.map((n) => (
            <button key={n} type="button" className="chip h-8" onClick={() => setName(n)}>
              {n}
            </button>
          ))}
          <span className="text-[11px] text-muted">よく買うもの</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
          数量
          <div className="flex gap-1.5">
            <input name="quantity" type="number" step="0.5" min="0" defaultValue={1} className="field w-20" />
            <input name="unit" className="field" defaultValue="個" placeholder="単位" />
          </div>
        </label>
        <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
          カテゴリ
          <select name="category" className="field" defaultValue="その他">
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="text-[12px] font-medium text-muted">保管場所</div>
        <input type="hidden" name="storage" value={storage} />
        <div className="grid grid-cols-3 gap-2">
          {storages.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStorage(s.key)}
              className={`h-11 rounded-xl border text-[14px] ${storage === s.key ? "bg-moss border-moss text-white font-medium" : "bg-white border-line"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="text-[12px] font-medium text-muted">期限</div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["use_by", "消費期限"],
              ["best_before", "賞味期限"],
              ["none", "期限なし"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setExpiryType(k)}
              className={`h-11 rounded-xl border text-[13px] ${expiryType === k ? "bg-moss border-moss text-white font-medium" : "bg-white border-line"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <input type="hidden" name="expiryType" value={expiryType} />
        {expiryType !== "none" && (
          <>
            <input name="expiryDate" type="date" className="field" value={expiry} onChange={(e) => setExpiry(e.target.value)} required />
            <div className="flex gap-1.5 flex-wrap">
              {[
                [3, "+3日"],
                [7, "+1週"],
                [14, "+2週"],
                [30, "+1ヶ月"],
                [180, "+半年"],
              ].map(([d, l]) => (
                <button key={d} type="button" className="chip h-8" onClick={() => plus(Number(d))}>
                  {l}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
          購入日
          <input name="purchasedAt" type="date" className="field" defaultValue={toInputDate(today)} />
        </label>
        <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
          価格（任意）
          <input name="price" type="number" inputMode="numeric" className="field" placeholder="¥" />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted">
        購入場所（任意）
        <input name="store" className="field" placeholder="例：ライフ、Amazon" />
      </label>

      <div className="flex gap-2.5 pt-2">
        <button type="submit" name="again" value="1" className="btn-secondary">
          保存して続けて追加
        </button>
        <button type="submit" className="btn-primary">
          保存
        </button>
      </div>
    </form>
  );
}
