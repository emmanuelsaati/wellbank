import React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ReceiptText, Clock3, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDate, logEvent, notify } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

export default function Transactions() {
  const { data: session } = useSession();
  const email = session?.user?.email;
  const qc = useQueryClient();

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-member-tx-all", email],
    queryFn: async () => {
      const r = await base44.entities.Transaction.filter({ member_email: email }, { sort: "-created_date", limit: 50 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!email,
  });

  const { data: openRequests = [] } = useQuery({
    queryKey: ["wb-member-requests", email],
    queryFn: async () => {
      const r = await base44.entities.ServiceRequest.filter({ member_email: email }, { sort: "-created_date", limit: 50 });
      const list = Array.isArray(r) ? r : r?.items || [];
      return list.filter((s) => ["requested", "approved"].includes(s.status));
    },
    enabled: !!email,
  });

  const cancel = async (req) => {
    await base44.entities.ServiceRequest.update(req.id, {
      status: "cancelled",
      rejection_reason: "Cancelled by member",
    });
    if (req.status === "approved" && req.credits) {
      await base44.entities.CreditLedger.create({
        hpa_id: req.hpa_id,
        member_id: req.member_id,
        member_email: req.member_email,
        member_name: req.member_name,
        event: "release",
        credits: req.credits,
        service_request_id: req.id,
        service_label: req.category,
        reference: req.reference,
        note: "Reservation released — request cancelled by member",
        actor_email: email,
        actor_role: "member",
      });
    }
    await logEvent({
      actor: session.user,
      action: "authorisation.cancelled",
      entity: "ServiceRequest",
      entityId: req.id,
      details: `${req.category} at ${req.provider_name} cancelled by member`,
      severity: "warning",
    });
    await notify({
      email,
      title: "Request cancelled",
      body: `Your ${req.category.toLowerCase()} request at ${req.provider_name} was cancelled and any reserved credits were released.`,
      type: "authorization",
    });
    await qc.invalidateQueries();
    toast({ title: "Request cancelled", description: "Reserved credits have been released." });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Authorisations & receipts"
        body="Every visit, authorisation and receipt tied to your Health Payment Account."
      />

      {openRequests.length > 0 && (
        <div>
          <h2 className="text-[13px] font-bold text-secondary">Open authorisations</h2>
          <div className="mt-3 space-y-2">
            {openRequests.map((r) => (
              <div key={r.id} className="wb-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-secondary">{r.category}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {r.provider_name} · {r.reference}
                    {r.authorization_code ? ` · ${r.authorization_code}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[12px] font-semibold text-secondary tnum">{hc(r.credits)} HC</p>
                    <p className="text-[10px] text-slate-400">{r.copay ? money(r.copay) : "No co-pay"}</p>
                  </div>
                  <StatusPill status={r.status} />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => cancel(r)}
                    className="h-9 text-[11px] font-semibold text-slate-500 hover:text-red-600"
                  >
                    <XCircle className="mr-1 h-3.5 w-3.5" /> Cancel
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-[13px] font-bold text-secondary">Receipts</h2>
        <div className="mt-3">
          {txs.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No receipts yet"
              body="Once a verified provider completes a service, your digital receipt appears here."
            />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {txs.map((t) => (
                <Link key={t.id} to={`/app/transactions/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">{t.service_label || t.category}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {t.provider_name} · {t.receipt_number || t.reference}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13px] font-semibold text-secondary tnum">−{hc(t.credits_consumed)} HC</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{fmtDate(t.settled_at || t.created_date)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        Authorisations reserve credits; receipts confirm credits were used. A cancelled or rejected request
        releases the reservation automatically.
      </div>
    </div>
  );
}