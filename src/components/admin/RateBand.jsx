import React from "react";
import { cn } from "@/lib/utils";

// A one-glance picture of the spread: the band between the quartiles, with the
// pooled median marked, sitting inside the full min-to-max range.
export default function RateBand({ min, q1, median, q3, max, className }) {
  const span = Math.max(1, Number(max) - Number(min));
  const pct = (value) => Math.min(100, Math.max(0, ((Number(value) - Number(min)) / span) * 100));

  return (
    <div className={cn("relative h-2 w-full rounded-full bg-slate-100", className)}>
      <div
        className="absolute inset-y-0 rounded-full bg-[#FBD9EC]"
        style={{ left: `${pct(q1)}%`, width: `${Math.max(2, pct(q3) - pct(q1))}%` }}
      />
      <div
        className="absolute -top-1 h-4 w-[3px] rounded-full bg-[#E8267F]"
        style={{ left: `calc(${pct(median)}% - 1.5px)` }}
      />
    </div>
  );
}