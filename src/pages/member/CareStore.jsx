import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pill, Stethoscope, FlaskConical, ShieldCheck, ShoppingBag, Search } from "lucide-react";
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

const AUDIENCES = [
  { id: "all", label: "Everyone" },
  { id: "men", label: "Men" },
  { id: "women", label: "Women" },
  { id: "children", label: "Children" },
  { id: "elderly", label: "Elderly" },
];

const TYPES = [
  { id: "all", label: "All care" },
  { id: "preventive", label: "Preventive" },
  { id: "reactive", label: "Reactive" },
];

const KIND_ICON = {
  medicine: Pill,
  service: Stethoscope,
  test: FlaskConical,
  supplement: ShieldCheck,
};

function ProductCard({ product, onOrder }) {
  const Icon = KIND_ICON[product.kind] || Pill;
  return (
    <div className="flex flex-col rounded-2xl border border-slate-100 bg-white p-4">
      {product.image_url && (
        <Image
          src={product.image_url}
          alt={product.name}
          className="mb-3 h-36 w-full rounded-xl object-cover"
        />
      )}
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDEBF5] text-[#E8267F]">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-bold leading-snug text-secondary">{product.name}</p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.06em] text-slate-400">
            {product.care_type} · {product.kind}
          </p>
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{product.description}</p>

      <p className="mt-2 text-[10.5px] text-slate-500">
        {product.provider_name || "Wellbank partner pharmacy"}
        {product.fulfilment ? ` · ${product.fulfilment}` : ""}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-extrabold text-[#E8267F] tnum">{hc(product.credits)} HC</p>
          <p className="text-[10px] text-slate-400 tnum">≈ {money(product.price)}</p>
        </div>
        <Button
          size="sm"
          className="h-9 rounded-full bg-[#E8267F] px-3.5 text-[11px] hover:bg-[#c91563]"
          onClick={() => onOrder(product)}
        >
          Order
        </Button>
      </div>
    </div>
  );
}

export default function CareStore() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [audience, setAudience] = useState("all");
  const [type, setType] = useState("all");
  const [choosing, setChoosing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const email = session?.user?.email;
  const member = session?.member;
  const available = session?.summary?.available || 0;

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["wb-care-products"],
    queryFn: async () =>
      rows(await base44.entities.CareProduct.filter({ status: "active" }, { sort: "name", limit: 100 })),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["wb-care-orders", email],
    queryFn: async () =>
      rows(await base44.entities.CareOrder.filter({ member_email: email }, { sort: "-created_date", limit: 5 })),
    enabled: !!email,
  });

  const counts = useMemo(() => {
    const map = { all: products.length };
    AUDIENCES.forEach((item) => {
      if (item.id === "all") return;
      map[item.id] = products.filter((p) => p.audience === item.id || p.audience === "all").length;
    });
    return map;
  }, [products]);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const scoped = products.filter(
      (p) =>
        (audience === "all" || p.audience === audience || p.audience === "all") &&
        (!needle ||
          `${p.name} ${p.category || ""} ${p.description || ""} ${p.provider_name || ""}`
            .toLowerCase()
            .includes(needle))
    );
    const types = type === "all" ? ["preventive", "reactive"] : [type];
    return types
      .map((careType) => {
        const list = scoped.filter((p) => p.care_type === careType);
        const byCategory = new Map();
        list.forEach((product) => {
          const key = product.category || "Other care";
          if (!byCategory.has(key)) byCategory.set(key, []);
          byCategory.get(key).push(product);
        });
        return {
          type: careType,
          count: list.length,
          categories: Array.from(byCategory.entries()).sort((a, b) => a[0].localeCompare(b[0])),
        };
      })
      .filter((group) => group.count > 0);
  }, [products, audience, type, q]);

  const placeOrder = async () => {
    if (!choosing || !member?.id) return;
    const credits = Number(choosing.credits) || 0;
    if (credits > available) {
      setError(`You need ${hc(credits)} HC and have ${hc(available)} HC. Top up your credits first.`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const reference = `CO-${Date.now().toString(36).toUpperCase()}`;
      await base44.entities.CareOrder.create({
        reference,
        member_id: member.id,
        member_email: email,
        member_name: member.full_name || "",
        product_id: choosing.id,
        product_name: choosing.name,
        kind: choosing.kind,
        audience: choosing.audience,
        care_type: choosing.care_type,
        credits_used: credits,
        amount: Number(choosing.price) || 0,
        currency: "NLe",
        provider_id: choosing.provider_id || "",
        provider_name: choosing.provider_name || "",
        provider_email: choosing.provider_email || "",
        fulfilment: choosing.fulfilment || "",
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
          source: "care_store",
          reference,
          service_label: choosing.category || choosing.kind,
          actor_email: email,
          actor_role: "member",
        };
        await base44.entities.CreditLedger.create({
          ...base,
          event: "reserve",
          note: `Care store order reserved · ${choosing.name}`,
        });
        await base44.entities.CreditLedger.create({
          ...base,
          event: "consume",
          note: `Care store order · ${choosing.name}`,
        });
      }

      await notify({
        email,
        title: "Order placed",
        body: `${choosing.name} · ${hc(credits)} HC. ${choosing.fulfilment || "Wellbank will confirm collection."}`,
        type: "receipt",
        link: "/app/care",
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
        eyebrow="Care store"
        title="Preventive and everyday care"
        body="Medicines, tests and services for men, women, children and the elderly — paid with Health Credits and fulfilled by verified providers and partner pharmacies."
      />

      <div className="flex gap-1.5 overflow-x-auto pb-1 wb-hide-scroll">
        {AUDIENCES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setAudience(item.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
              audience === item.id ? "bg-[#E8267F] text-white" : "bg-white text-slate-600"
            }`}
          >
            {item.label}
            <span
              className={`rounded-full px-1.5 text-[9.5px] ${
                audience === item.id ? "bg-white/25 text-white" : "bg-slate-100 text-slate-500"
              }`}
            >
              {counts[item.id] || 0}
            </span>
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search medicines, tests and care"
          className="h-11 rounded-full border-slate-200 bg-white pl-9 text-[12.5px]"
        />
      </div>

      <div className="flex gap-1.5">
        {TYPES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setType(item.id)}
            className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
              type === item.id ? "bg-[#FDEBF5] text-[#B1006E]" : "bg-white text-slate-500"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="py-10 text-center text-[12px] text-slate-400">Loading care products…</p>
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-white px-4 py-10 text-center text-[12px] text-slate-500">
          Nothing in this group yet.
        </p>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.type} className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    group.type === "preventive" ? "bg-emerald-500" : "bg-red-500"
                  }`}
                />
                <p className="text-[13px] font-bold capitalize text-secondary">{group.type} care</p>
                <span className="text-[10.5px] text-slate-400">{group.count}</span>
              </div>

              {group.categories.map(([category, items]) => (
                <div key={`${group.type}-${category}`}>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                    {category}
                  </p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {items.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onOrder={(picked) => {
                          setError("");
                          setChoosing(picked);
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-slate-400" />
          <p className="text-[13px] font-bold text-secondary">Your recent orders</p>
        </div>
        <div className="mt-3 space-y-2">
          {orders.length === 0 ? (
            <p className="rounded-2xl border border-slate-100 bg-white px-4 py-6 text-center text-[11.5px] text-slate-500">
              No orders yet.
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
                    {order.provider_name || "Wellbank partner pharmacy"}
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
              {choosing?.fulfilment || "Wellbank will confirm how this is collected."}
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
                  A prescription is needed. Bring it when you collect, or book a consultation first.
                </p>
              )}

              {error && <p className="text-[12px] text-red-600">{error}</p>}

              <Button
                onClick={placeOrder}
                disabled={busy}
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