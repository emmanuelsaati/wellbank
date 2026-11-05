import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, HandCoins, ReceiptText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDateTime, downloadCsv } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AgentTransactions() {
  const { data: session } = useSession();
  const agent = session?.agent;
  const [type, setType] = useState("all");

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-agent-tx", agent?.user_email],
    queryFn: async () => {
      const r = await base44.entities.AgentTransaction.filter(
        { agent_email: agent.user_email },
        { sort: "-created_date", limit: 300 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!agent?.user_email,
  });

  const filtered = useMemo(
    () => (type === "all" ? txs : txs.filter((t) => t.type === type)),
    [txs, type]
  );

  const collected = filtered.filter((t) => t.type === "cash_in").reduce((s, t) => s + (t.amount || 0), 0);
  const cared = filtered.filter((t) => t.type === "service_payment").reduce((s, t) => s + (t.amount || 0), 0);

  const exportCsv = () =>
    downloadCsv(
      `wellbank-agent-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((t) => ({
        date: t.created_date,
        reference: t.reference,
        type: t.type,
        member: t.member_name,
        member_code: t.member_code,
        provider: t.provider_name || "",
        service: t.service_label || "",
        amount: t.amount || 0,
        credits: t.credits || 0,
        method: t.payment_method || "",
        status: t.status,
      }))
    );

  if (!agent) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Community agent" title="Set up your agent account" />
        <EmptyState
          icon={HandCoins}
          title="No agent account linked yet"
          body="Register as a community agent to start taking payments."
          action={
            <Link to="/onboarding">
              <Button className="bg-[#F337A8] hover:bg-[#d92a93]">Open setup</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Payments"
        title="Your payment log"
        body={`Every receipt recorded against agent code ${agent.agent_code}.`}
        action={
          <Button variant="outline" className="h-10" onClick={exportCsv} disabled={!filtered.length}>
            <Download className="mr-1.5 h-4 w-4" /> Export
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="wb-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">Cash received</p>
          <p className="mt-1 font-heading text-lg font-extrabold text-secondary tnum">{money(collected)}</p>
        </div>
        <div className="wb-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">Care paid</p>
          <p className="mt-1 font-heading text-lg font-extrabold text-secondary tnum">{money(cared)}</p>
        </div>
      </div>

      <Select value={type} onValueChange={setType}>
        <SelectTrigger className="h-11 w-full sm:w-[14rem]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All payments</SelectItem>
          <SelectItem value="cash_in">Cash received</SelectItem>
          <SelectItem value="service_payment">Care payments</SelectItem>
        </SelectContent>
      </Select>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No payments to show"
          body="Payments you take for members will appear here with their receipts."
          action={
            <Link to="/agent/pay">
              <Button className="bg-[#F337A8] hover:bg-[#d92a93]">Take a payment</Button>
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filtered.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-secondary">
                  {t.type === "cash_in" ? "Cash received" : t.service_label || "Care payment"} · {t.member_name}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {fmtDateTime(t.created_date)} · {t.reference}
                  {t.provider_name ? ` · ${t.provider_name}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[13px] font-semibold text-secondary tnum">{money(t.amount || 0)}</p>
                  <p className="text-[10px] text-slate-400 tnum">{t.credits ? `${hc(t.credits)} HC` : "—"}</p>
                </div>
                <StatusPill status={t.status} dot={false} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}