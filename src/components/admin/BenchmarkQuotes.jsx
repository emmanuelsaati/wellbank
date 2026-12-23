import React from "react";
import { money } from "@/lib/wb";
import { cn } from "@/lib/utils";

const tone = (deviation) => {
  if (deviation > 25) return "text-red-600";
  if (deviation > 10) return "text-amber-600";
  if (deviation < -25) return "text-red-600";
  if (deviation < -10) return "text-amber-600";
  return "text-emerald-600";
};

export default function BenchmarkQuotes({ quotes = [], outliers = [] }) {
  const outlierNames = new Set(outliers.map((o) => o.provider_name));

  return (
    <div className="mt-3 space-y-1.5 rounded-lg bg-slate-50 p-3">
      {quotes.map((q, i) => (
        <div key={`${q.provider_name}-${i}`} className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-secondary">{q.provider_name}</p>
            <p className="text-[9px] uppercase tracking-[0.06em] text-slate-400">
              {q.source === "catalog" ? "Store price" : "Agreed rate"}
              {outlierNames.has(q.provider_name) && " · excluded as outlier"}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[11px] font-semibold text-secondary tnum">{money(q.price)}</p>
            <p className={cn("text-[9px] font-semibold tnum", tone(q.deviation_pct))}>
              {q.deviation_pct > 0 ? "+" : ""}
              {q.deviation_pct}% vs median
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}