import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { money, planCycle, cycleLabel } from "@/lib/wb";
import { LOGO_URL } from "@/lib/brand";

const PENDING = ["pending", "processing"];
const DEAD = ["failed", "expired", "cancelled"];

export default function PlanPaymentDialog({ open, onOpenChange, plan, familyMember, cycle: chosenCycle, onPaid }) {
  const [payment, setPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { amount, cycle } = planCycle(plan, chosenCycle);
  const feePct = Number(plan?.transaction_fee_pct ?? 10);
  const fee = Math.round(amount * feePct) / 100;
  const total = amount + fee;
  const split = `${Number(plan?.benefit_split_pct ?? 60)}% care / ${Number(plan?.emergency_split_pct ?? 40)}% emergency`;

  useEffect(() => {
    if (open) return;
    setPayment(null);
    setError("");
    setBusy(false);
  }, [open]);

  const check = async (id) => {
    const target = id || payment?.id;
    if (!target) return;
    try {
      const res = await base44.functions.invoke("monime", { action: "refresh", id: target });
      const next = res.data?.payment;
      if (next) {
        setPayment(next);
        if (next.status === "completed") onPaid?.(next);
      }
    } catch (e) {
      setError(e?.response?.data?.error || "Could not check the payment yet.");
    }
  };

  useEffect(() => {
    if (!payment || !PENDING.includes(payment.status)) return;
    const timer = setInterval(() => check(payment.id), 6000);
    return () => clearInterval(timer);
  }, [payment?.id, payment?.status]);

  const start = async () => {
    if (!plan?.id) return;
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("monime", {
        action: "createCollection",
        purpose: "plan_payment",
        planId: plan.id,
        cycle,
        familyMemberId: familyMember?.id || "",
      });
      if (res.data?.error) setError(res.data.error);
      else setPayment(res.data.payment);
    } catch (e) {
      setError(e?.response?.data?.error || "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          setPayment(null);
          setError("");
        }
        onOpenChange(value);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <img src={LOGO_URL} alt="Wellbank" className="h-7 w-auto" draggable={false} />
        <DialogHeader>
          <DialogTitle>{familyMember ? `Cover for ${familyMember.full_name}` : `Pay for ${plan?.name || "plan"}`}</DialogTitle>
          <DialogDescription>
            {familyMember
              ? "Their cover starts as soon as Monime confirms this payment."
              : "Your plan changes only after Monime confirms this payment."}
          </DialogDescription>
        </DialogHeader>

        {!payment && (
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-xl bg-slate-50 px-4 py-3 text-[12px] text-slate-600">
              <div className="flex justify-between">
                <span>{plan?.name} · per {cycleLabel(cycle)}</span>
                <span className="tnum">{money(amount, plan?.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Transaction fee ({feePct}%)</span>
                <span className="tnum">{money(fee, plan?.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-secondary">
                <span>You pay</span>
                <span className="tnum">{money(total, plan?.currency)}</span>
              </div>
              <p className="pt-1 text-[10.5px] text-slate-500">Allocation: {split}</p>
            </div>

            {error && <p className="text-[12px] text-red-600">{error}</p>}

            <Button onClick={start} disabled={busy} className="w-full bg-[#E8267F] hover:bg-[#c91563]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Pay with Monime checkout
            </Button>
          </div>
        )}

        {payment && payment.status === "completed" && (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <div>
              <p className="text-[15px] font-bold text-secondary">Payment received</p>
              <p className="mt-1 text-[12px] text-slate-500">
                {familyMember ? `${familyMember.full_name} is now covered.` : `${plan?.name} is now your plan.`}
              </p>
            </div>
            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        )}

        {payment && payment.status !== "completed" && (
          <div className="space-y-4">
            {payment.checkout_url && (
              <Button asChild className="w-full bg-[#E8267F] hover:bg-[#c91563]">
                <a href={payment.checkout_url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" /> Open the payment page
                </a>
              </Button>
            )}

            {DEAD.includes(payment.status) ? (
              <p className="text-[12px] text-red-600">
                This payment {payment.status}. Nothing was charged and your plan is unchanged.
              </p>
            ) : (
              <p className="flex items-center justify-center gap-2 text-[12px] text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for Monime to confirm…
              </p>
            )}

            {error && <p className="text-[12px] text-red-600">{error}</p>}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => check()}>
                <RefreshCw className="h-4 w-4" /> Check status
              </Button>
              {DEAD.includes(payment.status) && (
                <Button className="flex-1 bg-[#E8267F] hover:bg-[#c91563]" onClick={() => setPayment(null)}>
                  Try again
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}