// 期限関連の共通ロジック
export const STORAGE_LABEL: Record<string, string> = {
  fridge: "冷蔵",
  freezer: "冷凍",
  pantry: "常温",
};
export const EXPIRY_LABEL: Record<string, string> = {
  use_by: "消費期限",
  best_before: "賞味期限",
  none: "期限なし",
};
export const CATEGORIES = ["肉・魚", "野菜・果物", "乳製品・卵", "主食", "調味料", "加工食品", "飲料", "日用品", "その他"];

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** 今日を0として期限までの日数（負なら期限切れ）。期限なしは null */
export function daysUntil(date: Date | null | undefined): number | null {
  if (!date) return null;
  const t = new Date(date);
  t.setHours(0, 0, 0, 0);
  return Math.round((t.getTime() - startOfToday().getTime()) / 86400000);
}

export type Urgency = "expired" | "soon" | "week" | "ok" | "none";

export function urgency(days: number | null): Urgency {
  if (days === null) return "none";
  if (days < 0) return "expired";
  if (days <= 3) return "soon";
  if (days <= 7) return "week";
  return "ok";
}

export function daysLabel(days: number | null) {
  if (days === null) return "—";
  if (days < 0) return `${days}日`;
  if (days === 0) return "今日";
  if (days === 1) return "明日";
  return `${days}日`;
}

export function fmtDate(d: Date | null | undefined) {
  if (!d) return "";
  const x = new Date(d);
  return `${x.getMonth() + 1}/${x.getDate()}`;
}

export function toInputDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
