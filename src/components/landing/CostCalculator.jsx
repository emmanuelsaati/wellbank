import React, { useState } from "react";
import { Slider } from "@/components/ui/slider";
import useLandingPlans from "@/hooks/useLandingPlans";
import { IMG } from "@/lib/landingImages";

const fmt = (n) => `NLe ${Math.round(n).toLocaleString("en-US")}`;

export default function CostCalculator() {
  const { data: plans = [] } = useLandingPlans();
  const [visit, setVisit] = useState([150]);

  const plan = plans.find((p) => (p.service_rules || []).length) || plans[0];
  const rule = (plan?.service_rules || [])[0];
  const value = plan?.credit_value_nle || 1;
  const benefit = rule ? Math.round((rule.credits || 0) * value) : 0;
  const covered = Math.min(visit[0], benefit);

  return (
    <section className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-20">
      <h2 className="font-heading text-4xl font-extrabold tracking-[-0.03em] text-secondary sm:text-5xl">
        Know how much your care costs.
      </h2>
      <div className="mt-10 grid gap-4 lg:grid-cols-[1.2fr_0.8fr_1fr]">
        <img src={IMG.costWoman} alt="" className="h-72 w-full rounded-[28px] object-cover lg:h-full lg:min-h-[420px]" />
        <img src={IMG.costMan} alt="" className="hidden h-full min-h-[420px] w-full rounded-[28px] object-cover lg:block" />
        <div className="rounded-[28px] bg-secondary p-7 text-white">
          <p className="text-sm text-white/70">Say your benefit pays you</p>
          <p className="mt-1 font-heading text-3xl font-extrabold leading-tight">
            {benefit ? fmt(benefit) : "a set amount"} for a {rule?.category?.toLowerCase() || "doctor visit"}.
          </p>
          <div className="mt-6 rounded-xl bg-white p-5 text-secondary">
            <div className="flex items-center justify-between">
              <span className="text-sm">Visit costs</span>
              <span className="font-heading text-xl font-extrabold tnum">{fmt(visit[0])}</span>
            </div>
            <Slider value={visit} onValueChange={setVisit} min={50} max={500} step={10} className="mt-5" />
            <div className="mt-2 flex justify-between text-xs text-slate-500">
              <span>NLe 50</span>
              <span>NLe 500</span>
            </div>
            <div className="mt-5 space-y-2 border-t border-dashed border-slate-300 pt-4 text-sm">
              <div className="flex justify-between">
                <span>Your benefit</span>
                <span className="font-bold text-emerald-700 tnum">-{fmt(covered)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>You pay</span>
                <span className="tnum">{fmt(visit[0] - covered)}</span>
              </div>
            </div>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-white/50">
            Based on the current {plan?.name || "plan"} rules set by Wellbank. Your own plan may differ.
          </p>
        </div>
      </div>
    </section>
  );
}