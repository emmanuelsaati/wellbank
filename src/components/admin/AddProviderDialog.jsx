import React, { useState } from "react";
import { Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { randomCode, logEvent } from "@/lib/wb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const EMPTY = {
  name: "",
  type: "clinic",
  city: "",
  address: "",
  phone: "",
  contact_email: "",
  user_email: "",
  branch_name: "",
  services: "",
  about: "",
};

export default function AddProviderDialog({ actor, onSaved }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    const created = await base44.entities.Provider.create({
      name: form.name.trim(),
      type: form.type,
      city: form.city.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      contact_email: form.contact_email.trim().toLowerCase(),
      user_email: (form.user_email || form.contact_email).trim().toLowerCase(),
      branch_name: form.branch_name.trim(),
      services: form.services.split(",").map((s) => s.trim()).filter(Boolean),
      about: form.about.trim(),
      verification_code: randomCode(6),
      status: "pending",
      contract_status: "none",
      rate_adjustment_pct: 0,
    });
    await logEvent({
      actor: actor || {},
      action: "provider.added",
      entity: "Provider",
      entityId: created?.id,
      details: `${form.name} added to the network`,
    });
    await onSaved?.();
    toast({ title: "Provider added", description: `${form.name} is pending verification.` });
    setForm(EMPTY);
    setBusy(false);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-10 bg-[#F337A8] text-[12px] font-semibold hover:bg-[#d92a93]">
          <Plus className="mr-1.5 h-4 w-4" /> Add provider
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-secondary">Add a provider</DialogTitle>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label className="text-[11px] text-slate-500">Facility name</Label>
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} className="mt-1 h-10" placeholder="e.g. Lumley Community Clinic" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Facility type</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="mt-1 h-10 text-[12px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hospital">Hospital</SelectItem>
                  <SelectItem value="clinic">Clinic</SelectItem>
                  <SelectItem value="laboratory">Laboratory</SelectItem>
                  <SelectItem value="pharmacy">Pharmacy</SelectItem>
                  <SelectItem value="diagnostic">Diagnostic centre</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Branch</Label>
              <Input value={form.branch_name} onChange={(e) => set("branch_name", e.target.value)} className="mt-1 h-10" placeholder="Main branch" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">City</Label>
              <Input value={form.city} onChange={(e) => set("city", e.target.value)} className="mt-1 h-10" placeholder="Freetown" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Phone</Label>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} className="mt-1 h-10" placeholder="+232 …" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Facility email</Label>
              <Input type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} className="mt-1 h-10" placeholder="frontdesk@clinic.sl" />
            </div>
            <div>
              <Label className="text-[11px] text-slate-500">Portal account email</Label>
              <Input type="email" value={form.user_email} onChange={(e) => set("user_email", e.target.value)} className="mt-1 h-10" placeholder="Same as facility email" />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px] text-slate-500">Address</Label>
              <Input value={form.address} onChange={(e) => set("address", e.target.value)} className="mt-1 h-10" placeholder="Street, area" />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px] text-slate-500">Services offered</Label>
              <Input value={form.services} onChange={(e) => set("services", e.target.value)} className="mt-1 h-10" placeholder="Consultations, Diagnostics, Pharmacy" />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px] text-slate-500">Notes</Label>
              <Textarea rows={2} value={form.about} onChange={(e) => set("about", e.target.value)} className="mt-1 text-[12px]" placeholder="Optional description" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" className="h-10" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || !form.name.trim()} className="h-10 bg-[#F337A8] font-semibold hover:bg-[#d92a93]">
              {busy ? "Adding…" : "Add provider"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}