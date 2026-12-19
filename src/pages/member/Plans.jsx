import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bookmark, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession, SESSION_KEY } from "@/hooks/useSession";
import { money, hc, rows, planPrice, fmtDateTime, notify, logEvent } from "@/lib/wb";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const TABS = [
  { id: "all", label: "All plans" },
  { id: "corporate", label: "Corporate" },
];

export default function Plans() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);

  const member = session?.member;
  const hpa = session?.hpa;

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-plans"],
    queryFn: async () =>
      rows(await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 20 })),
    refetchOnWindowFocus: true,
  });

  const shown = plans.filter((p) => (tab === "corporate" ? p.audience === "employer" : true));
  const updated = plans.reduce(
    (latest, p) => (p.updated_date && p.updated_date > latest ? p.updated_date : latest),
    ""
  );
  const isCurrent = (plan) => plan.id === hpa?.plan_id || plan.name === hpa?.plan_name;

  const confirm = async () => {
    if (!choice || !member?.id) return;
    setBusy(true);
    try {
      await base44.entities.Member.update(member.id, { plan_id: choice.id, plan_name: choice.name });
      if (hpa?.id) {
        await base44.entities.HealthPaymentAccount.update(hpa.id, {
          plan_id: choice.id,
          plan_name: choice.name,
          plan_version: choice.version || 1,
          credit_value_nle: choice.credit_value_nle || hpa.credit_value_nle,
          annual_grant: choice.annual_ceiling || hpa.annual_grant,
        });
      }
      await notify({
        email: session?.user?.email,
        title: "Plan change requested",
        body: `You chose ${choice.name}. Wellbank operations will confirm your new benefit level.`,
        type: "account",
      });
      await logEvent({
        actor: session?.user,
        action: "plan_change_requested",
        entity: "Member",
        entityId: member.id,
        details: `Requested ${choice.name}`,
      });
      await qc.invalidateQueries({ queryKey: SESSION_KEY });
      await qc.invalidateQueries({ queryKey: ["wb-plans"] });
      setChoice(null);
    } finally {
      setBusy(false);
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
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm">
          <Bookmark className="h-4 w-4" />
        </span>
      </div>

      <div>
        <h1 className="font-heading text-[22px] font-extrabold leading-tight text-secondary">
          Choose a plan that <span className="text-[#E8267F]">works for you</span>
        </h1>
        <p className="mt-1 text-[11.5px] text-slate-500">
          All plans are priced yearly for better value and peace of mind.
        </p>
      </div>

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
        {shown.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-100 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] font-extrabold text-secondary">{p.name}</p>
                <p className="mt-1 text-[17px] font-extrabold text-[#E8267F] tnum">{planPrice(p)}</p>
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

            {!isCurrent(p) && (
              <Button
                onClick={() => setChoice(p)}
                className="mt-3 w-full rounded-full bg-[#E8267F] hover:bg-[#c91563]"
              >
                Choose Plan
              </Button>
            )}
          </div>
        ))}
      </div>

      <p className="text-center text-[10.5px] text-slate-400">
        Prices updated {updated ? fmtDateTime(updated) : "—"} · {plans.length} plans
      </p>

      <Dialog open={!!choice} onOpenChange={(value) => !value && setChoice(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Switch to {choice?.name}?</DialogTitle>
            <DialogDescription>
              {choice ? planPrice(choice) : ""}. Wellbank operations will confirm your new benefit level before it
              applies.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setChoice(null)}>
              Cancel
            </Button>
            <Button
              onClick={confirm}
              disabled={busy}
              className="flex-1 bg-[#E8267F] hover:bg-[#c91563]"
            >
              {busy ? "Saving…" : "Confirm"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}