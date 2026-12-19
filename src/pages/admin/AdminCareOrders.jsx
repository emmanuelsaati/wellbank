import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { rows, hc, fmtDate, notify } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUSES = ["placed", "processing", "ready", "completed", "cancelled"];

export default function AdminCareOrders() {
  const qc = useQueryClient();
  const [savingId, setSavingId] = useState("");

  const { data: orders = [] } = useQuery({
    queryKey: ["wb-admin-care-orders"],
    queryFn: async () =>
      rows(await base44.entities.CareOrder.list({ sort: "-created_date", limit: 200 })),
    refetchOnWindowFocus: true,
  });

  const setStatus = async (order, status) => {
    setSavingId(order.id);
    try {
      await base44.entities.CareOrder.update(order.id, { status });
      await notify({
        email: order.member_email,
        title: "Order updated",
        body: `${order.product_name} is now ${status}.`,
        type: "receipt",
        link: "/app/pharmacy",
      });
      await qc.invalidateQueries({ queryKey: ["wb-admin-care-orders"] });
    } finally {
      setSavingId("");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Care orders"
        title="Pharmacy and care fulfilment"
        body="Every order placed in the care store and pharmacy, with the provider fulfilling it and where it stands."
      />

      {orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders yet" body="Member orders appear here as soon as they are placed." />
      ) : (
        <div className="space-y-2">
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-100 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-bold text-secondary">{order.product_name}</p>
                  <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                    {order.member_name || order.member_email} · {order.provider_name || "Unassigned provider"} ·{" "}
                    {fmtDate(order.created_date)} · {hc(order.credits_used)} HC
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">
                    {order.reference} · {order.fulfilment || order.kind}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={order.status} dot={false} />
                  <Select
                    value={order.status}
                    onValueChange={(value) => setStatus(order, value)}
                    disabled={savingId === order.id}
                  >
                    <SelectTrigger className="h-9 w-[132px] text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((status) => (
                        <SelectItem key={status} value={status} className="text-[12px] capitalize">
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}