import { sqliteTable, text, real, integer, index } from "drizzle-orm/sqlite-core";

// 世帯（家族で共有する単位）。招待コードで参加する
export const households = sqliteTable("households", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const members = sqliteTable("members", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

// 在庫1件 = 1レコード。同じ品名でも購入ごとに分ける（期限が異なるため）
export const items = sqliteTable(
  "items",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id").notNull().references(() => households.id),
    name: text("name").notNull(),
    category: text("category").notNull().default("その他"),
    quantity: real("quantity").notNull().default(1),
    unit: text("unit").notNull().default("個"),
    storage: text("storage").notNull().default("fridge"), // fridge | freezer | pantry
    expiryDate: integer("expiry_date", { mode: "timestamp_ms" }),
    expiryType: text("expiry_type").notNull().default("best_before"), // use_by | best_before | none
    openedAt: integer("opened_at", { mode: "timestamp_ms" }),
    purchasedAt: integer("purchased_at", { mode: "timestamp_ms" }).notNull(),
    store: text("store"),
    price: integer("price"),
    source: text("source").notNull().default("manual"), // manual | receipt | email | barcode
    status: text("status").notNull().default("in_stock"), // in_stock | used | discarded
    addedById: text("added_by_id").references(() => members.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("items_hh_status_exp").on(t.householdId, t.status, t.expiryDate)],
);

// 不足予測用の購入履歴（在庫追加時に自動記録）
export const purchaseLogs = sqliteTable(
  "purchase_logs",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id").notNull().references(() => households.id),
    name: text("name").notNull(),
    quantity: real("quantity").notNull(),
    unit: text("unit").notNull(),
    purchasedAt: integer("purchased_at", { mode: "timestamp_ms" }).notNull(),
    store: text("store"),
    price: integer("price"),
  },
  (t) => [index("pl_hh_name").on(t.householdId, t.name, t.purchasedAt)],
);

export const shoppingItems = sqliteTable(
  "shopping_items",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id").notNull().references(() => households.id),
    name: text("name").notNull(),
    note: text("note"),
    reason: text("reason").notNull().default("manual"), // manual | used_up | predicted | recipe
    done: integer("done", { mode: "boolean" }).notNull().default(false),
    doneBy: text("done_by"),
    doneAt: integer("done_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("si_hh_done").on(t.householdId, t.done)],
);

export type Item = typeof items.$inferSelect;
export type ShoppingItem = typeof shoppingItems.$inferSelect;
