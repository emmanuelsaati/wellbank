import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, CalendarPlus, Check, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { money, hc, fmtDate, makeReference, logEvent, notify, downloadCsv } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

export default function EmployerContributions() {
  const { data: session } = useSession();
  const org = session?.org;
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const { data: members = [] } = useQuery({
    queryKey: ["wb-org-members", org?.id],
    queryFn: async () => {
      const r = await base44.entities.Member.filter({ org_id: org.id }, { limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!org?.id,
  });

  const { data: contributions = [] } = useQuery({
    queryKey: ["wb-org-contributions", org?.id],
    queryFn: async () => {
      const r = await base44.entities.Contribution.filter({ org_id: org.id }, { sort: "-created_date", limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!org?.id,
  });

  const { data: plan } = useQuery({
    queryKey: ["wb-plan", org?.plan_id],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter({ id: org.plan_id }, { limit: 1 });
      return Array.isArray(r) ? r[0] : r?.items?.[0];
    },
    enabled: !!org?.plan_id,
  });

  const period = new Date().toISOString().slice(0, 7);
  const existing = contributions.filter((c) => c.period === period);
  const activeMembers = members.filter((m) => ["active", "pending"].includes(m.status));
  const creditsPerMember = plan ? Math.round((plan.credit_grant || 0) / 12) : 0;

  const generate = async () => {
    setBusy(true);
    const toCreate = activeMembers
      .filter((m) => !existing.some((c) => c.member_email === m.user_email))
      .map((m) => ({
        reference: makeReference("CN"),
        member_id: m.id,
        member_email: m.user_email,
        member_name: m.full_name,
        org_id: org.id,
        org_name: org.name,
        org_email: org.contact_email,
        plan_id: org.plan_id,
        plan_name: org.plan_name,
        amount: org.per_member_contribution || plan?.monthly_price || 0,
        currency: plan?.currency || "NLe",
        period,
        type: "employer",
        status: "pending",
        due_date: new Date(new Date().getFullYear(), new Date().getMonth(), 28).toISOString(),
        method: "bank_transfer",
        credits_released: creditsPerMember,
      }));
    if (toCreate.length) await base44.entities.Contribution.bulkCreate(toCreate);
    await logEvent({
      actor: session.user,
      action: "contributions.scheduled",
      entity: "Organization",
      entityId: org.id,
      details: `${toCreate.length} contributions scheduled for ${period}`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-org-contributions", org.id] });
    setBusy(false);
    toast({ title: "Schedule created", description: `${toCreate.length} contributions for ${period}.` });
  };

  const markReceived = async (c) => {
    await base44.entities.Contribution.update(c.id, {
      status: "received",
      paid_date: new Date().toISOString(),
    });
    if (c.credits_released) {
      await base44.entities.CreditLedger.create({
        hpa_id: "",
        member_id: c.member_id,
        member_email: c.member_email,
        member_name: c.member_name,
        event: "grant",
        credits: c.credits_released,
        source: `contribution ${c.period}`,
        reference: c.reference,
        note: `Monthly release funded by ${org.name}`,
        actor_email: session.user.email,
        actor_role: "employer",
      });
    }
    await notify({
      email: c.member_email,
      title: "Contribution received",
      body: `${org.name}'s contribution for ${c.period} was received. ${c.credits_released || 0} Health Credits released.`,
      type: "contribution",
      link: "/app/credits",
    });
    await logEvent({
      actor: session.user,
      action: "contribution.received",
      entity: "Contribution",
      entityId: c.id,
      details: `${c.member_name} · ${money(c.amount, c.currency)} · ${c.period}`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-org-contributions", org.id] });
    toast({ title: "Marked received", description: "Credits released to the member." });
  };

  const exportCsv = () =>
    downloadCsv(
      `wellbank-contributions-${org.name.replace(/\s+/g, "-").toLowerCase()}.csv`,
      contributions.map((c) => ({
        reference: c.reference,
        member: c.member_name,
        email: c.member_email,
        period: c.period,
        amount: c.amount,
        currency: c.currency,
        status: c.status,
        due_date: fmtDate(c.due_date),
        paid_date: fmtDate(c.paid_date),
        credits_released: c.credits_released,
      }))
    );

  if (!org) return <EmptyState title="No organisation linked" body="Complete your organisation setup first." />;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Contributions"
        title="Funding schedule"
        body="Record what your organisation has paid. Receiving a contribution releases that month's credits."
        action={
          <div className="flex gap-2">
            <Button variant="outline" className="h-10" onClick={exportCsv} disabled={!contributions.length}>
              <Download className="mr-1.5 h-4 w-4" /> Export
            </Button>
            <Button onClick={generate} disabled={busy} className="h-10 bg-[#F337A8] hover:bg-[#d92a93]">
              <CalendarPlus className="mr-1.5 h-4 w-4" /> Schedule {period}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Per member", money(org.per_member_contribution || 0)],
          ["Eligible people", String(activeMembers.length)],
          ["Scheduled this month", String(existing.length)],
          ["Credits per person", `${hc(creditsPerMember)} HC`],
        ].map(([label, value]) => (
          <div key={label} className="wb-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">{label}</p>
            <p className="mt-1.5 font-heading text-lg font-extrabold text-secondary tnum">{value}</p>
          </div>
        ))}
      </div>

      {contributions.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="No contributions recorded"
          body="Schedule this month to create contribution records for your eligible people."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-4 py-2.5 font-semibold">Member</th>
                  <th className="px-4 py-2.5 font-semibold">Period</th>
                  <th className="px-4 py-2.5 font-semibold">Amount</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {contributions.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="text-[12px] font-semibold text-secondary">{c.member_name}</p>
                      <p className="text-[10px] text-slate-500">{c.member_email}</p>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-slate-600">{c.period}</td>
                    <td className="px-4 py-3 text-[12px] font-semibold text-secondary tnum">{money(c.amount, c.currency)}</td>
                    <td className="px-4 py-3"><StatusPill status={c.status} dot={false} /></td>
                    <td className="px-4 py-3 text-right">
                      {c.status === "pending" && (
                        <Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => markReceived(c)}>
                          <Check className="mr-1 h-3 w-3" /> Mark received
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}