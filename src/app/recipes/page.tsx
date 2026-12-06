import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { RecipePanel } from "@/components/RecipePanel";
import { getSession } from "@/lib/session";
import { listStock } from "@/lib/actions";
import { daysUntil, urgency } from "@/lib/stock";

export default async function RecipesPage() {
  const s = await getSession();
  if (!s) redirect("/join");
  const stock = await listStock(s.householdId);
  const urgent = stock
    .filter((i) => ["expired", "soon", "week"].includes(urgency(daysUntil(i.expiryDate))))
    .map((i) => i.name)
    .filter((n, i, a) => a.indexOf(n) === i)
    .slice(0, 8);

  return (
    <Shell title="今日のレシピ提案" subtitle="期限が近い食材を優先して、家にあるもので作れる順">
      <RecipePanel urgentNames={urgent} />
    </Shell>
  );
}
