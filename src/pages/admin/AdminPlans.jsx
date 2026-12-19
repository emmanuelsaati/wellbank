import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, SlidersHorizontal, FlaskConical } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { calculatePricing } from "@/lib/pricing";
import { hc, money, logEvent } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import PlanDialog from "@/components/admin/PlanDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const blank = () => ({
  name: "",
  code: "",
  description: "",
  audience: "individual",
  currency: "NLe",
  daily_price: 0,
  weekly_price: 0,
  monthly_price: 0,
  annual_price: 0,
  transaction_fee_pct: 10,
  benefit_split_pct: 60,
  emergency_split_pct: 40,
  annual_ceiling: 0,
  credit_grant: 0,
  release: "monthly",
  credit_value_nle: 1,
  waiting_period_days: 0,
  status: "draft",
  version: 1,
  service_rules: [{ category: "General consultation", credits: 60, copay: 0, annual_limit: 600, unlock_quarter: 1 }],
});

export default function AdminPlans() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-admin-plans"],
    queryFn: async () => {
      const r = await base44.entities.Plan.list({ sort: "-created_date", limit: 100 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const save = async () => {
    if (!editing.name || !editing.code) {
      toast({ title: "Name and code are required" });
      return;
    }
    setSaving(true);
    const payload = {
      ...editing,
      daily_price: Number(editing.daily_price) || 0,
      weekly_price: Number(editing.weekly_price) || 0,
      monthly_price: Number(editing.monthly_price) || 0,
      annual_price: Number(editing.annual_price) || 0,
      transaction_fee_pct: Number(editing.transaction_fee_pct) || 0,
      benefit_split_pct: Number(editing.benefit_split_pct ?? 60),
      emergency_split_pct: Number(editing.emergency_split_pct ?? 40),
      annual_ceiling: Number(editing.annual_ceiling) || 0,
      credit_grant: Number(editing.credit_grant) || 0,
      credit_value_nle: Number(editing.credit_value_nle) || 1,
      waiting_period_days: Number(editing.waiting_period_days) || 0,
      service_rules: (editing.service_rules || []).map((r) => ({
        category: r.category,
        credits: Number(r.credits) || 0,
        copay: Number(r.copay) || 0,
        annual_limit: Number(r.annual_limit) || 0,
        unlock_quarter: Number(r.unlock_quarter) || 1,
      })),
    };
    if (editing.id) {
      await base44.entities.Plan.update(editing.id, { ...payload, version: (editing.version || 1) + 1 });
    } else {
      await base44.entities.Plan.create(payload);
    }
    await logEvent({
      actor: session.user,
      action: editing.id ? "plan.updated" : "plan.created",
      entity: "Plan",
      entityId: editing.id || "",
      details: `${payload.name} · ${money(payload.monthly_price)}/month · ${payload.transaction_fee_pct}% fee · ceiling ${money(payload.annual_ceiling)}`,
      severity: "warning",
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-plans"] });
    setEditing(null);
    setSaving(false);
    toast({ title: "Plan saved", description: "A new rule version was recorded." });
  };

  const setStatus = async (plan, status) => {
    await base44.entities.Plan.update(plan.id, { status });
    await logEvent({
      actor: session.user,
      action: `plan.${status}`,
      entity: "Plan",
      entityId: plan.id,
      details: `${plan.name} marked ${status}`,
      severity: "warning",
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-plans"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pricing studio"
        title="Plans, prices and benefits"
        body="Everything here is configuration — no deployment needed. Each save records a new rule version."
        action={
          <Button className="h-10 bg-[#F337A8] hover:bg-[#d92a93]" onClick={() => setEditing(blank())}>
            <Plus className="mr-1.5 h-4 w-4" /> New plan
          </Button>
        }
      />

      <div className="grid gap-3 lg:grid-cols-2">
        {plans.map((p) => (
          <div key={p.id} className="wb-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-heading text-[15px] font-bold text-secondary">{p.name}</p>
                <p className="mt-0.5 text-[11px] capitalize text-slate-500">
                  {p.audience} · v{p.version || 1} · {p.release}
                </p>
              </div>
              <StatusPill status={p.status} dot={false} />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
              {[
                ["Monthly", money(p.monthly_price, p.currency)],
                ["Fee", `${Number(p.transaction_fee_pct) || 0}%`],
                ["Ceiling/yr", money(p.annual_ceiling, p.currency)],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">{k}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-secondary tnum">{v}</p>
                </div>
              ))}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
              {[
                ["Day", p.daily_price],
                ["Week", p.weekly_price],
                ["Month", p.monthly_price],
                ["Year", p.annual_price],
              ]
                .filter(([, v]) => Number(v) > 0)
                .map(([label, v]) => (
                  <span key={label} className="rounded-full bg-slate-100 px-2 py-0.5 tnum">
                    {label} {money(v, p.currency)}
                  </span>
                ))}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 tnum">{hc(p.credit_grant)} HC/yr</span>
              <span className="rounded-full bg-[#FDEBF5] px-2 py-0.5 tnum text-[#B1006E]">
                {Number(p.benefit_split_pct ?? 60)}/{Number(p.emergency_split_pct ?? 40)} split
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {(p.service_rules || []).slice(0, 4).map((r) => (
                <span key={r.category} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                  {r.category} · {r.credits} HC
                </span>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-9 text-[11px]"
                onClick={() => setEditing({ benefit_split_pct: 60, emergency_split_pct: 40, ...p })}
              >
                <SlidersHorizontal className="mr-1 h-3 w-3" /> Edit
              </Button>
              {p.status !== "active" ? (
                <Button size="sm" className="h-9 bg-emerald-600 text-[11px] hover:bg-emerald-700" onClick={() => setStatus(p, "active")}>
                  Publish
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="h-9 text-[11px]" onClick={() => setStatus(p, "archived")}>
                  Archive
                </Button>
              )}
            </div>
          </div>
        ))}
        {plans.length === 0 && (
          <p className="text-[12px] text-slate-500">No plans configured yet. Create one to open enrolment.</p>
        )}
      </div>

      <Simulator plans={plans} />

      <PlanDialog editing={editing} setEditing={setEditing} onSave={save} saving={saving} />
    </div>
  );
}

function Simulator({ plans }) {
  const [planId, setPlanId] = useState("");
  const [category, setCategory] = useState("");
  const [available, setAvailable] = useState(500);
  const [used, setUsed] = useState(0);

  const plan = plans.find((p) => p.id === planId);
  const result = useMemo(
    () =>
      plan && category
        ? calculatePricing({
            plan,
            provider: { rate_adjustment_pct: 0 },
            category,
            availableCredits: Number(available) || 0,
            usedInCategory: Number(used) || 0,
            memberStatus: "active",
          })
        : null,
    [plan, category, available, used]
  );

  return (
    <div className="wb-card p-5">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 text-slate-400" />
        <p className="text-[13px] font-bold text-secondary">Pricing simulator</p>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">Test a calculation before publishing a rule change.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <F label="Plan">
          <Select value={planId} onValueChange={setPlanId}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {plans.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
            </SelectContent>
          </Select>
        </F>
        <F label="Service">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {(plan?.service_rules || []).map((r) => (<SelectItem key={r.category} value={r.category}>{r.category}</SelectItem>))}
            </SelectContent>
          </Select>
        </F>
        <F label="Available HC"><Input type="number" value={available} onChange={(e) => setAvailable(e.target.value)} className="h-10" /></F>
        <F label="Used in category"><Input type="number" value={used} onChange={(e) => setUsed(e.target.value)} className="h-10" /></F>
      </div>
      {result && (
        <div className={`mt-4 rounded-lg px-4 py-3 text-[12px] ${result.covered ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span className="font-semibold">{result.covered ? "Covered" : "Not covered"}</span>
            <span>Credits: {hc(result.credits)} HC</span>
            <span>Co-pay: {money(result.copay)}</span>
            <span>Limit left: {hc(result.remainingLimit)} HC</span>
            <span>Rule v{plan?.version || 1}</span>
          </div>
          {!result.covered && <p className="mt-1">{result.reason}</p>}
        </div>
      )}
    </div>
  );
}

function F({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-semibold text-slate-600">{label}</Label>
      {children}
    </div>
  );
}