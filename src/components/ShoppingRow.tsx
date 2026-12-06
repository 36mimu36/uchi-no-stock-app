"use client";

import { useTransition } from "react";
import type { ShoppingItem } from "@/db/schema";
import { deleteShoppingItem, toggleShoppingItem } from "@/lib/actions";

export function ShoppingRow({ item }: { item: ShoppingItem }) {
  const [pending, start] = useTransition();
  const doneAt = item.doneAt ? new Date(item.doneAt) : null;
  return (
    <div className={`card p-3 flex items-center gap-3 ${pending ? "opacity-50" : ""}`}>
      <input
        type="checkbox"
        aria-label={item.name}
        checked={item.done}
        onChange={(e) => start(() => toggleShoppingItem(item.id, e.target.checked))}
        className="w-[22px] h-[22px] accent-moss shrink-0"
      />
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <div className={`text-[15px] font-medium truncate ${item.done ? "line-through text-muted/70" : ""}`}>{item.name}</div>
        <div className="text-[12px] text-muted truncate">
          {item.done && doneAt
            ? `${item.doneBy ?? ""}が購入 ・ ${doneAt.getMonth() + 1}/${doneAt.getDate()} ${String(doneAt.getHours()).padStart(2, "0")}:${String(doneAt.getMinutes()).padStart(2, "0")}`
            : item.note ?? { manual: "手動で追加", used_up: "使い切りで自動追加", predicted: "予測から追加", recipe: "レシピから追加" }[item.reason]}
        </div>
      </div>
      <button aria-label="削除" onClick={() => start(() => deleteShoppingItem(item.id))} className="w-11 h-11 rounded-full flex items-center justify-center text-muted">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
  );
}
