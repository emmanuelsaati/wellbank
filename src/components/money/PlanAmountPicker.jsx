import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const CYCLES = [
  ["daily_price", "day"],
  ["weekly_price", "week"],
  ["monthly_price", "month"],
  ["annual_price", "year"],
];

export default function PlanAmountPicker({ onPick }) {
  const { data: plans = [] } = useQuery({
    queryKey: ["wb-topup-plans"],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 20 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const options = plans
    .filter((p) => p.audience !== "employer")
    .flatMap((p) =>
      CYCLES.filter(([key]) => Number(p[key]) > 0).map(([key, label]) => ({
        id: `${p.id}-${key}`,
        label: `${p.name} · ${label}`,
        amount: Number(p[key]),
      }))
    );
  if (!options.length) return null;

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Pay for a plan</p>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1 wb-hide-scroll">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onPick(String(o.amount))}
            className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-[#F337A8] hover:text-[#b10076]"
          >
            {o.label} · NLe {o.amount.toLocaleString("en-US")}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[10.5px] text-slate-400">Pick a plan price or type any amount below.</p>
    </div>
  );
}