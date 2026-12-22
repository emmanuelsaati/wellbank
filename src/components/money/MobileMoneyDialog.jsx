import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, Smartphone } from "lucide-react";
import { money } from "@/lib/wb";
import PlanAmountPicker from "@/components/money/PlanAmountPicker";
import { LOGO_URL } from "@/lib/brand";

const PENDING = ["pending", "processing"];
const DEAD = ["failed", "expired", "cancelled"];

export default function MobileMoneyDialog({ open, onOpenChange, purpose = "member_topup", feePct = 0, onPaid }) {
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState("payment_code");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setAmount("");
    setPhone("");
    setChannel("payment_code");
    setPayment(null);
    setError("");
    setBusy(false);
  };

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
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("monime", {
        action: "createCollection",
        amount: Number(amount),
        channel,
        phone,
        purpose,
      });
      if (res.data?.error) setError(res.data.error);
      else setPayment(res.data.payment);
    } catch (e) {
      setError(e?.response?.data?.error || "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  };

  const title = purpose === "agent_float" ? "Top up your float" : "Add funds with mobile money";
  const feeRate = purpose === "member_topup" ? Number(feePct) || 0 : 0;
  const entered = Number(amount) || 0;
  const fee = Math.round(entered * feeRate) / 100;
  const total = entered + fee;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) reset();
        onOpenChange(value);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <img src={LOGO_URL} alt="Wellbank" className="h-7 w-auto" draggable={false} />
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {!payment && (
          <div className="space-y-4">
            {purpose === "member_topup" && <PlanAmountPicker onPick={setAmount} />}
            <div>
              <Label htmlFor="mm-amount">Amount (NLe)</Label>
              <Input
                id="mm-amount"
                type="number"
                inputMode="decimal"
                min="1"
                placeholder="500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1.5"
              />
              {feeRate > 0 && entered > 0 && (
                <div className="mt-2 space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
                  <div className="flex justify-between">
                    <span>Added to your account</span>
                    <span className="tnum">{money(entered)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Transaction fee ({feeRate}%)</span>
                    <span className="tnum">{money(fee)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-secondary">
                    <span>You pay</span>
                    <span className="tnum">{money(total)}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <Label>How would you like to pay?</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setChannel("payment_code")}
                  className={`rounded-lg border px-3 py-2.5 text-left text-[12px] font-semibold transition ${
                    channel === "payment_code"
                      ? "border-[#F337A8] bg-[#FCE8F4] text-[#b10076]"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Mobile money code
                  <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500">Dial a short code</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("checkout")}
                  className={`rounded-lg border px-3 py-2.5 text-left text-[12px] font-semibold transition ${
                    channel === "checkout"
                      ? "border-[#F337A8] bg-[#FCE8F4] text-[#b10076]"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Checkout page
                  <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500">Card or wallet</span>
                </button>
              </div>
            </div>

            {channel === "payment_code" && (
              <div>
                <Label htmlFor="mm-phone">Mobile money number</Label>
                <Input
                  id="mm-phone"
                  inputMode="tel"
                  placeholder="076 123 456"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5"
                />
                <p className="mt-1 text-[11px] text-slate-500">Only this number can pay the code.</p>
              </div>
            )}

            {error && <p className="text-[12px] text-red-600">{error}</p>}

            <Button
              onClick={start}
              disabled={busy || !amount}
              className="w-full bg-[#F337A8] hover:bg-[#d92a93]"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
              Continue
            </Button>
          </div>
        )}

        {payment && payment.status === "completed" && (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <div>
              <p className="text-[15px] font-bold text-secondary">Payment received</p>
              <p className="mt-1 text-[12px] text-slate-500">
                {money(payment.amount)} has been added to {purpose === "agent_float" ? "your float" : "your account"}.
              </p>
            </div>
            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        )}

        {payment && payment.status !== "completed" && (
          <div className="space-y-4">
            {payment.ussd_code && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Dial on your phone</p>
                <p className="mt-1 text-[22px] font-extrabold tracking-tight text-secondary tnum">{payment.ussd_code}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  and approve the payment of {money(payment.total_amount || payment.amount)}.
                </p>
              </div>
            )}

            {payment.checkout_url && (
              <Button asChild className="w-full bg-[#F337A8] hover:bg-[#d92a93]">
                <a href={payment.checkout_url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" /> Open the payment page
                </a>
              </Button>
            )}

            {DEAD.includes(payment.status) ? (
              <p className="text-[12px] text-red-600">
                This payment {payment.status === "expired" ? "expired" : payment.status}. Nothing was charged.
              </p>
            ) : (
              <p className="flex items-center justify-center gap-2 text-[12px] text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for your payment…
              </p>
            )}

            {error && <p className="text-[12px] text-red-600">{error}</p>}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => check()}>
                <RefreshCw className="h-4 w-4" /> Check status
              </Button>
              {DEAD.includes(payment.status) && (
                <Button className="flex-1 bg-[#F337A8] hover:bg-[#d92a93]" onClick={reset}>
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