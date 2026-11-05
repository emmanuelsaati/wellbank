import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ListChecks, CheckCircle2, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { hc, money, fmtDate } from "@/lib/wb";
import { completeService, rejectRequest } from "@/lib/serviceActions";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { Input } from "@/components/ui/input";

export default function ProviderRequests() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState(null);
  const [reason, setReason] = useState("");

  const { data: requests = [] } = useQuery({
    queryKey: ["wb-provider-requests-all", session?.user?.email],
    queryFn: async () => {
      const r = await base44.entities.ServiceRequest.filter(
        { provider_email: session.user.email },
        { sort: "-created_date", limit: 60 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!session?.user?.email,
  });

  const open = requests.filter((r) => ["approved", "requested"].includes(r.status));
  const done = requests.filter((r) => ["completed", "rejected", "cancelled"].includes(r.status));

  const complete = async (req) => {
    setBusyId(req.id);
    await completeService({ actor: session.user, request: req });
    await qc.invalidateQueries();
    setBusyId(null);
    toast({ title: "Service completed", description: "A digital receipt has been issued to the member." });
  };

  const reject = async (req) => {
    setBusyId(req.id);
    await rejectRequest({ actor: session.user, request: req, reason: reason || "Not provided at this facility" });
    await qc.invalidateQueries();
    setBusyId(null);
    setReason("");
    toast({ title: "Request rejected", description: "Any reserved credits were released." });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Service requests"
        title="Authorisations to fulfil"
        body="Complete the service only once care has been delivered. That is when credits are consumed."
      />

      <div>
        <h2 className="text-[13px] font-bold text-secondary">Open ({open.length})</h2>
        <div className="mt-3 space-y-3">
          {open.length === 0 ? (
            <EmptyState icon={ListChecks} title="No open authorisations" body="Verify a member to start a new service request." />
          ) : (
            open.map((r) => (
              <div key={r.id} className="wb-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-secondary">{r.member_name} · {r.member_code}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {r.category} · {r.reference} {r.authorization_code ? `· ${r.authorization_code}` : ""}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Requested {fmtDate(r.created_date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-secondary tnum">{hc(r.credits)} HC</p>
                    <p className="text-[10px] text-slate-400">co-pay {money(r.copay, r.currency)}</p>
                    <StatusPill status={r.status} dot={false} className="mt-1" />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    onClick={() => complete(r)}
                    disabled={busyId === r.id || r.status !== "approved"}
                    className="h-10 bg-[#F337A8] text-[12px] font-semibold hover:bg-[#d92a93]"
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Complete service
                  </Button>
                  <Input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason if rejecting"
                    className="h-10 max-w-[14rem] text-[12px]"
                  />
                  <Button
                    variant="outline"
                    onClick={() => reject(r)}
                    disabled={busyId === r.id}
                    className="h-10 text-[12px] text-red-600 hover:text-red-700"
                  >
                    <XCircle className="mr-1.5 h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
                {r.status === "requested" && (
                  <p className="mt-2 text-[11px] text-amber-700">
                    This request is awaiting Wellbank authorisation and cannot be completed yet.
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <h2 className="text-[13px] font-bold text-secondary">History</h2>
        <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {done.length === 0 ? (
            <p className="px-4 py-6 text-center text-[12px] text-slate-500">No completed services yet.</p>
          ) : (
            done.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-secondary">{r.member_name} · {r.category}</p>
                  <p className="text-[11px] text-slate-500">{r.reference} · {fmtDate(r.completed_at || r.created_date)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[12px] font-semibold text-secondary tnum">{hc(r.credits)} HC</span>
                  <StatusPill status={r.status} dot={false} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}