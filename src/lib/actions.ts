"use server";

import { and, desc, eq, sql } from "drizzle-orm";
import { nanoid, customAlphabet } from "nanoid";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getSession, setSessionCookie, clearSessionCookie } from "@/lib/session";

const inviteGen = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);
const now = () => new Date();

async function requireSession() {
  const s = await getSession();
  if (!s) redirect("/join");
  return s;
}

// ---------- 世帯 / メンバー ----------

export async function createHousehold(formData: FormData) {
  const householdName = String(formData.get("householdName") ?? "").trim() || "うちのストック";
  const memberName = String(formData.get("memberName") ?? "").trim() || "わたし";
  const householdId = nanoid();
  const memberId = nanoid();
  await db.insert(schema.households).values({
    id: householdId,
    name: householdName,
    inviteCode: inviteGen(),
    createdAt: now(),
  });
  await db.insert(schema.members).values({ id: memberId, householdId, name: memberName, createdAt: now() });
  await setSessionCookie(memberId);
  redirect("/");
}

export async function joinHousehold(formData: FormData) {
  const code = String(formData.get("inviteCode") ?? "").trim().toUpperCase();
  const memberName = String(formData.get("memberName") ?? "").trim() || "家族";
  const hh = await db.query.households.findFirst({ where: eq(schema.households.inviteCode, code) });
  if (!hh) redirect("/join?error=code");
  const memberId = nanoid();
  await db.insert(schema.members).values({ id: memberId, householdId: hh.id, name: memberName, createdAt: now() });
  await setSessionCookie(memberId);
  redirect("/");
}

export async function logout() {
  await clearSessionCookie();
  redirect("/join");
}

// ---------- 在庫 ----------

function parseDate(v: FormDataEntryValue | null): Date | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const d = new Date(s + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}

export async function addItem(formData: FormData) {
  const s = await requireSession();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const expiryType = String(formData.get("expiryType") ?? "best_before");
  const expiryDate = expiryType === "none" ? null : parseDate(formData.get("expiryDate"));
  const purchasedAt = parseDate(formData.get("purchasedAt")) ?? now();
  const quantity = Number(formData.get("quantity") ?? 1) || 1;
  const unit = String(formData.get("unit") ?? "個").trim() || "個";
  const store = String(formData.get("store") ?? "").trim() || null;
  const priceRaw = String(formData.get("price") ?? "").trim();
  const price = priceRaw ? Number(priceRaw) || null : null;

  await db.insert(schema.items).values({
    id: nanoid(),
    householdId: s.householdId,
    name,
    category: String(formData.get("category") ?? "その他"),
    quantity,
    unit,
    storage: String(formData.get("storage") ?? "fridge"),
    expiryDate,
    expiryType,
    purchasedAt,
    store,
    price,
    source: "manual",
    addedById: s.memberId,
    createdAt: now(),
    updatedAt: now(),
  });
  await db.insert(schema.purchaseLogs).values({
    id: nanoid(),
    householdId: s.householdId,
    name,
    quantity,
    unit,
    purchasedAt,
    store,
    price,
  });
  // 買い物リストに同名があれば購入済みにする
  await db
    .update(schema.shoppingItems)
    .set({ done: true, doneBy: s.memberName, doneAt: now() })
    .where(and(eq(schema.shoppingItems.householdId, s.householdId), eq(schema.shoppingItems.name, name), eq(schema.shoppingItems.done, false)));

  revalidatePath("/");
  revalidatePath("/shopping");
  const again = formData.get("again") === "1";
  redirect(again ? "/add?saved=1" : "/");
}

export type ReceiptItemInput = {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  storage: string;
  expiryType: string;
  expiryDate: string | null; // YYYY-MM-DD or null when none
  price: number | null;
  store: string | null;
  purchasedAt: string | null;
};

export async function addItemsFromReceipt(items: ReceiptItemInput[]): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const s = await requireSession();
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "登録する品目がありません。" };
  }

  const toInsert: ReceiptItemInput[] = [];
  for (const raw of items) {
    const name = String(raw.name ?? "").trim();
    if (!name) continue;
    const expiryType = String(raw.expiryType ?? "best_before");
    if (expiryType !== "none" && !String(raw.expiryDate ?? "").trim()) {
      return { ok: false, error: `「${name}」の期限を入力するか、期限なしにしてください。` };
    }
    toInsert.push({
      name,
      quantity: Number(raw.quantity) > 0 ? Number(raw.quantity) : 1,
      unit: String(raw.unit ?? "個").trim() || "個",
      category: String(raw.category ?? "その他").trim() || "その他",
      storage: String(raw.storage ?? "fridge") || "fridge",
      expiryType,
      expiryDate: expiryType === "none" ? null : String(raw.expiryDate),
      price: raw.price == null || Number.isNaN(Number(raw.price)) ? null : Math.round(Number(raw.price)),
      store: String(raw.store ?? "").trim() || null,
      purchasedAt: raw.purchasedAt,
    });
  }
  if (toInsert.length === 0) return { ok: false, error: "登録する品目がありません。" };

  for (const row of toInsert) {
    const expiryDate = row.expiryType === "none" ? null : parseDate(row.expiryDate);
    const purchasedAt = parseDate(row.purchasedAt) ?? now();
    await db.insert(schema.items).values({
      id: nanoid(),
      householdId: s.householdId,
      name: row.name,
      category: row.category,
      quantity: row.quantity,
      unit: row.unit,
      storage: row.storage,
      expiryDate,
      expiryType: row.expiryType,
      purchasedAt,
      store: row.store,
      price: row.price,
      source: "receipt",
      addedById: s.memberId,
      createdAt: now(),
      updatedAt: now(),
    });
    await db.insert(schema.purchaseLogs).values({
      id: nanoid(),
      householdId: s.householdId,
      name: row.name,
      quantity: row.quantity,
      unit: row.unit,
      purchasedAt,
      store: row.store,
      price: row.price,
    });
    await db
      .update(schema.shoppingItems)
      .set({ done: true, doneBy: s.memberName, doneAt: now() })
      .where(and(eq(schema.shoppingItems.householdId, s.householdId), eq(schema.shoppingItems.name, row.name), eq(schema.shoppingItems.done, false)));
  }

  revalidatePath("/");
  revalidatePath("/shopping");
  revalidatePath("/add");
  return { ok: true, count: toInsert.length };
}

export async function setItemStatus(itemId: string, status: "used" | "discarded" | "in_stock") {
  const s = await requireSession();
  const item = await db.query.items.findFirst({ where: and(eq(schema.items.id, itemId), eq(schema.items.householdId, s.householdId)) });
  if (!item) return;
  await db.update(schema.items).set({ status, updatedAt: now() }).where(eq(schema.items.id, itemId));

  // 使い切り → 他に同名在庫が無ければ買い物リストへ自動追加
  if (status === "used" || status === "discarded") {
    const remaining = await db
      .select({ c: sql<number>`count(*)` })
      .from(schema.items)
      .where(and(eq(schema.items.householdId, s.householdId), eq(schema.items.name, item.name), eq(schema.items.status, "in_stock")));
    if ((remaining[0]?.c ?? 0) === 0) {
      const exists = await db.query.shoppingItems.findFirst({
        where: and(eq(schema.shoppingItems.householdId, s.householdId), eq(schema.shoppingItems.name, item.name), eq(schema.shoppingItems.done, false)),
      });
      if (!exists) {
        await db.insert(schema.shoppingItems).values({
          id: nanoid(),
          householdId: s.householdId,
          name: item.name,
          reason: "used_up",
          note: "使い切りで自動追加",
          createdAt: now(),
        });
      }
    }
  }
  revalidatePath("/");
  revalidatePath("/shopping");
}

export async function adjustQuantity(itemId: string, delta: number) {
  const s = await requireSession();
  const item = await db.query.items.findFirst({ where: and(eq(schema.items.id, itemId), eq(schema.items.householdId, s.householdId)) });
  if (!item) return;
  const q = Math.max(0, item.quantity + delta);
  if (q === 0) return setItemStatus(itemId, "used");
  await db.update(schema.items).set({ quantity: q, updatedAt: now() }).where(eq(schema.items.id, itemId));
  revalidatePath("/");
}

export async function markOpened(itemId: string) {
  const s = await requireSession();
  await db
    .update(schema.items)
    .set({ openedAt: now(), updatedAt: now() })
    .where(and(eq(schema.items.id, itemId), eq(schema.items.householdId, s.householdId)));
  revalidatePath("/");
}

// ---------- 買い物リスト ----------

export async function addShoppingItem(formData: FormData) {
  const s = await requireSession();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const reason = String(formData.get("reason") ?? "manual");
  const note = String(formData.get("note") ?? "").trim() || null;
  const exists = await db.query.shoppingItems.findFirst({
    where: and(eq(schema.shoppingItems.householdId, s.householdId), eq(schema.shoppingItems.name, name), eq(schema.shoppingItems.done, false)),
  });
  if (!exists) {
    await db.insert(schema.shoppingItems).values({ id: nanoid(), householdId: s.householdId, name, reason, note, createdAt: now() });
  }
  revalidatePath("/shopping");
}

export async function toggleShoppingItem(id: string, done: boolean) {
  const s = await requireSession();
  await db
    .update(schema.shoppingItems)
    .set({ done, doneBy: done ? s.memberName : null, doneAt: done ? now() : null })
    .where(and(eq(schema.shoppingItems.id, id), eq(schema.shoppingItems.householdId, s.householdId)));
  revalidatePath("/shopping");
}

export async function deleteShoppingItem(id: string) {
  const s = await requireSession();
  await db.delete(schema.shoppingItems).where(and(eq(schema.shoppingItems.id, id), eq(schema.shoppingItems.householdId, s.householdId)));
  revalidatePath("/shopping");
}

export async function clearDoneShopping() {
  const s = await requireSession();
  await db.delete(schema.shoppingItems).where(and(eq(schema.shoppingItems.householdId, s.householdId), eq(schema.shoppingItems.done, true)));
  revalidatePath("/shopping");
}

// ---------- クエリ（ページから呼ぶ） ----------

export async function listStock(householdId: string) {
  return db
    .select()
    .from(schema.items)
    .where(and(eq(schema.items.householdId, householdId), eq(schema.items.status, "in_stock")))
    .orderBy(sql`${schema.items.expiryDate} is null`, schema.items.expiryDate, desc(schema.items.createdAt));
}

export async function frequentNames(householdId: string, limit = 8) {
  const rows = await db
    .select({ name: schema.purchaseLogs.name, c: sql<number>`count(*)` })
    .from(schema.purchaseLogs)
    .where(eq(schema.purchaseLogs.householdId, householdId))
    .groupBy(schema.purchaseLogs.name)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);
  return rows.map((r) => r.name);
}
