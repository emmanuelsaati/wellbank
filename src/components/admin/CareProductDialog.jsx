import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
  category: "",
  price: 0,
  credits: 0,
  status: "active",
  image_url: "",
  provider_id: "",
  provider_name: "",
  provider_email: "",
  fulfilment: "",
  requires_prescription: false,
  notes: "",
};

export default function CareProductDialog({ product, onOpenChange, onSaved, providers = [] }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (product) setForm({ ...EMPTY, ...product });
  }, [product?.id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name) return;
    setSaving(true);
    const payload = {
      ...form,
      price: Number(form.price) || 0,
      credits: Number(form.credits) || 0,
    };
    if (product?.id) await base44.entities.CareProduct.update(product.id, payload);
    else await base44.entities.CareProduct.create(payload);
    setSaving(false);
    onSaved?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={!!product} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product?.id ? "Edit product" : "New product"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <PhotoField label="Product photo" value={form.image_url} onChange={(v) => set("image_url", v)} />
          <div>
            <Label className="text-xs">Name</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Description</Label>
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Price (NLe)</Label>
              <Input type="number" value={form.price} onChange={(e) => set("price", e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Health Credits</Label>
              <Input type="number" value={form.credits} onChange={(e) => set("credits", e.target.value)} className="mt-1" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Category</Label>
              <Input value={form.category} onChange={(e) => set("category", e.target.value)} className="mt-1" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Provider / pharmacy</Label>
            <Select
              value={form.provider_id || "none"}
              onValueChange={(v) => {
                const p = providers.find((x) => x.id === v);
                set("provider_id", v === "none" ? "" : v);
                set("provider_name", p?.name || "");
                set("provider_email", p?.user_email || p?.contact_email || "");
              }}
            >
              <SelectTrigger className="mt-1"><SelectValue placeholder="Choose a provider" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not set</SelectItem>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Fulfilment</Label>
            <Input value={form.fulfilment} onChange={(e) => set("fulfilment", e.target.value)} placeholder="Pick up, delivery, in-clinic" className="mt-1" />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <Checkbox
              checked={!!form.requires_prescription}
              onCheckedChange={(v) => set("requires_prescription", !!v)}
            />
            Requires a prescription
          </label>
          <div>
            <Label className="text-xs">Notes</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="mt-1" />
          </div>
          <Button onClick={save} disabled={saving} className="w-full bg-[#F337A8] hover:bg-[#d92a93]">
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}