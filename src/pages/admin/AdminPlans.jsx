import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Save, SlidersHorizontal, FlaskConical } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { calculatePricing } from "@/lib/pricing";
import { hc, money, logEvent } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";

const blank = () => ({
  name: "",
  code: "",
  description: "",
  audience: "individual",
  currency: "NLe",
  monthly_price: 0,
  annual_price: 0,
  credit_grant: 0,
  release: "monthly",
  credit_value_nle: 1,
  waiting_period_days: 0,
  status: "draft",
  version: 1,
  service_rules: [{ category: "General consultation", credits: 60, copay: 0, annual_limit: 600 }],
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
      monthly_price: Number(editing.monthly_price) || 0,
      annual_price: Number(editing.annual_price) || 0,
      credit_grant: Number(editing.credit_grant) || 0,
      credit_value_nle: Number(editing.credit_value_nle) || 1,
      waiting_period_days: Number(editing.waiting_period_days) || 0,
      service_rules: (editing.service_rules || []).map((r) => ({
        category: r.category,
        credits: Number(r.credits) || 0,
        copay: Number(r.copay) || 0,
        annual_limit: Number(r.annual_limit) || 0,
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
      details: `${payload.name} · ${money(payload.monthly_price)}/month · ${payload.credit_grant} HC per year`,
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
        title="Plans, prices and credit grants"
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
                ["Credits/yr", `${hc(p.credit_grant)} HC`],
                ["1 HC ≈", `NLe ${p.credit_value_nle || 1}`],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">{k}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-secondary tnum">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(p.service_rules || []).slice(0, 4).map((r) => (
                <span key={r.category} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                  {r.category} · {r.credits} HC
                </span>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="outline" className="h-9 text-[11px]" onClick={() => setEditing(p)}>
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

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit plan" : "New plan"}</DialogTitle>
            <DialogDescription>Saving creates a new version; existing transactions keep their snapshot.</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <F label="Plan name"><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="h-10" /></F>
                <F label="Code"><Input value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} className="h-10" /></F>
                <F label="Audience">
                  <Select value={editing.audience} onValueChange={(v) => setEditing({ ...editing, audience: v })}>
                    <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employer">Employer</SelectItem>
                      <SelectItem value="individual">Individual</SelectItem>
                      <SelectItem value="student">Student</SelectItem>
                    </SelectContent>
                  </Select>
                </F>
                <F label="Status">
                  <Select value={editing.status} onValueChange={(v) => setEditing({ ...editing, status: v })}>
                    <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </F>
                <F label="Monthly price (NLe)"><Input type="number" value={editing.monthly_price} onChange={(e) => setEditing({ ...editing, monthly_price: e.target.value })} className="h-10" /></F>
                <F label="Annual price (NLe)"><Input type="number" value={editing.annual_price} onChange={(e) => setEditing({ ...editing, annual_price: e.target.value })} className="h-10" /></F>
                <F label="Health Credits per year"><Input type="number" value={editing.credit_grant} onChange={(e) => setEditing({ ...editing, credit_grant: e.target.value })} className="h-10" /></F>
                <F label="Release">
                  <Select value={editing.release} onValueChange={(v) => setEditing({ ...editing, release: v })}>
                    <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="annual">Annual</SelectItem>
                    </SelectContent>
                  </Select>
                </F>
                <F label="Value per credit (NLe)"><Input type="number" value={editing.credit_value_nle} onChange={(e) => setEditing({ ...editing, credit_value_nle: e.target.value })} className="h-10" /></F>
                <F label="Waiting period (days)"><Input type="number" value={editing.waiting_period_days} onChange={(e) => setEditing({ ...editing, waiting_period_days: e.target.value })} className="h-10" /></F>
              </div>
              <F label="Description"><Textarea rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></F>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-bold text-secondary">Service rules</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-[11px]"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        service_rules: [...(editing.service_rules || []), { category: "", credits: 50, copay: 0, annual_limit: 500 }],
                      })
                    }
                  >
                    <Plus className="mr-1 h-3 w-3" /> Add rule
                  </Button>
                </div>
                <div className="mt-2 space-y-2">
                  {(editing.service_rules || []).map((r, i) => (
                    <div key={i} className="grid grid-cols-[1.6fr_1fr_1fr_1fr_auto] items-center gap-2">
                      <Input
                        value={r.category}
                        placeholder="Category"
                        onChange={(e) => {
                          const next = [...editing.service_rules];
                          next[i] = { ...r, category: e.target.value };
                          setEditing({ ...editing, service_rules: next });
                        }}
                        className="h-9 text-[12px]"
                      />
                      <Input type="number" value={r.credits} onChange={(e) => {
                        const next = [...editing.service_rules];
                        next[i] = { ...r, credits: e.target.value };
                        setEditing({ ...editing, service_rules: next });
                      }} className="h-9 text-[12px]" placeholder="HC" />
                      <Input type="number" value={r.copay} onChange={(e) => {
                        const next = [...editing.service_rules];
                        next[i] = { ...r, copay: e.target.value };
                        setEditing({ ...editing, service_rules: next });
                      }} className="h-9 text-[12px]" placeholder="Co-pay" />
                      <Input type="number" value={r.annual_limit} onChange={(e) => {
                        const next = [...editing.service_rules];
                        next[i] = { ...r, annual_limit: e.target.value };
                        setEditing({ ...editing, service_rules: next });
                      }} className="h-9 text-[12px]" placeholder="Limit" />
                      <button
                        type="button"
                        aria-label="Remove rule"
                        onClick={() => setEditing({ ...editing, service_rules: editing.service_rules.filter((_, idx) => idx !== i) })}
                        className="flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <Button onClick={save} disabled={saving} className="h-11 w-full bg-[#F337A8] hover:bg-[#d92a93]">
                <Save className="mr-1.5 h-4 w-4" /> Save plan
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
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