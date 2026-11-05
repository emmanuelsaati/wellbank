import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle, RefreshCw, ShieldCheck, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDate, fmtDateTime, logEvent, notify, downloadCsv } from "@/lib/wb";
import { rejectRequest } from "@/lib/serviceActions";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

export default function AdminTransactions() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [tab, setTab] = useState("authorisations");

  const { data: requests = [] } = useQuery({
    queryKey: ["wb-admin-requests"],
    queryFn: async () => {
      const r = await base44.entities.ServiceRequest.list({ sort: "-created_date", limit: 200 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-admin-tx"],
    queryFn: async () => {
      const r = await base44.entities.Transaction.list({ sort: "-created_date", limit: 200 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const approve = async (req) => {
    const authCode = `AUT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    await base44.entities.ServiceRequest.update(req.id, {
      status: "approved",
      authorization_code: authCode,
      approved_at: new Date().toISOString(),
    });
    await base44.entities.CreditLedger.create({
      hpa_id: req.hpa_id,
      member_id: req.member_id,
      member_email: req.member_email,
      member_name: req.member_name,
      event: "reserve",
      credits: req.credits || 0,
      service_request_id: req.id,
      service_label: req.category,
      reference: req.reference,
      note: `Approved by Wellbank operations · ${req.provider_name}`,
      actor_email: session.user.email,
      actor_role: "admin",
      rule_version: req.pricing_snapshot?.rule_version || 1,
    });
    await notify({
      email: req.member_email,
      title: "Care authorised",
      body: `${hc(req.credits)} Health Credits reserved for ${req.category.toLowerCase()} at ${req.provider_name}.`,
      type: "authorization",
      link: "/app/transactions",
    });
    await logEvent({
      actor: session.user,
      action: "authorisation.approved_by_ops",
      entity: "ServiceRequest",
      entityId: req.id,
      details: `${req.member_name} · ${req.category} · ${hc(req.credits)} HC`,
      severity: "warning",
    });
    await qc.invalidateQueries();
    toast({ title: "Authorised", description: `${hc(req.credits)} HC reserved.` });
  };

  const reject = async (req) => {
    await rejectRequest({ actor: session.user, request: req, reason: "Not covered by current plan rules" });
    await qc.invalidateQueries();
    toast({ title: "Rejected" });
  };

  const reconcile = async (tx) => {
    await base44.entities.Transaction.update(tx.id, {
      status: "reconciled",
      reconciled_at: new Date().toISOString(),
      reconciliation_reference: `REC-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    });
    await logEvent({
      actor: session.user,
      action: "transaction.reconciled",
      entity: "Transaction",
      entityId: tx.id,
      details: `${tx.receipt_number} reconciled · ${money(tx.total_value, tx.currency)}`,
      severity: "warning",
    });
    await qc.invalidateQueries();
    toast({ title: "Reconciled" });
  };

  const reverse = async (tx) => {
    await base44.entities.Transaction.update(tx.id, { status: "reversed" });
    await base44.entities.CreditLedger.create({
      hpa_id: "",
      member_id: tx.member_id,
      member_email: tx.member_email,
      member_name: tx.member_name,
      event: "reverse",
      credits: tx.credits_consumed || 0,
      reference: tx.receipt_number,
      note: `Reversal approved by operations · ${tx.provider_name}`,
      actor_email: session.user.email,
      actor_role: "admin",
    });
    await logEvent({
      actor: session.user,
      action: "transaction.reversed",
      entity: "Transaction",
      entityId: tx.id,
      details: `${tx.receipt_number} reversed · ${hc(tx.credits_consumed)} HC returned`,
      severity: "critical",
    });
    await qc.invalidateQueries();
    toast({ title: "Transaction reversed", description: "Credits returned to the member." });
  };

  const exportLedger = () =>
    downloadCsv(
      "wellbank-transactions.csv",
      txs.map((t) => ({
        receipt: t.receipt_number,
        reference: t.reference,
        member: t.member_name,
        provider: t.provider_name,
        category: t.category,
        credits: t.credits_consumed,
        copay: t.copay_amount,
        value: t.total_value,
        status: t.status,
        settled_at: fmtDate(t.settled_at),
        reconciled_at: fmtDate(t.reconciled_at),
      }))
    );

  const pending = requests.filter((r) => r.status === "requested");
  const settled = txs.filter((t) => t.status === "settled");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Ledger"
        title="Authorisations & reconciliation"
        body="Approve manual reviews, reconcile settled transactions and reverse when warranted."
        action={
          <Button variant="outline" className="h-10" onClick={exportLedger} disabled={!txs.length}>
            <Download className="mr-1.5 h-4 w-4" /> Export
          </Button>
        }
      />

      <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
        {[
          ["authorisations", `Authorisations (${pending.length})`],
          ["transactions", `Transactions (${settled.length} to reconcile)`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 rounded-md px-3 py-2 text-[12px] font-semibold transition ${
              tab === key ? "bg-white text-secondary shadow-sm" : "text-slate-500"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "authorisations" && (
        <div className="space-y-3">
          {pending.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No authorisations to review" body="Requests that need a manual decision appear here." />
          ) : (
            pending.map((r) => (
              <div key={r.id} className="wb-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold text-secondary">{r.member_name} · {r.category}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {r.provider_name} · {r.reference} · requested {fmtDate(r.created_date)}
                    </p>
                    <p className="mt-1 text-[11px] text-amber-700">
                      {r.pricing_snapshot?.outcome === "insufficient_credits"
                        ? `Insufficient credits at request: ${r.pricing_snapshot?.available_credits_at_request} available`
                        : r.pricing_snapshot?.outcome === "limit_exceeded"
                        ? "Category limit reached"
                        : "Flagged for review"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-secondary tnum">{hc(r.credits)} HC</p>
                    <p className="text-[10px] text-slate-400">co-pay {money(r.copay, r.currency)}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" className="h-9 bg-emerald-600 text-[11px] hover:bg-emerald-700" onClick={() => approve(r)}>
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve and reserve
                  </Button>
                  <Button size="sm" variant="outline" className="h-9 text-[11px] text-red-600" onClick={() => reject(r)}>
                    <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "transactions" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-4 py-2.5 font-semibold">Receipt</th>
                  <th className="px-4 py-2.5 font-semibold">Member</th>
                  <th className="px-4 py-2.5 font-semibold">Provider</th>
                  <th className="px-4 py-2.5 font-semibold">Credits</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3">
                      <p className="text-[11px] font-semibold text-secondary">{t.receipt_number}</p>
                      <p className="text-[10px] text-slate-500">{fmtDateTime(t.settled_at || t.created_date)}</p>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">{t.member_name}</td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">{t.provider_name}</td>
                    <td className="px-4 py-3 text-[11px] font-semibold text-secondary tnum">{hc(t.credits_consumed)} HC</td>
                    <td className="px-4 py-3"><StatusPill status={t.status} dot={false} /></td>
                    <td className="px-4 py-3 text-right">
                      {t.status === "settled" && (
                        <Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => reconcile(t)}>
                          <RefreshCw className="mr-1 h-3 w-3" /> Reconcile
                        </Button>
                      )}
                      {t.status === "reconciled" && (
                        <Button size="sm" variant="ghost" className="h-8 text-[11px] text-red-600" onClick={() => reverse(t)}>
                          Reverse
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {txs.length === 0 && <p className="px-4 py-6 text-center text-[12px] text-slate-500">No transactions yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}