import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import PhotoField from "@/components/admin/PhotoField";
import RateHint from "@/components/provider/RateHint";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { hc, money } from "@/lib/wb";
import { KINDS, AUDIENCES, CARE_TYPES, creditsFromPrice, defaultFulfilment } from "@/lib/catalog";

const blank = (provider) => ({
  name: "",
  description: "",
  category: "",
  kind: "medicine",
  audience: "all",
  care_type: "reactive",
  price: "",
  image_url: "",
  requires_prescription: false,
  status: "active",
  fulfilment: defaultFulfilment(provider),
});

export default function ProductDialog({ open, product, provider, onOpenChange, onSaved }) {
  const [form, setForm] = useState(blank(provider));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(product ? { ...blank(provider), ...product } : blank(provider));
  }, [open, product?.id]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const credits = creditsFromPrice(form.price);

  const save = async () => {
    if (!form.name.trim()) {
      setError("Give the item a name.");
      return;
    }
    if (!(Number(form.price) > 0)) {
      setError("Enter the price you charge for this item.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        category: form.category,
        kind: form.kind,
        audience: form.audience,
        care_type: form.care_type,
        price: Number(form.price) || 0,
        credits,
        image_url: form.image_url,
        requires_prescription: !!form.requires_prescription,
        status: form.status,
        fulfilment: form.fulfilment,
        provider_id: provider?.id || "",
        provider_name: provider?.name || "",
        provider_email: provider?.user_email || "",
      };
      if (product?.id) await base44.entities.CareProduct.update(product.id, payload);
      else await base44.entities.CareProduct.create(payload);
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      setError(e?.response?.data?.error || "That item could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product?.id ? "Edit item" : "Add to your store"}</DialogTitle>
          <DialogDescription>
            Enter the price you charge. Wellbank works out the Health Credits, so you never price twice.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <PhotoField label="Picture" value={form.image_url} onChange={(v) => set("image_url", v)} />

          <div>
            <Label className="text-xs">Item name</Label>
            <Input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Paracetamol 500mg"
              className="mt-1"
            />
          </div>

          <div>
            <Label className="text-xs">What it is</Label>
            <Textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={2}
              placeholder="Pack of 20 tablets for pain and fever."
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Type</Label>
              <Select value={form.kind} onValueChange={(v) => set("kind", v)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KINDS.map((k) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Who it is for</Label>
              <Select value={form.audience} onValueChange={(v) => set("audience", v)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIENCES.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Care type</Label>
              <Select value={form.care_type} onValueChange={(v) => set("care_type", v)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CARE_TYPES.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Group</Label>
              <Input
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
                placeholder="Pain relief"
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Your price (NLe)</Label>
              <Input
                type="number"
                value={form.price}
                onChange={(e) => set("price", e.target.value)}
                placeholder="0"
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Live in the store</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <RateHint name={form.name} kind={form.kind} category={form.category} price={form.price} />

          <div className="flex items-center gap-2 rounded-xl bg-[#FDEBF5] px-3 py-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[#E8267F]" />
            <p className="text-[11px] leading-relaxed text-[#8c0459]">
              Members pay <b>{hc(credits)} HC</b> for this ({money(Number(form.price) || 0)}), taken straight from
              their Health Credits.
            </p>
          </div>

          <div>
            <Label className="text-xs">How members get it</Label>
            <Input
              value={form.fulfilment}
              onChange={(e) => set("fulfilment", e.target.value)}
              className="mt-1"
            />
          </div>

          <label className="flex items-center gap-2 text-[12px] text-slate-600">
            <Checkbox
              checked={!!form.requires_prescription}
              onCheckedChange={(v) => set("requires_prescription", !!v)}
            />
            A prescription must be shown at collection
          </label>

          {error && <p className="text-[11.5px] text-red-600">{error}</p>}

          <Button
            className="w-full rounded-full bg-[#E8267F] hover:bg-[#c91563]"
            disabled={saving}
            onClick={save}
          >
            {saving ? "Saving…" : product?.id ? "Save changes" : "Publish to store"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}