import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Users, Stethoscope, Building2, ReceiptText, ArrowRight, Wallet, ShieldAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { hc, money, fmtDate } from "@/lib/wb";
import { PageHeader, SectionHeading, EmptyState } from "@/components/PageBits";
import AccessManager from "@/components/admin/AccessManager";
import { useSession } from "@/hooks/useSession";
import MetricCard from "@/components/MetricCard";
import StatusPill from "@/components/StatusPill";

export default function AdminHome() {
  const { data: session } = useSession();
  const { data } = useQuery({
    queryKey: ["wb-admin-overview"],
    queryFn: async () => {
      const [members, providers, orgs, requests, txs, ledger, tickets] = await Promise.all([
        base44.entities.Member.list({ sort: "-created_date", limit: 300 }).then((r) => (Array.isArray(r) ? r : r?.items || [])),
        base44.entities.Provider.list({ sort: "-created_date", limit: 200 }).then((r) => (Array.isArray(r) ? r : r?.items || [])),
        base44.entities.Organization.list({ sort: "-created_date", limit: 200 }).then((r) => (Array.isArray(r) ? r : r?.items || [])),
        base44.entities.ServiceRequest.list({ sort: "-created_date", limit: 300 }).then((r) => (Array.isArray(r) ? r : r?.items || [])),
        base44.entities.Transaction.list({ sort: "-created_date", limit: 300 }).then((r) => (Array.isArray(r) ? r : r?.items || [])),
        base44.entities.CreditLedger.aggregate({ query: {}, groupBy: "event", sum: ["credits"] }),
        base44.entities.SupportTicket.list({ sort: "-created_date", limit: 100 }).then((r) => (Array.isArray(r) ? r : r?.items || [])),
      ]);
      return { members, providers, orgs, requests, txs, ledger, tickets };
    },
    refetchInterval: 60000,
  });

  const members = data?.members || [];
  const providers = data?.providers || [];
  const orgs = data?.orgs || [];
  const requests = data?.requests || [];
  const txs = data?.txs || [];
  const tickets = data?.tickets || [];
  const totals = { grant: 0, consume: 0, reserve: 0 };
  (Array.isArray(data?.ledger) ? data.ledger : data?.ledger?.items || []).forEach((r) => {
    if (r.event in totals) totals[r.event] = Number(r.sum_credits) || 0;
  });

  const pendingMembers = members.filter((m) => ["pending", "invited"].includes(m.status));
  const pendingProviders = providers.filter((p) => p.status === "pending");
  const pendingOrgs = orgs.filter((o) => o.status === "pending");
  const openTickets = tickets.filter((t) => t.status !== "resolved");
  const unreconciled = txs.filter((t) => t.status === "settled");
  const pendingAuth = requests.filter((r) => r.status === "requested");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations console"
        title="Programme overview"
        body="Verification, authorisations, credit issuance and reconciliation across the network."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Active members" value={members.filter((m) => m.status === "active").length} hint={`${members.length} total enrolled`} tone="navy" />
        <MetricCard label="Verified providers" value={providers.filter((p) => p.status === "verified").length} hint={`${providers.length} in network`} />
        <MetricCard label="Credits issued" value={`${hc(totals.grant)} HC`} hint="All time grants" />
        <MetricCard label="Credits used" value={`${hc(totals.consume)} HC`} hint="Consumed against care" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Queue
          icon={Users}
          title="Members awaiting activation"
          items={pendingMembers.slice(0, 5).map((m) => ({ id: m.id, title: m.full_name, meta: `${m.plan_name || "No plan"} · ${fmtDate(m.created_date)}`, status: m.status }))}
          to="/admin/members"
          empty="No members waiting."
        />
        <Queue
          icon={Stethoscope}
          title="Providers awaiting verification"
          items={pendingProviders.slice(0, 5).map((p) => ({ id: p.id, title: p.name, meta: `${p.type} · ${p.city || "—"}`, status: p.status }))}
          to="/admin/providers"
          empty="No providers waiting."
        />
        <Queue
          icon={Building2}
          title="Organisations to verify"
          items={pendingOrgs.slice(0, 5).map((o) => ({ id: o.id, title: o.name, meta: `${o.type} · code ${o.enrollment_code || "—"}`, status: o.status }))}
          to="/admin/members"
          empty="No organisations waiting."
        />
        <Queue
          icon={ShieldAlert}
          title="Authorisations needing review"
          items={pendingAuth.slice(0, 5).map((r) => ({ id: r.id, title: `${r.member_name} · ${r.category}`, meta: `${r.provider_name} · ${hc(r.credits)} HC`, status: r.status }))}
          to="/admin/transactions"
          empty="Nothing to review."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="wb-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">To reconcile</p>
          <p className="mt-1.5 font-heading text-2xl font-extrabold text-secondary tnum">{unreconciled.length}</p>
          <Link to="/admin/transactions" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#b10076]">
            Open ledger <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="wb-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">Support open</p>
          <p className="mt-1.5 font-heading text-2xl font-extrabold text-secondary tnum">{openTickets.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">Member requests</p>
        </div>
        <div className="wb-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">Settled value</p>
          <p className="mt-1.5 font-heading text-2xl font-extrabold text-secondary tnum">
            {money(txs.reduce((s, t) => s + (t.total_value || 0), 0))}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">{txs.length} transactions</p>
        </div>
      </div>

      <div className="space-y-3">
        <SectionHeading title="General dashboard access" body="Change your own access and everyone else's in one place." />
        <AccessManager actor={session?.user} />
      </div>
    </div>
  );
}

function Queue({ icon: Icon, title, items, to, empty }) {
  return (
    <div className="wb-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-slate-400" />
          <p className="text-[12px] font-bold text-secondary">{title}</p>
        </div>
        <Link to={to} className="text-[11px] font-semibold text-[#b10076]">Open</Link>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-[11px] text-slate-500">{empty}</p>
      ) : (
        <div className="divide-y divide-slate-50">
          {items.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-secondary">{i.title}</p>
                <p className="truncate text-[10px] text-slate-500">{i.meta}</p>
              </div>
              <StatusPill status={i.status} dot={false} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}