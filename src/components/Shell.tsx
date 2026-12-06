import { BottomNav } from "./BottomNav";

export function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-5 pt-8 pb-28 flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-[26px] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="text-[13px] text-muted">{subtitle}</p>}
      </header>
      {children}
      <BottomNav />
    </div>
  );
}
