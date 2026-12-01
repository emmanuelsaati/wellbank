import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Search, ShieldCheck, UserRound, Loader2, HandCoins, Wallet } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession, SESSION_KEY } from "@/hooks/useSession";
import { first, ledgerSummary, hc } from "@/lib/wb";
import { normalizePhone, phoneTail, phoneMatches } from "@/lib/phone";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import ServicePayment from "@/components/agent/ServicePayment";
import CashCollection from "@/components/agent/CashCollection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function AgentPay() {
  const { data: session } = useSession();
  const agent = session?.agent;
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "collect" ? "collect" : "care";

  const [code, setCode] = useState("");
  const [found, setFound] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const verify = async () => {
    const q = code.trim();
    if (!q) return;
    setBusy(true);
    setError("");
    try {
      let m = null;
      if (q.includes("@")) {
        m = first(await base44.entities.Member.filter({ user_email: q.toLowerCase() }, { limit: 1 }));
      } else if (q.replace(/\D/g, "").length >= 7) {
        const target = normalizePhone(q);
        m = first(await base44.entities.Member.filter({ phone_normalized: target }, { limit: 1 }));
        if (!m) {
          // Older records only hold the number as it was typed.
          const loose = await base44.entities.Member.filter({ phone: { $regex: phoneTail(q) } }, { limit: 10 });
          m = (Array.isArray(loose) ? loose : loose?.items || []).find((row) =>
            phoneMatches(row.phone, target)
          ) || null;
        }
      } else {
        m = first(await base44.entities.Member.filter({ member_code: q.toUpperCase() }, { limit: 1 }));
      }
      if (!m) {
        setFound(null);
        setError("No member found with that Wellbank ID, email or phone number. Check it and try again.");
        return;
      }
      const hpa = first(
        await base44.entities.HealthPaymentAccount.filter({ member_email: m.user_email }, { limit: 1 })
      );
      const plan = m.plan_id
        ? first(await base44.entities.Plan.filter({ id: m.plan_id }, { limit: 1 }))
        : null;
      const summary = await ledgerSummary(m.user_email).catch(() => null);
      setFound({ member: m, hpa, plan, available: summary?.available || 0 });
    } catch (e) {
      setError(e.message || "Could not verify this member right now.");
      setFound(null);
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: SESSION_KEY });
    await verify();
  };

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
        eyebrow="Take payment"
        title="Payment point"
        body="Verify a member, then either collect cash for their account or pay a provider for their care."
      />

      <div className="wb-card p-4 sm:p-5">
        <p className="text-[12.5px] font-semibold text-secondary">Find the member</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Enter their Wellbank ID (HPA-SL-…), email address or mobile number.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && verify()}
              placeholder="HPA-SL-XXXXXX, email or 076 123 456"
              className="h-11 pl-9 uppercase"
            />
          </div>
          <Button
            onClick={verify}
            disabled={busy || !code.trim()}
            className="h-11 bg-[#F337A8] px-6 hover:bg-[#d92a93]"
          >
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Verify member
          </Button>
        </div>
        {error && <p className="mt-3 text-[11.5px] text-red-600">{error}</p>}
      </div>

      {found && (
        <>
          <div className="wb-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FCE8F4]">
                  <UserRound className="h-5 w-5 text-[#b10076]" />
                </span>
                <div>
                  <p className="text-[14px] font-bold text-secondary">{found.member.full_name}</p>
                  <p className="text-[11px] text-slate-500">
                    {found.member.member_code} · {found.plan?.name || "No plan"}
                    {found.member.org_name ? ` · ${found.member.org_name}` : ""}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <StatusPill status={found.member.status} dot={false} />
                    <span className="text-[11px] font-semibold text-secondary tnum">
                      {hc(found.available)} HC available
                    </span>
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                className="h-9"
                onClick={() => {
                  setFound(null);
                  setCode("");
                }}
              >
                Change member
              </Button>
            </div>
          </div>

          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            {[
              { id: "care", label: "Pay for care", icon: Wallet },
              { id: "collect", label: "Receive cash", icon: HandCoins },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setParams(t.id === "collect" ? { tab: "collect" } : {})}
                className={cn(
                  "flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold transition",
                  tab === t.id ? "bg-white text-secondary shadow-sm" : "text-slate-500"
                )}
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            ))}
          </div>

          {tab === "care" ? (
            <ServicePayment
              key={`care-${found.member.id}`}
              agent={agent}
              member={found.member}
              hpa={found.hpa}
              plan={found.plan}
              available={found.available}
              onDone={refresh}
            />
          ) : (
            <CashCollection
              key={`cash-${found.member.id}`}
              agent={agent}
              member={found.member}
              hpa={found.hpa}
              plan={found.plan}
              onDone={refresh}
            />
          )}
        </>
      )}

      {!found && (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          Payments are recorded against your agent code {agent.agent_code}, so every receipt is traceable to the
          member's own Health Payment Account.
        </div>
      )}
    </div>
  );
}