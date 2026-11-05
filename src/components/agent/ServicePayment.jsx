import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { calculatePricing } from "@/lib/pricing";
import { usedCreditsInCategory, hc, money, fmtDate } from "@/lib/wb";
import { processServicePayment } from "@/lib/agentActions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

export default function ServicePayment({ agent, member, hpa, plan, available, onDone }) {
  const { data: session } = useSession();
  const [providerId, setProviderId] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const { data: providers = [] } = useQuery({
    queryKey: ["wb-agent-providers"],
    queryFn: async () => {
      const r = await base44.entities.Provider.filter({ status: "verified" }, { sort: "name", limit: 100 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: usedInCategory = 0 } = useQuery({
    queryKey: ["wb-used-cat", member.user_email, category],
    queryFn: () => usedCreditsInCategory(member.user_email, category),
    enabled: !!category,
  });

  const categories = (plan?.service_rules || []).map((r) => r.category);
  const provider = providers.find((p) => p.id === providerId) || null;

  const pricing = useMemo(
    () =>
      calculatePricing({
        plan,
        provider,
        category,
        availableCredits: available,
        usedInCategory,
        memberStatus: member.status,
        requestedAmount: 0,
      }),
    [plan, provider, category, available, usedInCategory, member.status]
  );

  const run = async () => {
    setBusy(true);
    try {
      const res = await processServicePayment({
        actor: session.user,
        agent,
        member,
        hpa,
        plan,
        provider,
        category,
        description: note,
        pricing,
      });
      setReceipt(res.receiptNumber);
      toast({ title: "Payment completed", description: `Receipt ${res.receiptNumber}` });
      await onDone?.();
    } catch (e) {
      toast({ title: "Payment failed", description: e.message || "Please try again." });
    } finally {
      setBusy(false);
    }
  };

  if (receipt) {
    return (
      <div className="wb-card space-y-3 p-5 text-center">
        <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
        <p className="font-heading text-base font-bold text-secondary">Payment completed</p>
        <p className="text-[12px] text-slate-500">
          Receipt {receipt} issued to {member.full_name}.
        </p>
        <Button variant="outline" className="h-10" onClick={() => setReceipt(null)}>
          Take another payment
        </Button>
      </div>
    );
  }

  return (
    <div className="wb-card space-y-4 p-5">
      {!plan || categories.length === 0 ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-amber-800">
          This member has no active plan with service rules, so nothing can be paid through their account.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600">Provider</Label>
          <Select value={providerId} onValueChange={setProviderId}>
            <SelectTrigger className="h-11">
              <SelectValue placeholder="Choose a provider" />
            </SelectTrigger>
            <SelectContent>
              {providers.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                  {p.city ? ` · ${p.city}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600">Service</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-11">
              <SelectValue placeholder="Choose a service" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs font-semibold text-slate-600">Note for the member (optional)</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-11" />
        </div>
      </div>

      {category && (
        <div className="rounded-xl bg-slate-50 p-4">
          <div className="space-y-2 text-[12px] text-slate-600">
            <div className="flex justify-between">
              <span>Health Credits used</span>
              <span className="font-semibold text-secondary tnum">{hc(pricing.credits)} HC</span>
            </div>
            <div className="flex justify-between">
              <span>Co-payment to collect</span>
              <span className="font-semibold text-secondary tnum">{money(pricing.copay, pricing.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span>Annual limit remaining</span>
              <span className="font-semibold text-secondary tnum">
                {pricing.limit ? `${hc(pricing.remainingLimit)} HC` : "No limit"}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <span>Bill value</span>
              <span className="font-semibold text-secondary tnum">
                {money(pricing.snapshot?.healthcare_value || 0, pricing.currency)}
              </span>
            </div>
          </div>
          {!pricing.covered && <p className="mt-3 text-[11.5px] leading-relaxed text-red-600">{pricing.reason}</p>}
          {pricing.covered && (
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Co-payment is collected in cash. The rest is settled from {member.full_name.split(" ")[0]}'s credits.
              {pricing.snapshot?.computed_at ? ` Quoted ${fmtDate(pricing.snapshot.computed_at)}.` : ""}
            </p>
          )}
        </div>
      )}

      <Button
        onClick={run}
        disabled={busy || !provider || !category || !pricing.covered}
        className="h-11 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]"
      >
        {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
        Process payment
      </Button>
    </div>
  );
}