#!/usr/bin/env node
/**
 * Insert a household + member into the isolated verify DB and print memberId.
 * Usage: DATABASE_URL=file:... node scripts/seed-verify-member.mjs
 */
import { createClient } from "@libsql/client";
import { customAlphabet, nanoid } from "nanoid";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const inviteGen = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);
const client = createClient({ url });
const now = Date.now();
const householdId = nanoid();
const memberId = nanoid();
const inviteCode = inviteGen();
const householdName = process.env.VERIFY_HOUSEHOLD_NAME || "検証世帯";
const memberName = process.env.VERIFY_MEMBER_NAME || "検証者";

await client.execute({
  sql: "INSERT INTO households (id, name, invite_code, created_at) VALUES (?, ?, ?, ?)",
  args: [householdId, householdName, inviteCode, now],
});
await client.execute({
  sql: "INSERT INTO members (id, household_id, name, created_at) VALUES (?, ?, ?, ?)",
  args: [memberId, householdId, memberName, now],
});

process.stdout.write(`${memberId}\n`);
