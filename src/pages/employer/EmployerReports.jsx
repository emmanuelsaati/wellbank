import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileBarChart } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDate, downloadCsv } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import { Button } from "@/components/ui/button";

export default function EmployerReports() {
  const { data: session } = useSession();
  const org = session?.org;

  const { data: members = [] } = useQuery({
    queryKey: ["wb-org-members", org?.id],
    queryFn: async () => {
      const r = await base44.entities.Member.filter({ org_id: org.id }, { limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!org?.id,
  });

  const emails = members.map((m) => m.user_email);

  const { data: txs = [] } = useQuery({
    queryKey: ["wb-org-tx", emails.join(",")],
    queryFn: async () => {
      if (!emails.length) return [];
      const r = await base44.entities.Transaction.filter({ member_email: { $in: emails } }, { limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: emails.length > 0,
  });

  const byCategory = useMemo(() => {
    const map = {};
    txs.forEach((t) => {
      const key = t.category || "Other";
      if (!map[key]) map[key] = { category: key, visits: 0, credits: 0, value: 0 };
      map[key].visits += 1;
      map[key].credits += t.credits_consumed || 0;
      map[key].value += t.total_value || 0;
    });
    return Object.values(map).sort((a, b) => b.credits - a.credits);
  }, [txs]);

  const totalCredits = txs.reduce((s, t) => s + (t.credits_consumed || 0), 0);
  const totalValue = txs.reduce((s, t) => s + (t.total_value || 0), 0);
  const activeMembers = members.filter((m) => m.status === "active");
  const utilisation = activeMembers.length
    ? Math.round((txs.length / activeMembers.length) * 100)
    : 0;

  const exportReport = () =>
    downloadCsv(
      `wellbank-utilisation-${org.name.replace(/\s+/g, "-").toLowerCase()}.csv`,
      byCategory.map((c) => ({
        category: c.category,
        visits: c.visits,
        credits_used: c.credits,
        healthcare_value_nle: c.value,
      }))
    );

  if (!org) return <EmptyState title="No organisation linked" body="Complete your organisation setup first." />;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reports"
        title="Aggregate utilisation"
        body="De-identified, aggregate reporting only — never individual medical details."
        action={
          <Button variant="outline" className="h-10" onClick={exportReport} disabled={!byCategory.length}>
            <Download className="mr-1.5 h-4 w-4" /> Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Active people", String(activeMembers.length)],
          ["Visits recorded", String(txs.length)],
          ["Credits used", `${hc(totalCredits)} HC`],
          ["Healthcare value", money(totalValue)],
        ].map(([label, value]) => (
          <div key={label} className="wb-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">{label}</p>
            <p className="mt-1.5 font-heading text-lg font-extrabold text-secondary tnum">{value}</p>
          </div>
        ))}
      </div>

      <div className="wb-card p-5">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-bold text-secondary">Visits per 100 people</p>
          <span className="font-heading text-lg font-extrabold text-[#b10076] tnum">{utilisation}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-[#F337A8]" style={{ width: `${Math.min(100, utilisation)}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Reported as a rate, so no individual's usage can be inferred.
        </p>
      </div>

      {byCategory.length === 0 ? (
        <EmptyState
          icon={FileBarChart}
          title="No utilisation recorded yet"
          body="Once your people start using verified providers, aggregate figures appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-[0.1em] text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Service category</th>
                <th className="px-4 py-2.5 font-semibold">Visits</th>
                <th className="px-4 py-2.5 font-semibold">Credits</th>
                <th className="px-4 py-2.5 font-semibold">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {byCategory.map((c) => (
                <tr key={c.category}>
                  <td className="px-4 py-3 text-[12px] font-medium text-secondary">{c.category}</td>
                  <td className="px-4 py-3 text-[12px] text-slate-600 tnum">{c.visits}</td>
                  <td className="px-4 py-3 text-[12px] text-slate-600 tnum">{hc(c.credits)} HC</td>
                  <td className="px-4 py-3 text-[12px] text-slate-600 tnum">{money(c.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <p className="text-[12px] font-bold text-secondary">Recent settled visits</p>
        <div className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {txs.slice(0, 8).map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[12px] text-secondary">{t.category}</p>
                <p className="text-[10px] text-slate-500">{fmtDate(t.settled_at || t.created_date)}</p>
              </div>
              <span className="text-[11px] text-slate-600 tnum">{hc(t.credits_consumed)} HC</span>
            </div>
          ))}
          {txs.length === 0 && <p className="px-4 py-5 text-center text-[11px] text-slate-500">Nothing settled yet.</p>}
        </div>
      </div>
    </div>
  );
}