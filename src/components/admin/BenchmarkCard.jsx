import React, { useState } from "react";
import { ChevronDown, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import RateBand from "@/components/admin/RateBand";
import BenchmarkQuotes from "@/components/admin/BenchmarkQuotes";
import { money } from "@/lib/wb";
import { cn } from "@/lib/utils";

const CONSISTENCY = {
  thin: { label: "Needs more quotes", className: "bg-blue-50 text-blue-700" },
  tight: { label: "Consistent", className: "bg-emerald-50 text-emerald-700" },
  fair: { label: "Mixed", className: "bg-amber-50 text-amber-700" },
  wide: { label: "Wide spread", className: "bg-red-50 text-red-600" },
};

export default function BenchmarkCard({ benchmark, onApply, applying }) {
  const [open, setOpen] = useState(false);
  const badge = CONSISTENCY[benchmark.consistency] || CONSISTENCY.fair;
  const title =
    benchmark.scope === "category"
      ? `All ${benchmark.category || "services"}`
      : benchmark.service_label || benchmark.category || "Unnamed service";

  return (
    <div className="wb-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-heading text-[14px] font-bold text-secondary">{title}</p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {benchmark.scope === "category" ? "Whole category" : benchmark.category || "General"} ·{" "}
            {benchmark.quotes_count} quotes from {benchmark.providers_count} providers
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2 py-1 text-[10px] font-bold", badge.className)}>
          {badge.label}
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">Pooled median</p>
          <p className="font-heading text-xl font-extrabold text-secondary tnum">{money(benchmark.median_price)}</p>
          <p className="text-[10px] text-slate-500 tnum">
            {benchmark.credits || 0} HC · co-pay {money(benchmark.copay || 0)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">Range</p>
          <p className="text-[11px] font-semibold text-secondary tnum">
            {money(benchmark.min_price)} – {money(benchmark.max_price)}
          </p>
          <p className="text-[10px] text-slate-500 tnum">spread {benchmark.spread_pct || 0}%</p>
        </div>
      </div>

      {benchmark.plan_category && (
        <p className="mt-1.5 text-[10px] text-slate-500">
          Drives plan line <b className="text-secondary">{benchmark.plan_category}</b>
        </p>
      )}

      <RateBand
        className="mt-3"
        min={benchmark.min_price}
        q1={benchmark.q1_price}
        median={benchmark.median_price}
        q3={benchmark.q3_price}
        max={benchmark.max_price}
      />

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDEBF5] px-2 py-1 text-[10px] font-bold text-[#b10076]">
          <Sparkles className="h-3 w-3" /> {benchmark.confidence || 0}% confidence
        </span>
        {benchmark.outliers_count > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
            <TriangleAlert className="h-3 w-3" /> {benchmark.outliers_count} outlier
            {benchmark.outliers_count > 1 ? "s" : ""} excluded
          </span>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" className="h-9 text-[11px]" onClick={() => setOpen((v) => !v)}>
          <ChevronDown className={cn("mr-1 h-3 w-3 transition", open && "rotate-180")} />
          {open ? "Hide quotes" : "See quotes"}
        </Button>
        <Button
          size="sm"
          className="h-9 flex-1 text-[11px] bg-[#F337A8] hover:bg-[#d92a93]"
          disabled={applying}
          onClick={() => onApply(benchmark)}
        >
          Use for all providers
        </Button>
      </div>

      {open && <BenchmarkQuotes quotes={benchmark.quotes} outliers={benchmark.outliers} />}
    </div>
  );
}