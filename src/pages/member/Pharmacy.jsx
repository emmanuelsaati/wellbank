import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pill, MapPin, ShoppingBag, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession, SESSION_KEY } from "@/hooks/useSession";
import { rows, money, hc, notify, fmtDate } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Image } from "@/components/ui/image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function Pharmacy() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [pharmacyId, setPharmacyId] = useState("");
  const [choosing, setChoosing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const email = session?.user?.email;
  const member = session?.member;
  const available = session?.summary?.available || 0;

  const { data: medicines = [], isLoading } = useQuery({
    queryKey: ["wb-pharmacy-medicines"],
    queryFn: async () =>
      rows(await base44.entities.CareProduct.filter({ status: "active", kind: "medicine" }, { sort: "name", limit: 100 })),
  });

  const { data: pharmacies = [] } = useQuery({
    queryKey: ["wb-pharmacies"],
    queryFn: async () =>
      rows(await base44.entities.Provider.filter({ type: "pharmacy", status: "verified" }, { sort: "name", limit: 50 })),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["wb-care-orders", email],
    queryFn: async () =>
      rows(await base44.entities.CareOrder.filter({ member_email: email }, { sort: "-created_date", limit: 8 })),
    enabled: !!email,
  });

  const selected = pharmacies.find((p) => p.id === pharmacyId) || pharmacies[0] || null;

  const needle = q.trim().toLowerCase();
  const shown = medicines.filter(
    (m) => !needle || `${m.name} ${m.category || ""} ${m.description || ""}`.toLowerCase().includes(needle)
  );

  const placeOrder = async () => {
    if (!choosing || !member?.id || !selected) return;
    const credits = Number(choosing.credits) || 0;
    if (credits > available) {
      setError(`You need ${hc(credits)} HC and have ${hc(available)} HC. Top up your credits first.`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const reference = `RX-${Date.now().toString(36).toUpperCase()}`;
      await base44.entities.CareOrder.create({
        reference,
        member_id: member.id,
        member_email: email,
        member_name: member.full_name || "",
        product_id: choosing.id,
        product_name: choosing.name,
        kind: "medicine",
        audience: choosing.audience,
        care_type: choosing.care_type,
        credits_used: credits,
        amount: Number(choosing.price) || 0,
        currency: "NLe",
        provider_id: selected.id,
        provider_name: selected.name,
        provider_email: selected.user_email || selected.contact_email || "",
        fulfilment: `Collect at ${selected.name}${selected.city ? `, ${selected.city}` : ""}`,
        status: "placed",
        note: choosing.requires_prescription ? "Prescription to be shown at collection" : "",
      });

      if (credits > 0) {
        const base = {
          hpa_id: session?.hpa?.id || "",
          member_id: member.id,
          member_email: email,
          member_name: member.full_name || "",
          credits,
          source: "pharmacy",
          reference,
          service_label: "Pharmacy",
          actor_email: email,
          actor_role: "member",
        };
        await base44.entities.CreditLedger.create({
          ...base,
          event: "reserve",
          note: `Pharmacy order reserved · ${choosing.name}`,
        });
        await base44.entities.CreditLedger.create({
          ...base,
          event: "consume",
          note: `Pharmacy order · ${choosing.name}`,
        });
      }

      await notify({
        email,
        title: "Pharmacy order placed",
        body: `${choosing.name} · ${hc(credits)} HC. ${selected.name} will prepare it for collection.`,
        type: "receipt",
        link: "/app/pharmacy",
      });

      await qc.invalidateQueries({ queryKey: SESSION_KEY });
      await qc.invalidateQueries({ queryKey: ["wb-care-orders"] });
      await qc.invalidateQueries({ queryKey: ["wb-notifications"] });
      setChoosing(null);
    } catch (e) {
      setError(e?.response?.data?.error || "The order could not be placed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pharmacy"
        title="Essential medicines"
        body="Order everyday medicines with Health Credits and collect them from a Wellbank pharmacy. You can follow the order until it is ready."
      />

      <div>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-400" />
          <p className="text-[12px] font-bold text-secondary">Collect from</p>
        </div>
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 wb-hide-scroll">
          {pharmacies.length === 0 ? (
            <p className="text-[11px] text-slate-500">No pharmacy is open in the network yet.</p>
          ) : (
            pharmacies.map((pharmacy) => {
              const active = selected?.id === pharmacy.id;
              return (
                <button
                  key={pharmacy.id}
                  type="button"
                  onClick={() => setPharmacyId(pharmacy.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
                    active ? "bg-[#E8267F] text-white" : "bg-white text-slate-600"
                  }`}
                >
                  {pharmacy.name}
                  {pharmacy.city ? ` · ${pharmacy.city}` : ""}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search medicines"
          className="h-11 rounded-full border-slate-200 bg-white pl-9 text-[12.5px]"
        />
      </div>

      {isLoading ? (
        <p className="py-10 text-center text-[12px] text-slate-400">Loading medicines…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-white px-4 py-10 text-center text-[12px] text-slate-500">
          No medicine matches that search.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {shown.map((medicine) => (
            <div key={medicine.id} className="flex flex-col rounded-2xl border border-slate-100 bg-white p-4">
              {medicine.image_url && (
                <Image
                  src={medicine.image_url}
                  alt={medicine.name}
                  className="mb-3 h-32 w-full rounded-xl object-cover"
                />
              )}
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDEBF5] text-[#E8267F]">
                  <Pill className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold leading-snug text-secondary">{medicine.name}</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.06em] text-slate-400">
                    {medicine.category || "Essential medicine"}
                  </p>
                </div>
              </div>

              <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{medicine.description}</p>

              {medicine.requires_prescription && (
                <p className="mt-2 inline-flex w-fit rounded-full bg-amber-50 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-amber-700">
                  Prescription needed
                </p>
              )}

              <div className="mt-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-extrabold text-[#E8267F] tnum">{hc(medicine.credits)} HC</p>
                  <p className="text-[10px] text-slate-400 tnum">≈ {money(medicine.price)}</p>
                </div>
                <Button
                  size="sm"
                  disabled={!selected}
                  className="h-9 rounded-full bg-[#E8267F] px-3.5 text-[11px] hover:bg-[#c91563]"
                  onClick={() => {
                    setError("");
                    setChoosing(medicine);
                  }}
                >
                  Order
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-slate-400" />
          <p className="text-[13px] font-bold text-secondary">Your pharmacy orders</p>
        </div>
        <div className="mt-3 space-y-2">
          {orders.length === 0 ? (
            <p className="rounded-2xl border border-slate-100 bg-white px-4 py-6 text-center text-[11.5px] text-slate-500">
              No pharmacy orders yet.
            </p>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-secondary">{order.product_name}</p>
                  <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                    {fmtDate(order.created_date)} · {hc(order.credits_used)} HC ·{" "}
                    {order.provider_name || "Wellbank pharmacy"}
                  </p>
                </div>
                <StatusPill status={order.status} dot={false} />
              </div>
            ))
          )}
        </div>
      </div>

      <Dialog open={!!choosing} onOpenChange={(value) => !value && setChoosing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Order {choosing?.name}</DialogTitle>
            <DialogDescription>
              {selected ? `Collect at ${selected.name}${selected.city ? `, ${selected.city}` : ""}.` : "Choose a pharmacy first."}
            </DialogDescription>
          </DialogHeader>

          {choosing && (
            <div className="space-y-3">
              <div className="space-y-1.5 rounded-xl bg-slate-50 px-4 py-3 text-[12px] text-slate-600">
                <div className="flex justify-between">
                  <span>Health Credits</span>
                  <span className="tnum">{hc(choosing.credits)} HC</span>
                </div>
                <div className="flex justify-between">
                  <span>Your balance</span>
                  <span className="tnum">{hc(available)} HC</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-secondary">
                  <span>Cash value</span>
                  <span className="tnum">{money(choosing.price)}</span>
                </div>
              </div>

              {choosing.requires_prescription && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                  A prescription is needed. Bring it when you collect.
                </p>
              )}

              {error && <p className="text-[12px] text-red-600">{error}</p>}

              <Button
                onClick={placeOrder}
                disabled={busy || !selected}
                className="h-11 w-full bg-[#E8267F] hover:bg-[#c91563]"
              >
                {busy ? "Placing order…" : `Order with ${hc(choosing.credits)} HC`}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}