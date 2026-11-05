import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Ban, Search, Building2, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, logEvent, notify, fmtDate } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";

export default function AdminMembers() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [tab, setTab] = useState("members");
  const [term, setTerm] = useState("");

  const { data: members = [] } = useQuery({
    queryKey: ["wb-admin-members"],
    queryFn: async () => {
      const r = await base44.entities.Member.list({ sort: "-created_date", limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: orgs = [] } = useQuery({
    queryKey: ["wb-admin-orgs"],
    queryFn: async () => {
      const r = await base44.entities.Organization.list({ sort: "-created_date", limit: 200 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-admin-plans"],
    queryFn: async () => {
      const r = await base44.entities.Plan.list({ sort: "-created_date", limit: 100 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const q = term.trim().toLowerCase();
  const filteredMembers = useMemo(
    () => members.filter((m) => !q || [m.full_name, m.user_email, m.member_code, m.org_name].join(" ").toLowerCase().includes(q)),
    [members, q]
  );

  const activate = async (member) => {
    const plan = plans.find((p) => p.id === member.plan_id) || plans.find((p) => p.status === "active");
    await base44.entities.Member.update(member.id, { status: "active", effective_date: new Date().toISOString() });

    const hres = await base44.entities.HealthPaymentAccount.filter({ member_email: member.user_email }, { limit: 1 });
    const hpa = Array.isArray(hres) ? hres[0] : hres?.items?.[0];
    const grant = plan ? Math.round((plan.credit_grant || 0) / 12) : 0;

    if (hpa) {
      await base44.entities.HealthPaymentAccount.update(hpa.id, {
        status: "active",
        activated_date: new Date().toISOString(),
        plan_id: plan?.id || hpa.plan_id,
        plan_name: plan?.name || hpa.plan_name,
        annual_grant: plan?.credit_grant || hpa.annual_grant,
      });
    } else if (plan) {
      await base44.entities.HealthPaymentAccount.create({
        account_number: member.member_code,
        member_id: member.id,
        member_email: member.user_email,
        member_name: member.full_name,
        member_code: member.member_code,
        plan_id: plan.id,
        plan_name: plan.name,
        plan_version: plan.version || 1,
        sponsor_type: member.funding_type === "member" ? "member" : "employer",
        sponsor_org_id: member.org_id || "",
        sponsor_org_name: member.org_name || "",
        status: "active",
        currency: plan.currency || "NLe",
        credit_value_nle: plan.credit_value_nle || 1,
        annual_grant: plan.credit_grant || 0,
        activated_date: new Date().toISOString(),
        next_contribution_amount: plan.monthly_price || 0,
        next_contribution_date: new Date(Date.now() + 2592000000).toISOString(),
      });
    }

    if (grant > 0) {
      await base44.entities.CreditLedger.create({
        hpa_id: hpa?.id || "",
        member_id: member.id,
        member_email: member.user_email,
        member_name: member.full_name,
        event: "grant",
        credits: grant,
        source: "activation",
        reference: member.member_code,
        note: `Activated on ${plan?.name || "plan"} — first monthly release`,
        actor_email: session.user.email,
        actor_role: "admin",
        rule_version: plan?.version || 1,
      });
    }

    await notify({
      email: member.user_email,
      title: "Your account is active",
      body: `${grant} Health Credits have been released. You can now use verified providers.`,
      type: "account",
      link: "/app",
    });
    await logEvent({
      actor: session.user,
      action: "member.activated",
      entity: "Member",
      entityId: member.id,
      details: `${member.full_name} activated with ${grant} HC`,
      severity: "warning",
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-members"] });
    toast({ title: "Member activated", description: `${grant} HC released.` });
  };

  const setStatus = async (member, status) => {
    await base44.entities.Member.update(member.id, { status });
    await logEvent({
      actor: session.user,
      action: `member.${status}`,
      entity: "Member",
      entityId: member.id,
      details: `${member.full_name} marked ${status}`,
      severity: status === "suspended" ? "warning" : "info",
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-members"] });
  };

  const verifyOrg = async (org) => {
    await base44.entities.Organization.update(org.id, { status: "active" });
    await notify({
      email: org.contact_email,
      title: "Organisation verified",
      body: `${org.name} is verified. You can now activate your people.`,
      type: "account",
      link: "/employer",
    });
    await logEvent({
      actor: session.user,
      action: "organisation.verified",
      entity: "Organization",
      entityId: org.id,
      details: `${org.name} verified`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-orgs"] });
    toast({ title: "Organisation verified" });
  };

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="People" title="Members & organisations" body="Activate eligible members and verify sponsoring organisations." />

      <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
        {[
          ["members", "Members", Users],
          ["orgs", "Organisations", Building2],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[12px] font-semibold transition ${
              tab === key ? "bg-white text-secondary shadow-sm" : "text-slate-500"
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === "members" && (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search members" className="h-11 pl-9" />
          </div>
          {filteredMembers.length === 0 ? (
            <EmptyState icon={Users} title="No members" body="Members appear here once they onboard or are imported by an employer." />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {filteredMembers.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-secondary">{m.full_name}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {m.member_code} · {m.plan_name || "no plan"}{m.org_name ? ` · ${m.org_name}` : ""} · {fmtDate(m.created_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={m.status} dot={false} />
                    {["pending", "invited"].includes(m.status) && (
                      <Button size="sm" className="h-8 bg-emerald-600 text-[11px] hover:bg-emerald-700" onClick={() => activate(m)}>
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Activate
                      </Button>
                    )}
                    {m.status === "active" && (
                      <Button size="sm" variant="outline" className="h-8 text-[11px] text-red-600" onClick={() => setStatus(m, "suspended")}>
                        <Ban className="mr-1 h-3 w-3" /> Suspend
                      </Button>
                    )}
                    {m.status === "suspended" && (
                      <Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => setStatus(m, "active")}>
                        Reinstate
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "orgs" && (
        <div className="space-y-3">
          {orgs.length === 0 && <EmptyState icon={Building2} title="No organisations" body="Sponsoring employers and institutions appear here." />}
          {orgs.map((o) => (
            <div key={o.id} className="wb-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-heading text-[14px] font-bold text-secondary">{o.name}</p>
                <p className="mt-0.5 text-[11px] capitalize text-slate-500">
                  {o.type} · {o.contact_email} · code {o.enrollment_code || "—"} · {o.plan_name || "no plan"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500 tnum">
                  {hc(members.filter((m) => m.org_id === o.id).length)} people
                </span>
                <StatusPill status={o.status} dot={false} />
                {o.status !== "active" && (
                  <Button size="sm" className="h-8 bg-emerald-600 text-[11px] hover:bg-emerald-700" onClick={() => verifyOrg(o)}>
                    Verify
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}