import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bookmark, Check, Users, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession, SESSION_KEY } from "@/hooks/useSession";
import { money, hc, rows, fmtDateTime, PLAN_CYCLES, cycleAmount, cycleLabel } from "@/lib/wb";
import { Button } from "@/components/ui/button";
import PlanPaymentDialog from "@/components/money/PlanPaymentDialog";

const TABS = [
  { id: "all", label: "All plans" },
  { id: "corporate", label: "Corporate" },
];

export default function Plans() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const [cycles, setCycles] = useState({});
  const cycleFor = (plan) => cycles[plan.id] || "year";
  const pickCycle = (plan, id) => setCycles((c) => ({ ...c, [plan.id]: id }));
  const [payPlan, setPayPlan] = useState(null);
  const [checking, setChecking] = useState("");

  const email = session?.user?.email;
  const hpa = session?.hpa;

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-plans"],
    queryFn: async () =>
      rows(await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 20 })),
    refetchOnWindowFocus: true,
  });

  const { data: pending = [] } = useQuery({
    queryKey: ["wb-plan-payments", email],
    queryFn: async () =>
      rows(
        await base44.entities.MonimePayment.filter(
          { user_email: email, purpose: "plan_payment", status: { $in: ["pending", "processing"] } },
          { sort: "-created_date", limit: 10 }
        )
      ),
    enabled: !!email,
    refetchInterval: 15000,
  });

  const shown = plans.filter((p) => (tab === "corporate" ? p.audience === "employer" : true));
  const updated = plans.reduce(
    (latest, p) => (p.updated_date && p.updated_date > latest ? p.updated_date : latest),
    ""
  );
  const isCurrent = (plan) => plan.id === hpa?.plan_id || plan.name === hpa?.plan_name;
  const pendingFor = (plan) => pending.find((p) => p.plan_id === plan.id && !p.family_member_id);

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: SESSION_KEY });
    qc.invalidateQueries({ queryKey: ["wb-plans"] });
    qc.invalidateQueries({ queryKey: ["wb-plan-payments"] });
    qc.invalidateQueries({ queryKey: ["wb-family"] });
    qc.invalidateQueries({ queryKey: ["wb-member-tx"] });
    qc.invalidateQueries({ queryKey: ["wb-notifications"] });
  };

  const checkPayment = async (payment) => {
    setChecking(payment.id);
    try {
      await base44.functions.invoke("monime", { action: "refresh", id: payment.id });
      refreshAll();
    } finally {
      setChecking("");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <p className="text-[13px] font-bold text-secondary">Health Plans</p>
        <Link
          to="/app/family"
          className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-semibold text-[#E8267F] shadow-sm"
        >
          <Users className="h-4 w-4" /> Family
        </Link>
      </div>

      <div>
        <h1 className="font-heading text-[22px] font-extrabold leading-tight text-secondary">
          Choose a plan that <span className="text-[#E8267F]">works for you</span>
        </h1>
        <p className="mt-1 text-[11.5px] text-slate-500">
          Your plan changes once Monime confirms your payment.
        </p>
      </div>

      <p className="text-[10.5px] leading-relaxed text-slate-400">
        Tap daily, weekly, monthly or yearly on any plan to see what it costs and how many Health Credits it
        gives you.
      </p>

      {!hpa?.plan_id && (
        <p className="rounded-2xl bg-[#FDEBF5] px-4 py-3 text-[11.5px] leading-relaxed text-[#8c0459]">
          No plan is active on your account yet. Choose a plan below and pay with mobile money. Your plan and
          Health Credits are activated only after that payment is confirmed.
        </p>
      )}

      <div className="flex gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
              tab === t.id ? "bg-[#E8267F] text-white" : "bg-white text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {shown.length === 0 && (
          <p className="rounded-2xl border border-slate-100 bg-white px-4 py-8 text-center text-[11.5px] text-slate-500">
            No plans are published yet.
          </p>
        )}
        {shown.map((p) => {
          const waiting = pendingFor(p);
          return (
            <div key={p.id} className="rounded-2xl border border-slate-100 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold text-secondary">{p.name}</p>
                  <p className="mt-1 text-[17px] font-extrabold text-[#E8267F] tnum">
                    {money(cycleAmount(p, cycleFor(p)), p.currency)}
                    <span className="text-[11px] font-semibold">/{cycleLabel(cycleFor(p))}</span>
                  </p>
                  <p className="mt-0.5 text-[10.5px] font-semibold text-secondary">
                    {hc(p.credit_grant)} Health Credits a year
                    {p.release === "annual" ? " · released annually" : " · released monthly"}
                  </p>
                  {p.annual_ceiling ? (
                    <p className="mt-0.5 text-[10.5px] text-slate-500">
                      Up to {money(p.annual_ceiling, p.currency)} cover
                    </p>
                  ) : null}
                </div>
                {isCurrent(p) && (
                  <span className="shrink-0 rounded-full bg-[#FDEBF5] px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wide text-[#E8267F]">
                    Current plan
                  </span>
                )}
              </div>

              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 wb-hide-scroll">
                {PLAN_CYCLES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pickCycle(p, c.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[10.5px] font-semibold transition ${
                      cycleFor(p) === c.id ? "bg-secondary text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <ul className="mt-3 space-y-1.5">
                {(p.service_rules || []).slice(0, 4).map((rule, index) => (
                  <li key={index} className="flex items-start gap-1.5 text-[11.5px] text-slate-600">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E8267F]" />
                    <span>
                      {rule.category}
                      {rule.annual_limit ? ` · up to ${hc(rule.annual_limit)} a year` : ""}
                    </span>
                  </li>
                ))}
                {!(p.service_rules || []).length && (
                  <li className="text-[11.5px] leading-relaxed text-slate-500">
                    {p.description || "Everyday care cover"}
                  </li>
                )}
              </ul>

              <p className="mt-2 text-[10.5px] text-slate-400">
                {Number(p.benefit_split_pct ?? 60)}% care benefits · {Number(p.emergency_split_pct ?? 40)}% emergency
                reserve
              </p>

              {!isCurrent(p) && (
                <div className="mt-3">
                  {waiting ? (
                    <Button
                      variant="outline"
                      className="w-full rounded-full"
                      disabled={checking === waiting.id}
                      onClick={() => checkPayment(waiting)}
                    >
                      <RefreshCw className={`h-4 w-4 ${checking === waiting.id ? "animate-spin" : ""}`} />
                      Payment pending · check status
                    </Button>
                  ) : (
                    <Button
                      onClick={() => setPayPlan(p)}
                      className="w-full rounded-full bg-[#E8267F] hover:bg-[#c91563]"
                    >
                      Choose plan & pay
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-center text-[10.5px] text-slate-400">
        Prices updated {updated ? fmtDateTime(updated) : "—"} · {plans.length} plans
      </p>

      <PlanPaymentDialog
        open={!!payPlan}
        onOpenChange={(value) => !value && setPayPlan(null)}
        plan={payPlan}
        cycle={payPlan ? cycleFor(payPlan) : undefined}
        onPaid={refreshAll}
      />
    </div>
  );
}