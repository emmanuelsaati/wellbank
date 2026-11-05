import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, ShieldCheck, ShieldOff, Clock, ScanLine } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { randomCode, groupCode, logEvent, fmtDateTime } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import QrCode from "@/components/QrCode";
import { Button } from "@/components/ui/button";

const TOKEN_TTL_MS = 3 * 60 * 1000;

export default function WellbankId() {
  const { data: session } = useSession();
  const member = session?.member;
  const email = session?.user?.email;
  const qc = useQueryClient();
  const [token, setToken] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  const { data: tokens = [] } = useQuery({
    queryKey: ["wb-tokens", email],
    queryFn: async () => {
      const r = await base44.entities.VerificationToken.filter({ member_email: email }, { sort: "-created_date", limit: 5 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!email,
  });

  useEffect(() => {
    const latest = tokens[0];
    if (latest && latest.status === "active" && new Date(latest.expires_at).getTime() > Date.now()) {
      setToken(latest);
    }
  }, [tokens]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const issue = async () => {
    setBusy(true);
    const active = tokens.filter((t) => t.status === "active");
    await Promise.all(active.map((t) => base44.entities.VerificationToken.update(t.id, { status: "revoked" })));
    const created = await base44.entities.VerificationToken.create({
      member_id: member?.id,
      member_email: email,
      member_name: member?.full_name,
      member_code: member?.member_code,
      token: randomCode(8),
      expires_at: new Date(Date.now() + TOKEN_TTL_MS).toISOString(),
      status: "active",
    });
    await logEvent({
      actor: session.user,
      action: "verification.token_issued",
      entity: "VerificationToken",
      entityId: created.id,
      details: "Member generated a Wellbank ID token",
    });
    setToken(created);
    qc.invalidateQueries({ queryKey: ["wb-tokens", email] });
    setBusy(false);
  };

  const revoke = async () => {
    if (!token) return;
    setBusy(true);
    await base44.entities.VerificationToken.update(token.id, { status: "revoked" });
    await logEvent({
      actor: session.user,
      action: "verification.token_revoked",
      entity: "VerificationToken",
      entityId: token.id,
      details: "Member revoked their Wellbank ID token",
      severity: "warning",
    });
    setToken(null);
    qc.invalidateQueries({ queryKey: ["wb-tokens", email] });
    setBusy(false);
  };

  const expired = token ? new Date(token.expires_at).getTime() < now : false;
  const secondsLeft = token ? Math.max(0, Math.floor((new Date(token.expires_at).getTime() - now) / 1000)) : 0;
  const state = !token ? "none" : token.status === "used" ? "used" : expired || token.status !== "active" ? "expired" : "active";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Identity"
        title="Your Wellbank ID"
        body="Show this at a verified facility. The code refreshes every three minutes and never contains medical details."
      />

      <div className="mx-auto max-w-md">
        <div className="wb-card overflow-hidden">
          <div className="wb-navy px-5 py-6 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">Wellbank member</p>
            <p className="mt-2 font-heading text-lg font-extrabold text-white">{member?.full_name}</p>
            <p className="mt-1 font-mono text-[11px] text-white/50">{member?.member_code}</p>
          </div>

          <div className="px-5 py-6">
            {state === "active" ? (
              <>
                <div className="flex justify-center">
                  <QrCode value={`WB|${token.token}`} size={200} />
                </div>
                <p className="mt-5 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Manual verification code
                </p>
                <p className="mt-1.5 text-center font-mono text-2xl font-bold tracking-[0.18em] text-secondary">
                  {groupCode(token.token)}
                </p>
                <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Expires in {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                </div>
                <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[11px] leading-relaxed text-emerald-800">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  Verification confirms your cover. Authorisation of a service is a separate step.
                </div>
              </>
            ) : (
              <div className="py-4 text-center">
                <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${state === "used" ? "bg-blue-50" : state === "expired" ? "bg-amber-50" : "bg-slate-100"}`}>
                  {state === "used" ? (
                    <ScanLine className="h-6 w-6 text-blue-600" />
                  ) : state === "expired" ? (
                    <Clock className="h-6 w-6 text-amber-600" />
                  ) : (
                    <ShieldOff className="h-6 w-6 text-slate-400" />
                  )}
                </span>
                <p className="mt-3 font-heading text-sm font-bold text-secondary">
                  {state === "used" ? "Code already used" : state === "expired" ? "Code expired" : "No active code"}
                </p>
                <p className="mx-auto mt-1.5 max-w-[16rem] text-[12px] leading-relaxed text-slate-500">
                  {state === "used"
                    ? "A provider verified you with this code. Generate a fresh one for your next visit."
                    : "Generate a fresh code when you arrive at the facility."}
                </p>
              </div>
            )}

            <div className="mt-5 flex gap-2">
              <Button onClick={issue} disabled={busy} className="h-12 flex-1 bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]">
                <RefreshCw className={`mr-2 h-4 w-4 ${busy ? "animate-spin" : ""}`} />
                {state === "active" ? "Refresh code" : "Generate code"}
              </Button>
              {state === "active" && (
                <Button variant="outline" onClick={revoke} disabled={busy} className="h-12">
                  Revoke
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[12px] font-bold text-secondary">Recent verification activity</p>
          {tokens.length === 0 ? (
            <p className="mt-1.5 text-[11px] text-slate-500">No codes generated yet.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {tokens.map((t) => (
                <div key={t.id} className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-slate-600">{groupCode(t.token)}</span>
                  <span className="text-slate-400">
                    {t.status} · {fmtDateTime(t.created_date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}