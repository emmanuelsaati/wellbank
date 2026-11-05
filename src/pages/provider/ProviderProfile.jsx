import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { logEvent } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import QrCode from "@/components/QrCode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/use-toast";

const CATEGORIES = [
  "General consultation",
  "Outpatient care",
  "Laboratory tests",
  "Medicines",
  "Maternity care",
  "Emergency care",
  "Dental care",
  "Optical care",
];

export default function ProviderProfile() {
  const { data: session } = useSession();
  const provider = session?.provider;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: provider?.name || "",
    branch_name: provider?.branch_name || "",
    phone: provider?.phone || "",
    address: provider?.address || "",
    about: provider?.about || "",
    services: provider?.services || [],
    opening_hours: provider?.opening_hours || "",
  });

  const save = async () => {
    await base44.entities.Provider.update(provider.id, form);
    await logEvent({
      actor: session.user,
      action: "provider.profile_updated",
      entity: "Provider",
      entityId: provider.id,
      details: "Provider updated facility details",
    });
    await qc.invalidateQueries();
    toast({ title: "Facility updated" });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Facility"
        title={provider?.name || "Your facility"}
        body="Keep your details current so members can find you."
        action={<StatusPill status={provider?.status || "pending"} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="wb-card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Facility name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11" /></Field>
            <Field label="Branch"><Input value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="h-11" /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-11" /></Field>
            <Field label="Opening hours"><Input value={form.opening_hours} onChange={(e) => setForm({ ...form, opening_hours: e.target.value })} placeholder="Mon–Sat, 8am–6pm" className="h-11" /></Field>
            <div className="sm:col-span-2">
              <Field label="Address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-11" /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="About"><Textarea rows={3} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} /></Field>
            </div>
          </div>

          <div>
            <p className="text-[12px] font-semibold text-slate-600">Services offered</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((c) => (
                <label key={c} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-[12px] text-slate-700">
                  <Checkbox
                    checked={form.services.includes(c)}
                    onCheckedChange={(v) =>
                      setForm({ ...form, services: v ? [...form.services, c] : form.services.filter((s) => s !== c) })
                    }
                  />
                  {c}
                </label>
              ))}
            </div>
          </div>

          <Button onClick={save} className="h-11 bg-[#F337A8] font-semibold hover:bg-[#d92a93]">
            <Check className="mr-1.5 h-4 w-4" /> Save facility
          </Button>
        </div>

        <div className="space-y-4">
          <div className="wb-card p-5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Facility QR</p>
            <div className="mt-3 flex justify-center">
              <QrCode value={`WBP|${provider?.verification_code || ""}`} size={168} />
            </div>
            <p className="mt-3 font-mono text-lg font-bold tracking-[0.2em] text-secondary">
              {provider?.verification_code || "—"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Members can confirm they are at a verified facility.
            </p>
          </div>

          <div className="wb-card p-4">
            <p className="text-[12px] font-bold text-secondary">Contract</p>
            <p className="mt-2 text-[12px] text-slate-500">
              Status {provider?.contract_status || "none"} · negotiated adjustment {provider?.rate_adjustment_pct || 0}%.
              Contact Wellbank operations to change contract terms.
            </p>
          </div>

          <Button
            variant="outline"
            className="h-11 w-full text-slate-600"
            onClick={async () => {
              await base44.auth.logout();
              navigate("/login");
            }}
          >
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold text-slate-600">{label}</Label>
      {children}
    </div>
  );
}