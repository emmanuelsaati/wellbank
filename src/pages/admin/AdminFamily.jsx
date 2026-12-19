import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, Pencil, Trash2, Save } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { rows, fmtDate, planPrice } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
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

export default function AdminFamily() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data } = useQuery({
    queryKey: ["wb-admin-family"],
    queryFn: async () => {
      const [family, members, plans] = await Promise.all([
        base44.entities.FamilyMember.list({ sort: "-created_date", limit: 300 }).then(rows),
        base44.entities.Member.list({ sort: "-created_date", limit: 300 }).then(rows),
        base44.entities.Plan.list({ sort: "-created_date", limit: 100 }).then(rows),
      ]);
      return { family, members, plans };
    },
  });

  const family = data?.family || [];
  const members = data?.members || [];
  const plans = data?.plans || [];

  const groups = useMemo(() => {
    const map = new Map();
    family.forEach((person) => {
      const key = person.user_email || person.member_email || "unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(person);
    });
    return Array.from(map.entries())
      .map(([email, people]) => ({
        email,
        member: members.find((m) => m.user_email === email) || null,
        people,
      }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }, [family, members]);

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const plan = plans.find((p) => p.id === editing.plan_id);
      await base44.entities.FamilyMember.update(editing.id, {
        full_name: editing.full_name,
        relationship: editing.relationship,
        date_of_birth: editing.date_of_birth || "",
        phone: editing.phone || "",
        plan_id: editing.plan_id || "",
        plan_name: plan?.name || "",
        status: editing.status || "pending",
      });
      await qc.invalidateQueries({ queryKey: ["wb-admin-family"] });
      await qc.invalidateQueries({ queryKey: ["wb-family"] });
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (person) => {
    await base44.entities.FamilyMember.delete(person.id);
    await qc.invalidateQueries({ queryKey: ["wb-admin-family"] });
    await qc.invalidateQueries({ queryKey: ["wb-family"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Family cover"
        title="Who is covered with each member"
        body="Every family member attached to a primary member, with the plan they are on. Edit a person or their plan at any time."
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No family members yet"
          body="When a member adds family cover, the people and their plans appear here."
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.email} className="wb-card overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-secondary">
                    {group.member?.full_name || group.email}
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                    {group.email}
                    {group.member?.member_code ? ` · ${group.member.member_code}` : ""}
                    {group.member?.plan_name ? ` · own plan: ${group.member.plan_name}` : ""}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#FDEBF5] px-2.5 py-1 text-[10px] font-bold text-[#B1006E]">
                  {group.people.length} covered
                </span>
              </div>

              <div className="divide-y divide-slate-50">
                {group.people.map((person) => (
                  <div key={person.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="text-[12.5px] font-semibold text-secondary">{person.full_name}</p>
                        <span className="text-[10px] capitalize text-slate-500">{person.relationship}</span>
                        <StatusPill status={person.status || "pending"} dot={false} />
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-slate-500">
                        {person.plan_name || "No plan selected"}
                        {person.phone ? ` · ${person.phone}` : ""}
                        {person.date_of_birth ? ` · born ${fmtDate(person.date_of_birth)}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2 text-[11px]"
                        onClick={() => setEditing({ ...person })}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Remove ${person.full_name}`}
                        className="h-8 px-2 text-red-600 hover:bg-red-50"
                        onClick={() => remove(person)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(value) => !value && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit family member</DialogTitle>
            <DialogDescription>Changes apply to the member's cover straight away.</DialogDescription>
          </DialogHeader>

          {editing && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Full name</Label>
                <Input
                  value={editing.full_name || ""}
                  onChange={(e) => setEditing({ ...editing, full_name: e.target.value })}
                  className="h-10"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-slate-600">Relationship</Label>
                  <Select
                    value={editing.relationship || "child"}
                    onValueChange={(value) => setEditing({ ...editing, relationship: value })}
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
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-slate-600">Status</Label>
                  <Select
                    value={editing.status || "pending"}
                    onValueChange={(value) => setEditing({ ...editing, status: value })}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending payment</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Plan</Label>
                <Select
                  value={editing.plan_id || ""}
                  onValueChange={(value) => setEditing({ ...editing, plan_id: value })}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="No plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.name} · {planPrice(plan)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-slate-600">Date of birth</Label>
                  <Input
                    type="date"
                    value={editing.date_of_birth || ""}
                    onChange={(e) => setEditing({ ...editing, date_of_birth: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-slate-600">Phone</Label>
                  <Input
                    value={editing.phone || ""}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                    className="h-10"
                  />
                </div>
              </div>

              <Button onClick={save} disabled={saving} className="h-11 w-full bg-[#E8267F] hover:bg-[#c91563]">
                <Save className="mr-1.5 h-4 w-4" /> {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}