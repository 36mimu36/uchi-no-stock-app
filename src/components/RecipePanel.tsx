"use client";

import { useState, useTransition } from "react";
import { suggestRecipes, type Recipe } from "@/lib/recipes";
import { addShoppingItem } from "@/lib/actions";

export function RecipePanel({ urgentNames }: { urgentNames: string[] }) {
  const [mood, setMood] = useState("");
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [pending, start] = useTransition();

  const run = () =>
    start(async () => {
      setError(null);
      const r = await suggestRecipes(mood);
      if (r.ok) setRecipes(r.recipes);
      else setError(r.error);
    });

  return (
    <div className="flex flex-col gap-4">
      {urgentNames.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {urgentNames.map((n) => (
            <span key={n} className="h-8 px-3 rounded-full bg-amber-soft text-amber-deep text-[12px] font-medium inline-flex items-center">
              {n}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="mood" className="text-[12px] font-medium text-muted">気分で聞く（任意）</label>
        <div className="flex gap-2">
          <input id="mood" className="field" value={mood} onChange={(e) => setMood(e.target.value)} placeholder="例：さっぱりしたもの、15分以内" />
          <button onClick={run} disabled={pending} className="w-[76px] h-12 rounded-xl bg-moss text-white text-[14px] font-bold shrink-0 disabled:opacity-60">
            {pending ? "考え中" : "提案"}
          </button>
        </div>
      </div>

      {error && <p className="text-[13px] text-brick font-medium">{error}</p>}

      {recipes?.map((r, idx) => (
        <div key={idx} className="card p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${r.missing.length === 0 ? "bg-moss text-white" : "bg-amber-soft text-amber-deep"}`}>
              {r.missing.length === 0 ? "家にある材料だけ" : `あと${r.missing.length}品買えば`}
            </span>
            <span className="text-[11px] text-muted">約{r.minutes}分</span>
          </div>
          <button className="text-left text-[17px] font-bold" onClick={() => setOpen(open === idx ? null : idx)}>
            {r.title}
          </button>
          <div className="text-[12px] text-muted leading-relaxed">
            使う: {r.uses.join("・")}
            {r.missing.length > 0 && (
              <>
                {" ・ "}
                <span className="text-amber font-medium">足りない: {r.missing.join("・")}</span>
              </>
            )}
          </div>
          <div className="text-[12px] text-moss font-medium">{r.why}</div>
          {open === idx && (
            <div className="flex flex-col gap-3 pt-2 border-t border-line-soft">
              <ul className="text-[13px] list-disc pl-5 flex flex-col gap-0.5">
                {r.ingredients.map((i, k) => (
                  <li key={k}>{i}</li>
                ))}
              </ul>
              <ol className="text-[13px] list-decimal pl-5 flex flex-col gap-1">
                {r.steps.map((st, k) => (
                  <li key={k}>{st}</li>
                ))}
              </ol>
              {r.missing.length > 0 && (
                <div className="flex gap-1.5 flex-wrap">
                  {r.missing.map((m) => (
                    <form key={m} action={addShoppingItem}>
                      <input type="hidden" name="name" value={m} />
                      <input type="hidden" name="reason" value="recipe" />
                      <input type="hidden" name="note" value={`「${r.title}」用`} />
                      <button className="chip h-8" type="submit">＋ {m} を買い物リストへ</button>
                    </form>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}

      {!recipes && !error && (
        <p className="text-[13px] text-muted">「提案」を押すと、期限が近い食材を優先した献立を3つ出します。</p>
      )}
    </div>
  );
}
