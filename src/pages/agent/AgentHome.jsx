import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HandCoins, Wallet, ReceiptText, ArrowRight, ShieldAlert, Users, Plus, ArrowDownToLine, UserPlus } from "lucide-react";
import MobileMoneyDialog from "@/components/money/MobileMoneyDialog";
import PayoutDialog from "@/components/money/PayoutDialog";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDateTime } from "@/lib/wb";
import { PageHeader, EmptyState, SectionHeading } from "@/components/PageBits";
import MetricCard from "@/components/MetricCard";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";

export default function AgentHome() {
  const { data: session } = useSession();
  const agent = session?.agent;
  const queryClient = useQueryClient();
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);

  // Reconcile mobile money payments and payouts that finished while away.
  useEffect(() => {
    if (!agent?.user_email) return;
    base44.functions
      .invoke("monime", { action: "refreshPending" })
      .then(() => queryClient.invalidateQueries())
      .catch(() => {});
  }, [agent?.user_email]);

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-agent-tx", agent?.user_email],
    queryFn: async () => {
      const r = await base44.entities.AgentTransaction.filter(
        { agent_email: agent.user_email },
        { sort: "-created_date", limit: 200 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!agent?.user_email,
  });

  if (!agent) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Community agent" title="Set up your agent account" />
        <EmptyState
          icon={HandCoins}
          title="No agent account linked yet"
          body="Register as a community agent so you can collect payments and pay for members."
          action={
            <Link to="/onboarding">
              <Button className="bg-[#F337A8] hover:bg-[#d92a93]">Open setup</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const month = new Date().toISOString().slice(0, 7);
  const thisMonth = txs.filter((t) => (t.created_date || "").slice(0, 7) === month);
  const collectedMonth = thisMonth.filter((t) => t.type === "cash_in").reduce((s, t) => s + (t.amount || 0), 0);
  const caredMonth = thisMonth
    .filter((t) => t.type === "service_payment")
    .reduce((s, t) => s + (t.amount || 0), 0);
  const commission = (collectedMonth * (Number(agent.commission_pct) || 0)) / 100;
  const people = new Set(txs.map((t) => t.member_email)).size;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community agent portal"
        title={agent.full_name}
        body={`${agent.community || "Community agent"} · ${agent.city || agent.region || "Sierra Leone"} · ${agent.agent_code || "—"}`}
        action={<StatusPill status={agent.status} />}
      />

      {agent.status === "suspended" && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p className="text-[12px] leading-relaxed text-red-900">
            Your agent account is suspended. Contact Wellbank support before taking more payments.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Float balance" value={money(agent.float_balance || 0)} hint="Cash held on Wellbank" tone="navy" />
        <MetricCard label="Collected this month" value={money(collectedMonth)} hint={`${thisMonth.filter((t) => t.type === "cash_in").length} receipts`} />
        <MetricCard label="Care paid this month" value={money(caredMonth)} hint={`${thisMonth.filter((t) => t.type === "service_payment").length} members served`} />
        <MetricCard label="Commission" value={money(commission)} hint={`${agent.commission_pct || 0}% of collections`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="wb-card p-5">
          <SectionHeading
            title="Take a payment"
            body="Look up a member by their Wellbank code, email or phone number, then collect cash or pay a provider for them."
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link
              to="/agent/register"
              className="rounded-lg border border-slate-200 px-4 py-3 transition hover:border-[#F337A8] sm:col-span-2"
            >
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-secondary">
                <UserPlus className="h-3.5 w-3.5 text-[#b10076]" /> Register a member with no email
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Name, number and password. They sign in with the number.
              </p>
            </Link>
            <Link
              to="/agent/pay"
              className="rounded-lg border border-slate-200 px-4 py-3 transition hover:border-[#F337A8]"
            >
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-secondary">
                <Wallet className="h-3.5 w-3.5 text-[#b10076]" /> Pay for a member
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Verify cover and settle a provider</p>
            </Link>
            <Link
              to="/agent/pay?tab=collect"
              className="rounded-lg border border-slate-200 px-4 py-3 transition hover:border-[#F337A8]"
            >
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-secondary">
                <HandCoins className="h-3.5 w-3.5 text-[#b10076]" /> Receive cash
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Top up a member's credits</p>
            </Link>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-[11.5px] text-slate-600">
            <span className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 text-slate-400" /> People you've served
            </span>
            <span className="font-semibold text-secondary tnum">{people}</span>
          </div>
        </div>

        <div className="wb-card p-5">
          <p className="text-[13px] font-bold text-secondary">Today at a glance</p>
          <div className="mt-3 space-y-2 text-[12px] text-slate-600">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Payments received</span>
              <span className="font-semibold tnum">{money(agent.total_collected || 0)}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Care paid out</span>
              <span className="font-semibold tnum">{money(agent.total_processed || 0)}</span>
            </div>
            <div className="flex justify-between">
              <span>Credits handled</span>
              <span className="font-semibold tnum">{hc(txs.reduce((s, t) => s + (t.credits || 0), 0))} HC</span>
            </div>
          </div>
          <Link
            to="/agent/transactions"
            className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-[#b10076]"
          >
            All payments <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="wb-card p-5">
        <SectionHeading
          title="Mobile money"
          body="Top up your float with Orange Money or Africell Money, or send your balance to a wallet or bank account."
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setTopUpOpen(true)} className="bg-[#F337A8] hover:bg-[#d92a93]">
            <Plus className="h-4 w-4" /> Top up float
          </Button>
          <Button variant="outline" onClick={() => setPayoutOpen(true)}>
            <ArrowDownToLine className="h-4 w-4" /> Withdraw
          </Button>
        </div>
        <MobileMoneyDialog
          open={topUpOpen}
          onOpenChange={setTopUpOpen}
          purpose="agent_float"
          onPaid={() => queryClient.invalidateQueries()}
        />
        <PayoutDialog
          open={payoutOpen}
          onOpenChange={setPayoutOpen}
          floatBalance={agent.float_balance || 0}
          onSent={() => queryClient.invalidateQueries()}
        />
      </div>

      <div>
        <SectionHeading title="Recent activity" />
        <div className="mt-3">
          {txs.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No payments yet"
              body="Once you receive cash or pay a provider for a member, it will appear here."
              action={
                <Link to="/agent/pay">
                  <Button className="bg-[#F337A8] hover:bg-[#d92a93]">Take a payment</Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {txs.slice(0, 6).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">
                      {t.type === "cash_in" ? "Cash received" : t.service_label || "Care payment"} · {t.member_name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {fmtDateTime(t.created_date)} · {t.reference}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-secondary tnum">{money(t.amount || 0)}</p>
                    <p className="text-[10px] text-slate-400 tnum">
                      {t.credits ? `${hc(t.credits)} HC` : t.payment_method || ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}