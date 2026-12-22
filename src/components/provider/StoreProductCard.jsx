import React from "react";
import { Pencil, Trash2, ImageOff } from "lucide-react";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { money, hc } from "@/lib/wb";
import StatusPill from "@/components/StatusPill";

export default function StoreProductCard({ product, onEdit, onDelete, busy }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white">
      {product.image_url ? (
        <Image src={product.image_url} alt={product.name} className="h-32 w-full object-cover" />
      ) : (
        <div className="flex h-32 w-full items-center justify-center bg-slate-50">
          <ImageOff className="h-6 w-6 text-slate-300" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[12.5px] font-bold leading-snug text-secondary">{product.name}</p>
          <StatusPill status={product.status} dot={false} />
        </div>
        <p className="mt-1 text-[10px] uppercase tracking-[0.06em] text-slate-400">
          {product.kind} · {product.audience}
        </p>
        <div className="mt-2 flex items-baseline gap-1.5">
          <p className="text-[13px] font-extrabold text-[#E8267F] tnum">{hc(product.credits)} HC</p>
          <p className="text-[10.5px] text-slate-400 tnum">≈ {money(product.price)}</p>
        </div>
        <div className="mt-3 flex gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-8 flex-1 rounded-full text-[11px]"
            onClick={() => onEdit(product)}
          >
            <Pencil className="mr-1 h-3 w-3" /> Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 rounded-full px-2.5 text-[11px] text-red-600 hover:bg-red-50"
            disabled={busy}
            onClick={() => onDelete(product)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}