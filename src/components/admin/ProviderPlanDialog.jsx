import React from "react";
import { Save } from "lucide-react";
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-semibold text-slate-600">{label}</Label>
      {children}
    </div>
  );
}

export default function ProviderPlanDialog({ editing, setEditing, providers, plans, onSave, saving }) {
  if (!editing) return null;

  const set = (patch) => setEditing({ ...editing, ...patch });
  const categories = [...new Set((plans || []).flatMap((p) => (p.service_rules || []).map((r) => r.category)).filter(Boolean))];

  const pickProvider = (id) => {
    const provider = (providers || []).find((p) => p.id === id);
    set({ provider_id: id, provider_name: provider?.name || "", provider_email: provider?.user_email || "" });
  };

  const pickPlan = (id) => {
    const plan = (plans || []).find((p) => p.id === id);
    set({ plan_id: id, plan_name: plan?.name || "" });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && setEditing(null)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing.id ? "Edit provider rate" : "New provider rate"}</DialogTitle>
          <DialogDescription>
            The agreed tariff a facility is paid for one service on a plan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field label="Provider">
            <Select value={editing.provider_id || ""} onValueChange={pickProvider}>
              <SelectTrigger className="h-10"><SelectValue placeholder="Choose a facility" /></SelectTrigger>
              <SelectContent>
                {(providers || []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Plan">
            <Select value={editing.plan_id || ""} onValueChange={pickPlan}>
              <SelectTrigger className="h-10"><SelectValue placeholder="Choose a plan" /></SelectTrigger>
              <SelectContent>
                {(plans || []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Service category">
              <Input
                list="wb-service-categories"
                value={editing.category || ""}
                onChange={(e) => set({ category: e.target.value })}
                className="h-10"
                placeholder="Urgent dental"
              />
              <datalist id="wb-service-categories">
                {categories.map((c) => (<option key={c} value={c} />))}
              </datalist>
            </Field>
            <Field label="Service label">
              <Input value={editing.service_label || ""} onChange={(e) => set({ service_label: e.target.value })} className="h-10" placeholder="Tooth extraction" />
            </Field>
            <Field label="Agreed tariff (NLe)">
              <Input type="number" value={editing.tariff} onChange={(e) => set({ tariff: e.target.value })} className="h-10" />
            </Field>
            <Field label="Credits charged">
              <Input type="number" value={editing.credits} onChange={(e) => set({ credits: e.target.value })} className="h-10" />
            </Field>
            <Field label="Member co-pay (NLe)">
              <Input type="number" value={editing.copay} onChange={(e) => set({ copay: e.target.value })} className="h-10" />
            </Field>
            <Field label="Status">
              <Select value={editing.status || "draft"} onValueChange={(v) => set({ status: v })}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field label="Notes">
            <Textarea rows={2} value={editing.notes || ""} onChange={(e) => set({ notes: e.target.value })} />
          </Field>

          <Button onClick={onSave} disabled={saving} className="h-11 w-full bg-[#F337A8] hover:bg-[#d92a93]">
            <Save className="mr-1.5 h-4 w-4" /> Save rate
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}