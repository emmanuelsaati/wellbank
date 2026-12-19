import React from "react";
import { Plus, Trash2, Save } from "lucide-react";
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

function Field({ label, hint, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-semibold text-slate-600">{label}</Label>
      {children}
      {hint && <p className="text-[10.5px] leading-relaxed text-slate-400">{hint}</p>}
    </div>
  );
}

export default function PlanDialog({ editing, setEditing, onSave, saving }) {
  if (!editing) return null;

  const set = (patch) => setEditing({ ...editing, ...patch });
  const rules = editing.service_rules || [];
  const patchRule = (index, patch) =>
    set({ service_rules: rules.map((r, i) => (i === index ? { ...r, ...patch } : r)) });
  const addRule = () =>
    set({
      service_rules: [
        ...rules,
        { category: "", credits: 50, copay: 0, annual_limit: 500, unlock_quarter: 1 },
      ],
    });
  const removeRule = (index) =>
    set({ service_rules: rules.filter((_, i) => i !== index) });

  const fee = Number(editing.transaction_fee_pct) || 0;

  return (
    <Dialog open onOpenChange={(open) => !open && setEditing(null)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing.id ? "Edit plan" : "New plan"}</DialogTitle>
          <DialogDescription>
            Saving creates a new version; existing transactions keep their snapshot.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plan name">
              <Input value={editing.name} onChange={(e) => set({ name: e.target.value })} className="h-10" />
            </Field>
            <Field label="Code">
              <Input value={editing.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} className="h-10" />
            </Field>
            <Field label="Audience">
              <Select value={editing.audience} onValueChange={(v) => set({ audience: v })}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="employer">Employer</SelectItem>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={editing.status} onValueChange={(v) => set({ status: v })}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div>
            <p className="text-[12px] font-bold text-secondary">Contribution options</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              One membership, paid daily, weekly, monthly or yearly. Leave a frequency at 0 to switch it off.
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Per day">
                <Input type="number" value={editing.daily_price} onChange={(e) => set({ daily_price: e.target.value })} className="h-10" />
              </Field>
              <Field label="Per week">
                <Input type="number" value={editing.weekly_price} onChange={(e) => set({ weekly_price: e.target.value })} className="h-10" />
              </Field>
              <Field label="Per month">
                <Input type="number" value={editing.monthly_price} onChange={(e) => set({ monthly_price: e.target.value })} className="h-10" />
              </Field>
              <Field label="Per year">
                <Input type="number" value={editing.annual_price} onChange={(e) => set({ annual_price: e.target.value })} className="h-10" />
              </Field>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Transaction fee (%)"
              hint={fee ? `A NLe 1,000 payment charges NLe ${(1000 * fee) / 100} in fees.` : "No fee charged on payments."}
            >
              <Input type="number" value={editing.transaction_fee_pct} onChange={(e) => set({ transaction_fee_pct: e.target.value })} className="h-10" />
            </Field>
            <Field label="Annual benefit ceiling (NLe)" hint="The most the plan pays out in a membership year.">
              <Input type="number" value={editing.annual_ceiling} onChange={(e) => set({ annual_ceiling: e.target.value })} className="h-10" />
            </Field>
            <Field label="Health Credits per year">
              <Input type="number" value={editing.credit_grant} onChange={(e) => set({ credit_grant: e.target.value })} className="h-10" />
            </Field>
            <Field label="Value per credit (NLe)">
              <Input type="number" value={editing.credit_value_nle} onChange={(e) => set({ credit_value_nle: e.target.value })} className="h-10" />
            </Field>
            <Field label="Release">
              <Select value={editing.release} onValueChange={(v) => set({ release: v })}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Waiting period (days)">
              <Input type="number" value={editing.waiting_period_days} onChange={(e) => set({ waiting_period_days: e.target.value })} className="h-10" />
            </Field>
          </div>

          <div>
            <p className="text-[12px] font-bold text-secondary">Benefit and emergency split</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              How each payment is allocated. The two always add up to 100%.
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <Field label="Care benefits (%)">
                <Input
                  type="number"
                  value={editing.benefit_split_pct}
                  onChange={(e) => {
                    const next = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                    set({ benefit_split_pct: next, emergency_split_pct: 100 - next });
                  }}
                  className="h-10"
                />
              </Field>
              <Field label="Emergency reserve (%)">
                <Input
                  type="number"
                  value={editing.emergency_split_pct}
                  onChange={(e) => {
                    const next = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                    set({ emergency_split_pct: next, benefit_split_pct: 100 - next });
                  }}
                  className="h-10"
                />
              </Field>
            </div>
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span className="bg-[#E8267F]" style={{ width: `${Number(editing.benefit_split_pct) || 0}%` }} />
              <span className="bg-slate-300" style={{ width: `${Number(editing.emergency_split_pct) || 0}%` }} />
            </div>
          </div>

          <Field label="Description">
            <Textarea rows={2} value={editing.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>

          <div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-bold text-secondary">Benefits by category</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Sub-limits sit inside the annual ceiling and are not additive beyond it.
                </p>
              </div>
              <Button size="sm" variant="outline" className="h-8 shrink-0 text-[11px]" onClick={addRule}>
                <Plus className="mr-1 h-3 w-3" /> Add
              </Button>
            </div>

            <div className="mt-2 space-y-2">
              {rules.map((r, i) => (
                <div key={i} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="flex items-center gap-2">
                    <Input
                      value={r.category}
                      placeholder="Category, e.g. Urgent dental"
                      onChange={(e) => patchRule(i, { category: e.target.value })}
                      className="h-9 flex-1 text-[12px]"
                    />
                    <button
                      type="button"
                      aria-label="Remove benefit"
                      onClick={() => removeRule(i)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Input type="number" value={r.credits} onChange={(e) => patchRule(i, { credits: e.target.value })} className="h-9 text-[12px]" placeholder="HC" aria-label="Credits" />
                    <Input type="number" value={r.copay} onChange={(e) => patchRule(i, { copay: e.target.value })} className="h-9 text-[12px]" placeholder="Co-pay" aria-label="Co-pay" />
                    <Input type="number" value={r.annual_limit} onChange={(e) => patchRule(i, { annual_limit: e.target.value })} className="h-9 text-[12px]" placeholder="Limit" aria-label="Annual limit" />
                    <Select
                      value={String(r.unlock_quarter || 1)}
                      onValueChange={(v) => patchRule(i, { unlock_quarter: Number(v) })}
                    >
                      <SelectTrigger className="h-9 text-[12px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">From quarter 1</SelectItem>
                        <SelectItem value="2">From quarter 2</SelectItem>
                        <SelectItem value="3">From quarter 3</SelectItem>
                        <SelectItem value="4">From quarter 4</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}
              {rules.length === 0 && (
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  No benefits yet. Add a category to say what the plan covers.
                </p>
              )}
            </div>
          </div>

          <Button onClick={onSave} disabled={saving} className="h-11 w-full bg-[#F337A8] hover:bg-[#d92a93]">
            <Save className="mr-1.5 h-4 w-4" /> Save plan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}