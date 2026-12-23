import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { money, logEvent } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import ProviderPlanDialog from "@/components/admin/ProviderPlanDialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

const list = (r) => (Array.isArray(r) ? r : r?.items || []);

const blank = () => ({
  provider_id: "",
  provider_name: "",
  provider_email: "",
  plan_id: "",
  plan_name: "",
  category: "",
  service_label: "",
  tariff: 0,
  credits: 0,
  copay: 0,
  status: "draft",
  notes: "",
});

export default function AdminProviderPlans() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: rates = [] } = useQuery({
    queryKey: ["wb-provider-plans"],
    queryFn: async () => list(await base44.entities.ProviderPlan.list({ sort: "-created_date", limit: 200 })),
  });

  const { data: providers = [] } = useQuery({
    queryKey: ["wb-providers"],
    queryFn: async () => list(await base44.entities.Provider.list({ sort: "name", limit: 200 })),
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-admin-plans"],
    queryFn: async () => list(await base44.entities.Plan.list({ sort: "-created_date", limit: 100 })),
  });

  const save = async () => {
    if (!editing.provider_name || !editing.category) {
      toast({ title: "Choose a provider and a service category" });
      return;
    }
    setSaving(true);
    const payload = {
      ...editing,
      tariff: Number(editing.tariff) || 0,
      credits: Number(editing.credits) || 0,
      copay: Number(editing.copay) || 0,
    };
    if (editing.id) {
      await base44.entities.ProviderPlan.update(editing.id, payload);
    } else {
      await base44.entities.ProviderPlan.create(payload);
    }
    await logEvent({
      actor: session.user,
      action: editing.id ? "provider_plan.updated" : "provider_plan.created",
      entity: "ProviderPlan",
      entityId: editing.id || "",
      details: `${payload.provider_name} · ${payload.category} · ${money(payload.tariff)}`,
      severity: "info",
    });
    await qc.invalidateQueries({ queryKey: ["wb-provider-plans"] });
    setEditing(null);
    setSaving(false);
    toast({ title: "Provider rate saved" });
  };

  const remove = async (rate) => {
    await base44.entities.ProviderPlan.delete(rate.id);
    await logEvent({
      actor: session.user,
      action: "provider_plan.deleted",
      entity: "ProviderPlan",
      entityId: rate.id,
      details: `${rate.provider_name} · ${rate.category}`,
      severity: "warning",
    });
    await qc.invalidateQueries({ queryKey: ["wb-provider-plans"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Provider network"
        title="Provider rates"
        body="The agreed tariff each facility is paid for a service, per plan."
        action={
          <Button className="h-10 bg-[#F337A8] hover:bg-[#d92a93]" onClick={() => setEditing(blank())}>
            <Plus className="mr-1.5 h-4 w-4" /> New rate
          </Button>
        }
      />

      {rates.length === 0 ? (
        <EmptyState
          title="No provider rates yet"
          body="Add a rate so a facility knows what the plan pays for each service."
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {rates.map((rate) => (
            <div key={rate.id} className="wb-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-heading text-[14px] font-bold text-secondary">{rate.provider_name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {rate.category}{rate.service_label ? ` · ${rate.service_label}` : ""}
                  </p>
                </div>
                <StatusPill status={rate.status} dot={false} />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
                {[
                  ["Tariff", money(rate.tariff)],
                  ["Credits", `${rate.credits || 0} HC`],
                  ["Co-pay", money(rate.copay)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">{k}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-secondary tnum">{v}</p>
                  </div>
                ))}
              </div>

              {rate.pricing_source === "median" && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FDEBF5] px-2 py-1 text-[10px] font-bold text-[#b10076]">
                  <Sparkles className="h-3 w-3" /> Pooled median
                </p>
              )}

              {rate.plan_name && (
                <p className="mt-2 text-[11px] text-slate-500">Plan: {rate.plan_name}</p>
              )}

              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" className="h-9 text-[11px]" onClick={() => setEditing(rate)}>
                  <Pencil className="mr-1 h-3 w-3" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 text-[11px] text-red-600 hover:bg-red-50"
                  onClick={() => remove(rate)}
                >
                  <Trash2 className="mr-1 h-3 w-3" /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ProviderPlanDialog
        editing={editing}
        setEditing={setEditing}
        providers={providers}
        plans={plans}
        onSave={save}
        saving={saving}
      />
    </div>
  );
}