import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Wallet, Info, Plus } from "lucide-react";
import MobileMoneyDialog from "@/components/money/MobileMoneyDialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, fmtDateTime, humanStatus } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import MetricCard from "@/components/MetricCard";

const EVENT_TONE = {
  grant: { label: "Granted", cls: "text-emerald-600", sign: "+" },
  release: { label: "Released", cls: "text-emerald-600", sign: "+" },
  reverse: { label: "Reversed", cls: "text-emerald-600", sign: "+" },
  reserve: { label: "Reserved", cls: "text-amber-600", sign: "−" },
  consume: { label: "Used", cls: "text-slate-700", sign: "−" },
  expire: { label: "Expired", cls: "text-red-600", sign: "−" },
};

export default function Credits() {
  const { data: session } = useSession();
  const hpa = session?.hpa;
  const summary = session?.summary || { available: 0, reserved: 0, used: 0, granted: 0 };
  const email = session?.user?.email;
  const queryClient = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);

  // Reconcile any mobile money payment that completed while the app was closed.
  useEffect(() => {
    if (!email) return;
    base44.functions
      .invoke("monime", { action: "refreshPending" })
      .then(() => queryClient.invalidateQueries())
      .catch(() => {});
  }, [email]);

  const { data: ledger = [], isLoading } = useQuery({
    queryKey: ["wb-ledger", email],
    queryFn: async () => {
      const r = await base44.entities.CreditLedger.filter({ member_email: email }, { sort: "-created_date", limit: 60 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!email,
  });

  const { data: plan } = useQuery({
    queryKey: ["wb-plan", hpa?.plan_id],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter({ id: hpa.plan_id }, { limit: 1 });
      return Array.isArray(r) ? r[0] : r?.items?.[0];
    },
    enabled: !!hpa?.plan_id,
  });

  const rules = plan?.service_rules || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Health Credits"
        title="Your credit wallet"
        body="Health Credits are benefit units on your plan, not money. Every movement is recorded in your ledger."
        action={
          <Button onClick={() => setPayOpen(true)} className="bg-[#F337A8] hover:bg-[#d92a93]">
            <Plus className="h-4 w-4" /> Add funds
          </Button>
        }
      />

      <MobileMoneyDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        purpose="member_topup"
        feePct={plan?.transaction_fee_pct ?? 10}
        onPaid={() => queryClient.invalidateQueries()}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Available" value={`${hc(summary.available)} HC`} tone="navy" hint="Ready to use" />
        <MetricCard label="Reserved" value={`${hc(summary.reserved)} HC`} hint="Held for authorised care" />
        <MetricCard label="Used" value={`${hc(summary.used)} HC`} hint="Consumed this year" />
        <MetricCard label="Granted" value={`${hc(summary.granted)} HC`} hint="Released to you so far" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="wb-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
            <p className="text-[13px] font-bold text-secondary">Credit ledger</p>
            <span className="text-[11px] text-slate-400">{ledger.length} entries</span>
          </div>
          {isLoading ? (
            <div className="px-4 py-10 text-center text-xs text-slate-400">Loading ledger…</div>
          ) : ledger.length === 0 ? (
            <EmptyState icon={Wallet} title="No credit movements yet" body="Credits appear here as soon as your account is funded." className="m-4 border-0 bg-transparent" />
          ) : (
            <div className="divide-y divide-slate-50">
              {ledger.map((e) => {
                const tone = EVENT_TONE[e.event] || { label: humanStatus(e.event), cls: "text-slate-700", sign: "" };
                return (
                  <div key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-secondary">{tone.label}{e.service_label ? ` · ${e.service_label}` : ""}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {fmtDateTime(e.created_date)} · {e.note || e.reference || e.source || "—"}
                      </p>
                    </div>
                    <p className={`shrink-0 text-[13px] font-semibold tnum ${tone.cls}`}>
                      {tone.sign}{hc(e.credits)} HC
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="wb-card p-4">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-slate-400" />
              <p className="text-[13px] font-bold text-secondary">How credits work</p>
            </div>
            <ol className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-slate-600">
              <li><span className="font-semibold text-secondary">1.</span> Your plan grants Health Credits — released {plan?.release === "annual" ? "once a year" : "monthly"}.</li>
              <li><span className="font-semibold text-secondary">2.</span> When care is authorised, credits are <span className="font-semibold">reserved</span>.</li>
              <li><span className="font-semibold text-secondary">3.</span> Once the provider completes the service, credits are <span className="font-semibold">used</span>.</li>
              <li><span className="font-semibold text-secondary">4.</span> A cancelled request releases the reservation automatically.</li>
            </ol>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
              {plan ? `${plan.name} · 1 HC ≈ NLe ${plan.credit_value_nle || 1} of healthcare value.` : "Plan details load with your account."}
            </p>
          </div>

          <div className="wb-card p-4">
            <p className="text-[13px] font-bold text-secondary">Benefit rules</p>
            {rules.length === 0 ? (
              <p className="mt-2 text-[12px] text-slate-500">No service rules are attached to your plan yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {rules.map((r) => (
                  <div key={r.category} className="rounded-lg border border-slate-100 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold text-secondary">{r.category}</p>
                      <p className="text-[12px] font-semibold text-[#b10076] tnum">{r.credits} HC</p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {r.copay ? `Co-payment NLe ${r.copay}` : "No co-payment"} · limit {r.annual_limit || "—"} HC/yr
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}