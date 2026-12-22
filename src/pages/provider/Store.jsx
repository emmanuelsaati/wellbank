import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Package, ShoppingBag, TrendingUp, Store as StoreIcon } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { rows, money } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import ProductDialog from "@/components/provider/ProductDialog";
import StoreProductCard from "@/components/provider/StoreProductCard";

export default function Store() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const provider = session?.provider;
  const email = session?.user?.email;
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState("");

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["wb-store-products", email],
    queryFn: async () =>
      rows(await base44.entities.CareProduct.filter({ provider_email: email }, { sort: "-created_date", limit: 100 })),
    enabled: !!email,
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["wb-store-orders", email],
    queryFn: async () =>
      rows(await base44.entities.CareOrder.filter({ provider_email: email }, { sort: "-created_date", limit: 100 })),
    enabled: !!email,
  });

  const live = products.filter((p) => p.status === "active").length;
  const open = orders.filter((o) => ["placed", "processing", "ready"].includes(o.status)).length;
  const earned = orders
    .filter((o) => o.status === "completed")
    .reduce((sum, o) => sum + (Number(o.amount) || 0), 0);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["wb-store-products"] });
    qc.invalidateQueries({ queryKey: ["wb-store-orders"] });
    qc.invalidateQueries({ queryKey: ["wb-care-products"] });
  };

  const addNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const edit = (product) => {
    setEditing(product);
    setDialogOpen(true);
  };

  const remove = async (product) => {
    setBusy(product.id);
    try {
      await base44.entities.CareProduct.delete(product.id);
      refresh();
    } finally {
      setBusy("");
    }
  };

  if (!session) {
    return <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />;
  }

  if (!provider) {
    return (      <div className="space-y-5">
        <PageHeader eyebrow="Your store" title="Provider store" />
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-[11.5px] leading-relaxed text-amber-800">
          Your sign-in is not linked to a facility yet. Finish your facility profile and your store opens here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Your store"
        title="Sell to Wellbank members"
        body="Add your medicines, tests and services once. Members see them in the care store and pharmacy, pay with Health Credits, and you fulfil the order."
        action={
          <Button onClick={addNew} className="rounded-full bg-[#E8267F] hover:bg-[#c91563]">
            <Plus className="mr-1.5 h-4 w-4" /> Add an item
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-secondary p-3.5 text-white">
          <Package className="h-4 w-4 opacity-70" />
          <p className="mt-2 font-heading text-[19px] font-extrabold tnum">{live}</p>
          <p className="text-[10px] text-white/70">items live</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-3.5">
          <ShoppingBag className="h-4 w-4 text-slate-400" />
          <p className="mt-2 font-heading text-[19px] font-extrabold text-secondary tnum">{open}</p>
          <p className="text-[10px] text-slate-500">orders to prepare</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-3.5">
          <TrendingUp className="h-4 w-4 text-slate-400" />
          <p className="mt-2 font-heading text-[19px] font-extrabold text-secondary tnum">{money(earned)}</p>
          <p className="text-[10px] text-slate-500">collected value</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold text-secondary">Your catalogue</p>
        <StatusPill status={provider.status} />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={StoreIcon}
          title="Your store is empty"
          body="Add your first medicine or service. It goes live for members as soon as you save it."
          action={
            <Button onClick={addNew} className="rounded-full bg-[#E8267F] hover:bg-[#c91563]">
              <Plus className="mr-1.5 h-4 w-4" /> Add an item
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {products.map((product) => (
            <StoreProductCard
              key={product.id}
              product={product}
              busy={busy === product.id}
              onEdit={edit}
              onDelete={remove}
            />
          ))}
        </div>
      )}

      <p className="rounded-2xl bg-[#FDEBF5] px-4 py-3 text-[11px] leading-relaxed text-[#8c0459]">
        Health Credits are calculated from the price you enter, so a member with a bigger plan simply has more
        credits to spend with you. Nothing to send to Wellbank and nothing to price twice.
      </p>

      <ProductDialog
        open={dialogOpen}
        product={editing}
        provider={provider}
        onOpenChange={setDialogOpen}
        onSaved={refresh}
      />
    </div>
  );
}