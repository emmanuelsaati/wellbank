import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Search, ImageIcon } from "lucide-react";
import { Image } from "@/components/ui/image";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { money, logEvent } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import CareProductDialog from "@/components/admin/CareProductDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const list = (r) => (Array.isArray(r) ? r : r?.items || []);

export default function AdminCareProducts() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");

  const { data: products = [] } = useQuery({
    queryKey: ["wb-admin-care-products"],
    queryFn: async () => list(await base44.entities.CareProduct.list({ sort: "name", limit: 300 })),
  });

  const { data: providers = [] } = useQuery({
    queryKey: ["wb-providers"],
    queryFn: async () => list(await base44.entities.Provider.list({ sort: "name", limit: 200 })),
  });

  const shown = products.filter((p) =>
    !search ? true : `${p.name} ${p.category || ""} ${p.provider_name || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  const saved = async () => {
    await logEvent({
      actor: session?.user,
      action: "care_product.pricing_updated",
      entity: "CareProduct",
      entityId: editing?.id || "",
      details: `${editing?.name} · ${money(Number(editing?.price) || 0)}`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-care-products"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketplace"
        title="Care & pharmacy prices"
        body="Set what members pay for each medicine, test or service. Changes show up in the care store and pharmacy straight away."
        action={
          <Button className="h-10 bg-[#F337A8] hover:bg-[#d92a93]" onClick={() => setEditing({ status: "active", price: 0, credits: 0 })}>
            <Plus className="mr-1.5 h-4 w-4" /> New product
          </Button>
        }
      />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products or pharmacies" className="h-10 pl-9" />
      </div>

      {shown.length === 0 ? (
        <EmptyState title="No products yet" body="Add a medicine or service so members can order it with Health Credits." />
      ) : (
        <div className="space-y-2.5">
          {shown.map((p) => (
            <div key={p.id} className="wb-card p-4">
              <div className="flex items-start justify-between gap-3">
                {p.image_url ? (
                  <Image src={p.image_url} alt={p.name} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FDEBF5] text-[#E8267F]">
                    <ImageIcon className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-[14px] font-bold text-secondary">{p.name}</p>
                  <p className="mt-0.5 truncate text-[11px] capitalize text-slate-500">
                    {p.kind} · {p.audience} · {p.care_type}
                    {p.provider_name ? ` · ${p.provider_name}` : ""}
                  </p>
                </div>
                <StatusPill status={p.status} dot={false} />
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="flex gap-5">
                  <div>
                    <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">Price</p>
                    <p className="text-[12px] font-semibold text-secondary tnum">{money(p.price || 0)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-[0.08em] text-slate-400">Credits</p>
                    <p className="text-[12px] font-semibold text-secondary tnum">{p.credits || 0} HC</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-9 text-[11px]" onClick={() => setEditing(p)}>
                  <Pencil className="mr-1 h-3 w-3" /> Edit
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CareProductDialog
        product={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onSaved={saved}
        providers={providers}
      />
    </div>
  );
}