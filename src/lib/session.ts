import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

const COOKIE = "uchi_member";

export type Session = {
  memberId: string;
  memberName: string;
  householdId: string;
  householdName: string;
  inviteCode: string;
};

// Cookie に memberId を保存する最小構成の「ログイン」。
// 家族専用アプリなので、招待コードを知っている人＝家族、とみなす。
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const memberId = jar.get(COOKIE)?.value;
  if (!memberId) return null;
  const rows = await db
    .select({
      memberId: schema.members.id,
      memberName: schema.members.name,
      householdId: schema.households.id,
      householdName: schema.households.name,
      inviteCode: schema.households.inviteCode,
    })
    .from(schema.members)
    .innerJoin(schema.households, eq(schema.members.householdId, schema.households.id))
    .where(eq(schema.members.id, memberId))
    .limit(1);
  return rows[0] ?? null;
}

export async function setSessionCookie(memberId: string) {
  const jar = await cookies();
  jar.set(COOKIE, memberId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(COOKIE);
}
