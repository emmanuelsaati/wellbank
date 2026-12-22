import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pill, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { rows, hc, fmtDate, notify } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";

const NEXT = { placed: "processing", processing: "ready", ready: "completed" };
const NEXT_LABEL = { placed: "Start preparing", processing: "Mark ready", ready: "Mark collected" };

export default function PharmacyOrders() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState("");

  const provider = session?.provider;
  const email = session?.user?.email;

  const { data: orders = [] } = useQuery({
    queryKey: ["wb-pharmacy-orders", email],
    queryFn: async () =>
      rows(await base44.entities.CareOrder.filter({ provider_email: email }, { sort: "-created_date", limit: 100 })),
    enabled: !!email,
  });

  const advance = async (order) => {
    const next = NEXT[order.status];
    if (!next) return;
    setBusyId(order.id);
    try {
      await base44.entities.CareOrder.update(order.id, { status: next });
      await notify({
        email: order.member_email,
        title: next === "ready" ? "Your medicine is ready" : next === "completed" ? "Order collected" : "Pharmacy is preparing your order",
        body:
          next === "ready"
            ? `${order.product_name} is ready for collection at ${order.provider_name}.`
            : next === "completed"
              ? `${order.product_name} was marked collected.`
              : `${order.provider_name} is preparing ${order.product_name}.`,
        type: "receipt",
        link: "/app/pharmacy",
      });
      await qc.invalidateQueries({ queryKey: ["wb-pharmacy-orders"] });
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Your store"
        title="Store orders"
        body="Medicines, tests and services members have ordered from your store. Move each order along as you prepare it."
      />

      {!provider && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-[11.5px] leading-relaxed text-amber-800">
          Your account is not linked to a pharmacy yet. Orders will appear here once Wellbank links your pharmacy
          profile to this sign-in.
        </p>
      )}

      {orders.length === 0 ? (
        <EmptyState icon={Pill} title="No orders yet" body="Member orders for your pharmacy will appear here." />
      ) : (
        <div className="space-y-2">
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-100 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-bold text-secondary">{order.product_name}</p>
                  <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                    {order.member_name || order.member_email} · {fmtDate(order.created_date)} ·{" "}
                    {hc(order.credits_used)} HC
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">{order.reference}</p>
                </div>
                <StatusPill status={order.status} dot={false} />
              </div>

              {order.note && <p className="mt-2 text-[10.5px] text-amber-700">{order.note}</p>}

              {NEXT[order.status] && (
                <Button
                  size="sm"
                  className="mt-3 h-9 bg-[#E8267F] text-[11px] hover:bg-[#c91563]"
                  disabled={busyId === order.id}
                  onClick={() => advance(order)}
                >
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busyId === order.id ? "animate-spin" : ""}`} />
                  {NEXT_LABEL[order.status]}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}