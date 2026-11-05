import React from "react";
import { cn } from "@/lib/utils";

export default function MetricCard({ label, value, hint, tone = "light", className, icon: Icon, meta }) {
  const navy = tone === "navy";
  return (
    <div
      className={cn(
        "rounded-xl border p-4 sm:p-5",
        navy
          ? "wb-navy border-white/10"
          : "border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[11px] font-semibold uppercase tracking-[0.1em]",
            navy ? "text-white/50" : "text-slate-500"
          )}
        >
          {label}
        </p>
        {Icon && (
          <Icon className={cn("h-4 w-4 shrink-0", navy ? "text-[#ffafd3]" : "text-slate-300")} />
        )}
      </div>
      <p
        className={cn(
          "mt-2 font-heading text-2xl font-extrabold tracking-[-0.03em] tnum sm:text-[28px]",
          navy ? "text-white" : "text-secondary"
        )}
      >
        {value}
      </p>
      {hint && (
        <p className={cn("mt-1 text-[11px] leading-relaxed", navy ? "text-white/45" : "text-slate-500")}>
          {hint}
        </p>
      )}
      {meta}
    </div>
  );
}