import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, ShieldAlert, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDate, fmtDateTime, logEvent } from "@/lib/wb";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

export default function TransactionDetail() {
  const { id } = useParams();
  const { data: session } = useSession();
  const [disputing, setDisputing] = useState(false);

  const { data: tx, isLoading } = useQuery({
    queryKey: ["wb-tx", id],
    queryFn: async () => {
      const r = await base44.entities.Transaction.filter({ id }, { limit: 1 });
      return Array.isArray(r) ? r[0] : r?.items?.[0];
    },
    enabled: !!id,
  });

  if (isLoading) return <div className="py-16 text-center text-xs text-slate-400">Loading receipt…</div>;
  if (!tx) return <div className="py-16 text-center text-sm text-slate-500">This receipt could not be found.</div>;

  const snap = tx.pricing_snapshot || {};

  const dispute = async () => {
    setDisputing(true);
    await base44.entities.Transaction.update(tx.id, { status: "disputed" });
    await logEvent({
      actor: session?.user,
      action: "transaction.disputed",
      entity: "Transaction",
      entityId: tx.id,
      details: `${tx.receipt_number} disputed by member`,
      severity: "warning",
    });
    await base44.entities.SupportTicket.create({
      reference: `ST-${tx.reference}`,
      member_email: tx.member_email,
      member_name: tx.member_name,
      subject: `Query on receipt ${tx.receipt_number}`,
      message: "Member raised a query on this transaction from the receipt screen.",
      category: "transaction",
      status: "open",
    });
    toast({ title: "Query raised", description: "Wellbank operations will review this transaction." });
    setDisputing(false);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/app/transactions" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-secondary">
        <ArrowLeft className="h-3.5 w-3.5" /> All records
      </Link>

      <div className="wb-card overflow-hidden">
        <div className="wb-navy px-5 py-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Digital receipt</p>
              <p className="mt-2 font-heading text-xl font-extrabold text-white">{tx.service_label || tx.category}</p>
              <p className="mt-1 text-[12px] text-white/50">{tx.provider_name}</p>
            </div>
            <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/70">
              {tx.status}
            </span>
          </div>
          <div className="mt-5 flex items-end justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.1em] text-white/40">Credits used</p>
              <p className="font-heading text-3xl font-extrabold text-white tnum">{hc(tx.credits_consumed)} HC</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.1em] text-white/40">Co-payment</p>
              <p className="text-base font-semibold text-white tnum">{money(tx.copay_amount || 0, tx.currency)}</p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 px-5">
          <Row label="Receipt number" value={tx.receipt_number || "—"} mono />
          <Row label="Reference" value={tx.reference} mono />
          <Row label="Member" value={`${tx.member_name} · ${tx.member_code}`} />
          <Row label="Provider" value={tx.provider_name} />
          <Row label="Service" value={tx.category} />
          <Row label="Settled" value={fmtDateTime(tx.settled_at || tx.created_date)} />
          <Row label="Status" value={<StatusPill status={tx.status} />} />
        </div>

        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Pricing at time of service</p>
          <div className="mt-3 space-y-2 text-[12px]">
            <MiniRow label="Plan" value={`${snap.plan_name || "—"} · v${snap.plan_version || 1}`} />
            <MiniRow label="Rule applied" value={`${snap.rule?.credits ?? tx.credits_consumed} HC · co-pay ${money(snap.rule?.copay || 0)}`} />
            <MiniRow label="Credit value" value={`NLe ${snap.credit_value_nle || 1} per credit`} />
            <MiniRow label="Healthcare value" value={money(snap.healthcare_value || (tx.credits_consumed || 0) * (snap.credit_value_nle || 1))} />
            <MiniRow label="Computed" value={snap.computed_at ? fmtDate(snap.computed_at) : fmtDate(tx.created_date)} />
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
            This snapshot is stored with the transaction so later price or rule changes never alter this receipt.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" onClick={() => window.print()}>
          <Download className="mr-2 h-4 w-4" /> Print or save
        </Button>
        {tx.status !== "disputed" && tx.status !== "reversed" && (
          <Button variant="outline" className="h-11 text-red-600 hover:text-red-700" onClick={dispute} disabled={disputing}>
            <ShieldAlert className="mr-2 h-4 w-4" /> Raise a query
          </Button>
        )}
        {tx.status === "settled" && (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Credited to provider
          </span>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span className="text-[12px] text-slate-500">{label}</span>
      <span className={`text-right text-[12px] font-semibold text-secondary ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

function MiniRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-700 tnum">{value}</span>
    </div>
  );
}