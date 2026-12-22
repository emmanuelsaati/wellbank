import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import useLandingPlans from "@/hooks/useLandingPlans";

export default function PlanCards() {
  const { data: plans = [], isLoading } = useLandingPlans();

  if (isLoading) {
    return (
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-[28px] bg-[#F1EEE8]" />
        ))}
      </div>
    );
  }
  if (!plans.length) {
    return (
      <div className="mt-10 rounded-[28px] bg-[#F1EEE8] p-10 text-center text-sm text-secondary/70">
        Plans are being configured by Wellbank operations.
      </div>
    );
  }

  return (
    <div className="mt-10 grid gap-5 md:grid-cols-3">
      {plans.slice(0, 3).map((p, i) => {
        const dark = i === 1;
        return (
          <div key={p.id} className={`flex flex-col rounded-[28px] p-7 ${dark ? "bg-secondary text-white" : "bg-[#F1EEE8] text-secondary"}`}>
            <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${dark ? "text-[#ff8ccd]" : "text-[#b10076]"}`}>
              {p.audience === "employer" ? "For organisations" : p.audience === "student" ? "For students" : "For individuals"}
            </p>
            <h3 className="mt-2 font-heading text-2xl font-extrabold">{p.name}</h3>
            <p className="mt-4 font-heading text-4xl font-extrabold tracking-[-0.03em] tnum">
              {p.currency || "NLe"} {Math.round(p.monthly_price || 0).toLocaleString("en-US")}
              <span className={`ml-1 text-sm font-medium ${dark ? "text-white/55" : "text-secondary/55"}`}>/month</span>
            </p>
            <p className={`mt-2 text-sm ${dark ? "text-white/65" : "text-secondary/65"}`}>
              {p.credit_grant} Health Credits per year, released {p.release === "annual" ? "annually" : "monthly"}.
            </p>
            <ul className="mt-5 flex-1 space-y-2">
              {(p.service_rules || []).slice(0, 4).map((r) => (
                <li key={r.category} className="flex justify-between gap-2 text-sm">
                  <span className={dark ? "text-white/75" : "text-secondary/75"}>{r.category}</span>
                  <span className="font-bold tnum">{r.credits} HC</span>
                </li>
              ))}
            </ul>
            <Link to="/register" className="mt-6 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F337A8] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#ff5bbd]">
              Choose {p.name} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        );
      })}
    </div>
  );
}