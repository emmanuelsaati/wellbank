import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Ban, Save } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { logEvent, notify, fmtDate } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import AddProviderDialog from "@/components/admin/AddProviderDialog";
import ProviderDetailsDialog from "@/components/admin/ProviderDetailsDialog";
import { Image } from "@/components/ui/image";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

export default function AdminProviders() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState(null);

  const { data: providers = [] } = useQuery({
    queryKey: ["wb-admin-providers"],
    queryFn: async () => {
      const r = await base44.entities.Provider.list({ sort: "-created_date", limit: 200 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const update = async (provider, patch, label) => {
    await base44.entities.Provider.update(provider.id, patch);
    await logEvent({
      actor: session.user,
      action: `provider.${label}`,
      entity: "Provider",
      entityId: provider.id,
      details: `${provider.name} · ${label}`,
      severity: label === "verified" ? "info" : "warning",
    });
    if (patch.status) {
      await notify({
        email: provider.user_email || provider.contact_email,
        title: patch.status === "verified" ? "Facility verified" : "Facility status changed",
        body:
          patch.status === "verified"
            ? `${provider.name} is now a verified Wellbank provider. You can authorise member care.`
            : `${provider.name} is now ${patch.status}.`,
        type: "account",
        link: "/provider",
      });
    }
    await qc.invalidateQueries({ queryKey: ["wb-admin-providers"] });
    toast({ title: "Provider updated" });
  };

  const draft = (id, key, fallback) => drafts[id]?.[key] ?? fallback ?? "";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Network"
        title="Providers"
        body="Verify facilities and set contract terms. Only verified providers can authorise care."
        action={
          <AddProviderDialog
            actor={session?.user}
            onSaved={() => qc.invalidateQueries({ queryKey: ["wb-admin-providers"] })}
          />
        }
      />

      <div className="space-y-3">
        {providers.map((p) => (
          <div key={p.id} className="wb-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {p.image_url && (
                  <Image src={p.image_url} alt={p.name} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                )}
                <div>
                <p className="font-heading text-[15px] font-bold text-secondary">{p.name}</p>
                <p className="mt-0.5 text-[11px] capitalize text-slate-500">
                  {p.type}{p.branch_name ? ` · ${p.branch_name}` : ""} · {p.city || "—"} · joined {fmtDate(p.created_date)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{p.contact_email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill status={p.status} dot={false} />
                <span className="text-[10px] text-slate-400">code {p.verification_code || "—"}</span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400">Status</p>
                <Select
                  value={p.status || "pending"}
                  onValueChange={(v) => update(p, { status: v }, v)}
                >
                  <SelectTrigger className="mt-1 h-9 w-[8.5rem] text-[11px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="verified">Verified</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400">Contract</p>
                <Select
                  value={p.contract_status || "none"}
                  onValueChange={(v) => update(p, { contract_status: v }, `contract_${v}`)}
                >
                  <SelectTrigger className="mt-1 h-9 w-[8.5rem] text-[11px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400">Rate adjustment %</p>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    type="number"
                    value={draft(p.id, "rate", p.rate_adjustment_pct || 0)}
                    onChange={(e) => setDrafts({ ...drafts, [p.id]: { ...drafts[p.id], rate: e.target.value } })}
                    className="h-9 w-20 text-[12px]"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9"
                    onClick={() =>
                      update(p, { rate_adjustment_pct: Number(draft(p.id, "rate", p.rate_adjustment_pct || 0)) || 0 }, "rate_updated")
                    }
                  >
                    <Save className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="ml-auto flex gap-2">
                <Button size="sm" variant="outline" className="h-9 text-[11px]" onClick={() => setEditing(p)}>
                  Edit details
                </Button>
                {p.status !== "verified" ? (
                  <Button
                    size="sm"
                    className="h-9 bg-emerald-600 text-[11px] hover:bg-emerald-700"
                    onClick={() => update(p, { status: "verified", contract_status: p.contract_status === "none" ? "active" : p.contract_status }, "verified")}
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Verify
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 text-[11px] text-red-600"
                    onClick={() => update(p, { status: "suspended" }, "suspended")}
                  >
                    <Ban className="mr-1 h-3.5 w-3.5" /> Suspend
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
        {providers.length === 0 && (
          <p className="text-[12px] text-slate-500">No providers registered yet.</p>
        )}
      </div>

      <ProviderDetailsDialog
        provider={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onSaved={async () => {
          await qc.invalidateQueries({ queryKey: ["wb-admin-providers"] });
          toast({ title: "Details saved" });
        }}
      />
    </div>
  );
}