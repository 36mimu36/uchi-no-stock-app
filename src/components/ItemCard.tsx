"use client";

import { useTransition } from "react";
import type { Item } from "@/db/schema";
import { adjustQuantity, markOpened, setItemStatus } from "@/lib/actions";
import { daysLabel, daysUntil, EXPIRY_LABEL, fmtDate, STORAGE_LABEL, urgency } from "@/lib/stock";

const badgeStyle: Record<string, string> = {
  expired: "bg-brick-soft text-brick",
  soon: "bg-amber-soft text-amber",
  week: "bg-sand text-muted",
  ok: "bg-sand text-muted",
  none: "bg-sand text-muted",
};

export function ItemCard({ item }: { item: Item }) {
  const [pending, start] = useTransition();
  const d = daysUntil(item.expiryDate);
  const u = urgency(d);
  const qty = Number.isInteger(item.quantity) ? item.quantity : item.quantity.toFixed(1);

  return (
    <div className={`card p-3 flex items-center gap-3 ${pending ? "opacity-50" : ""}`}>
      <div className={`w-11 h-11 rounded-[10px] flex items-center justify-center text-[12px] font-bold text-center leading-tight shrink-0 ${badgeStyle[u]}`}>
        {daysLabel(d)}
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <div className="text-[15px] font-medium truncate">{item.name}</div>
        <div className="text-[12px] text-muted truncate">
          {item.expiryDate ? `${EXPIRY_LABEL[item.expiryType]} ${fmtDate(item.expiryDate)}` : "期限なし"}
          {" ・ "}
          {STORAGE_LABEL[item.storage] ?? item.storage}
          {" ・ "}
          {qty}
          {item.unit}
          {item.openedAt && " ・ 開封済"}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          aria-label="1つ減らす"
          onClick={() => start(() => adjustQuantity(item.id, -1))}
          className="w-11 h-11 rounded-full border border-line bg-white flex items-center justify-center text-muted"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 12h12" /></svg>
        </button>
        <button
          aria-label="使い切った"
          onClick={() => start(() => setItemStatus(item.id, "used"))}
          className="w-11 h-11 rounded-full border border-line bg-white flex items-center justify-center text-moss"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        </button>
        {!item.openedAt && item.storage !== "freezer" && (
          <button
            aria-label="開封した"
            title="開封した"
            onClick={() => start(() => markOpened(item.id))}
            className="w-11 h-11 rounded-full border border-line bg-white flex items-center justify-center text-muted"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h16v11H4zM8 9V6a4 4 0 0 1 8 0" /></svg>
          </button>
        )}
      </div>
    </div>
  );
}
