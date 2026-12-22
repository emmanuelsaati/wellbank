import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import PhotoField from "@/components/admin/PhotoField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY = {
  name: "",
  type: "pharmacy",
  branch_name: "",
  phone: "",
  contact_email: "",
  address: "",
  city: "",
  opening_hours: "",
  about: "",
  services: "",
  image_url: "",
};

export default function ProviderDetailsDialog({ provider, onOpenChange, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (provider) {
      setForm({
        ...EMPTY,
        ...provider,
        services: (provider.services || []).join(", "),
      });
    }
  }, [provider?.id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name) return;
    setSaving(true);
    await base44.entities.Provider.update(provider.id, {
      name: form.name,
      type: form.type,
      branch_name: form.branch_name,
      phone: form.phone,
      contact_email: form.contact_email,
      address: form.address,
      city: form.city,
      opening_hours: form.opening_hours,
      about: form.about,
      image_url: form.image_url,
      services: form.services
        ? form.services.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
    });
    setSaving(false);
    onSaved?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={!!provider} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit {provider?.type === "pharmacy" ? "pharmacy" : "provider"} details</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <PhotoField label="Photo" value={form.image_url} onChange={(v) => set("image_url", v)} />
          <div>
            <Label className="text-xs">Name</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Type</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hospital">Hospital</SelectItem>
                  <SelectItem value="clinic">Clinic</SelectItem>
                  <SelectItem value="laboratory">Laboratory</SelectItem>
                  <SelectItem value="pharmacy">Pharmacy</SelectItem>
                  <SelectItem value="diagnostic">Diagnostic</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Branch</Label>
              <Input value={form.branch_name} onChange={(e) => set("branch_name", e.target.value)} className="mt-1" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Phone</Label>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">City</Label>
              <Input value={form.city} onChange={(e) => set("city", e.target.value)} className="mt-1" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Contact email</Label>
            <Input value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Address</Label>
            <Input value={form.address} onChange={(e) => set("address", e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Opening hours</Label>
            <Input value={form.opening_hours} onChange={(e) => set("opening_hours", e.target.value)} placeholder="Mon–Sat, 8am–7pm" className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Services (comma separated)</Label>
            <Input value={form.services} onChange={(e) => set("services", e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">About</Label>
            <Textarea value={form.about} onChange={(e) => set("about", e.target.value)} rows={3} className="mt-1" />
          </div>
          <Button onClick={save} disabled={saving} className="w-full bg-[#F337A8] hover:bg-[#d92a93]">
            {saving ? "Saving…" : "Save details"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}