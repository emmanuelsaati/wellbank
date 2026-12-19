import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { rows, planPrice, fmtDate } from "@/lib/wb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import StatusPill from "@/components/StatusPill";
import { PageHeader, EmptyState } from "@/components/PageBits";
import PlanPaymentDialog from "@/components/money/PlanPaymentDialog";

const BLANK = { full_name: "", relationship: "child", date_of_birth: "", phone: "" };

export default function Family() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [choices, setChoices] = useState({});
  const [paying, setPaying] = useState(null);

  const email = session?.user?.email;
  const member = session?.member;

  const { data: family = [] } = useQuery({
    queryKey: ["wb-family", email],
    queryFn: async () =>
      rows(await base44.entities.FamilyMember.filter({ user_email: email }, { sort: "-created_date", limit: 50 })),
    enabled: !!email,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-plans"],
    queryFn: async () =>
      rows(await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 20 })),
    refetchOnWindowFocus: true,
  });

  const add = async () => {
    if (!form.full_name.trim()) return;
    setSaving(true);
    try {
      await base44.entities.FamilyMember.create({
        user_email: email,
        member_id: member?.id || "",
        member_email: email,
        ...form,
        status: "pending",
      });
      await qc.invalidateQueries({ queryKey: ["wb-family"] });
      setForm(BLANK);
      setAdding(false);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (person) => {
    await base44.entities.FamilyMember.delete(person.id);
    qc.invalidateQueries({ queryKey: ["wb-family"] });
  };

  const refreshAfterPayment = () => {
    qc.invalidateQueries({ queryKey: ["wb-family"] });
    qc.invalidateQueries({ queryKey: ["wb-plan-payments"] });
    qc.invalidateQueries({ queryKey: ["wb-plans"] });
    qc.invalidateQueries({ queryKey: ["wb-notifications"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Family cover"
        title="Who is covered with you?"
        body="Add your family, then choose and pay for the plan each person should be covered by."
        action={
          <Button className="h-10 bg-[#E8267F] hover:bg-[#c91563]" onClick={() => setAdding(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Add family member
          </Button>
        }
      />

      {family.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No family members yet"
          body="Add a spouse, child or parent to cover them on a Wellbank plan."
        />
      ) : (
        <div className="space-y-3">
          {family.map((person) => {
            const chosenId = choices[person.id] || person.plan_id || plans[0]?.id || "";
            const chosen = plans.find((p) => p.id === chosenId);
            return (
              <div key={person.id} className="rounded-2xl border border-slate-100 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-secondary">{person.full_name}</p>
                    <p className="mt-0.5 text-[10.5px] capitalize text-slate-500">
                      {person.relationship}
                      {person.date_of_birth ? ` · born ${fmtDate(person.date_of_birth)}` : ""}
                    </p>
                  </div>
                  <StatusPill status={person.status || "pending"} dot={false} />
                </div>

                <p className="mt-2 text-[11.5px] text-slate-600">
                  {person.status === "active" && person.plan_name
                    ? `Covered by ${person.plan_name}`
                    : "No cover yet. Choose a plan and pay to activate it."}
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <Select
                    value={chosenId}
                    onValueChange={(value) => setChoices((state) => ({ ...state, [person.id]: value }))}
                  >
                    <SelectTrigger className="h-10 flex-1 text-[12px]">
                      <SelectValue placeholder="Choose a plan" />
                    </SelectTrigger>
                    <SelectContent>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} · {planPrice(p)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    disabled={!chosen}
                    onClick={() => setPaying({ person, plan: chosen })}
                    className="h-10 shrink-0 bg-[#E8267F] text-[11.5px] hover:bg-[#c91563]"
                  >
                    {person.status === "active" ? "Change" : "Pay & activate"}
                  </Button>
                  <Button
                    variant="outline"
                    aria-label={`Remove ${person.full_name}`}
                    className="h-10 w-10 shrink-0 px-0 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    onClick={() => remove(person)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add family member</DialogTitle>
            <DialogDescription>You will choose their plan and pay next.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-slate-600">Full name</Label>
              <Input
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="h-10"
                placeholder="e.g. Mariama Sesay"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-slate-600">Relationship</Label>
              <Select
                value={form.relationship}
                onValueChange={(value) => setForm({ ...form, relationship: value })}
              >
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="spouse">Spouse</SelectItem>
                  <SelectItem value="child">Child</SelectItem>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="sibling">Sibling</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Date of birth</Label>
                <Input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="h-10"
                  placeholder="076 123 456"
                />
              </div>
            </div>
            <Button
              onClick={add}
              disabled={saving || !form.full_name.trim()}
              className="h-11 w-full bg-[#E8267F] hover:bg-[#c91563]"
            >
              {saving ? "Saving…" : "Add member"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <PlanPaymentDialog
        open={!!paying}
        onOpenChange={(value) => !value && setPaying(null)}
        plan={paying?.plan}
        familyMember={paying?.person}
        onPaid={refreshAfterPayment}
      />
    </div>
  );
}