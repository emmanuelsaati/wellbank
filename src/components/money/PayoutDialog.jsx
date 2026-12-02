import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, RefreshCw, Send } from "lucide-react";
import { money } from "@/lib/wb";
import { PAYOUT_PROVIDERS, isBankProvider } from "@/lib/monimeProviders";

const PENDING = ["pending", "processing"];
const DEAD = ["failed", "expired", "cancelled"];

export default function PayoutDialog({ open, onOpenChange, floatBalance = 0, onSent }) {
  const [amount, setAmount] = useState("");
  const [providerId, setProviderId] = useState("m17");
  const [accountNumber, setAccountNumber] = useState("");
  const [payment, setPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setAmount("");
    setAccountNumber("");
    setProviderId("m17");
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
        if (next.status === "completed") onSent?.(next);
      }
    } catch (e) {
      setError(e?.response?.data?.error || "Could not check the payout yet.");
    }
  };

  useEffect(() => {
    if (!payment || !PENDING.includes(payment.status)) return;
    const timer = setInterval(() => check(payment.id), 8000);
    return () => clearInterval(timer);
  }, [payment?.id, payment?.status]);

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("monime", {
        action: "createPayout",
        amount: Number(amount),
        providerId,
        accountNumber,
      });
      if (res.data?.error) setError(res.data.error);
      else setPayment(res.data.payment);
    } catch (e) {
      setError(e?.response?.data?.error || "Could not send the payout.");
    } finally {
      setBusy(false);
    }
  };

  const bank = isBankProvider(providerId);
  const providerName = PAYOUT_PROVIDERS.find((p) => p.id === providerId)?.name || "";

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) reset();
        onOpenChange(value);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Withdraw your float</DialogTitle>
        </DialogHeader>

        {!payment && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="po-amount">Amount (NLe)</Label>
              <Input
                id="po-amount"
                type="number"
                inputMode="decimal"
                min="1"
                placeholder="200"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1.5"
              />
              <p className="mt-1 text-[11px] text-slate-500">Available float: {money(floatBalance)}</p>
            </div>

            <div>
              <Label>Send to</Label>
              <Select value={providerId} onValueChange={setProviderId}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYOUT_PROVIDERS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="po-account">{bank ? "Account number" : "Mobile money number"}</Label>
              <Input
                id="po-account"
                inputMode={bank ? "numeric" : "tel"}
                placeholder={bank ? "003000000000001042" : "076 123 456"}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="mt-1.5"
              />
            </div>

            {error && <p className="text-[12px] text-red-600">{error}</p>}

            <Button onClick={send} disabled={busy || !amount || !accountNumber} className="w-full bg-[#F337A8] hover:bg-[#d92a93]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send {amount ? money(Number(amount)) : "payout"}
            </Button>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Your float is reduced once Monime confirms the payout.
            </p>
          </div>
        )}

        {payment && payment.status === "completed" && (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <div>
              <p className="text-[15px] font-bold text-secondary">Payout sent</p>
              <p className="mt-1 text-[12px] text-slate-500">
                {money(payment.amount)} is on its way to {providerName} · {payment.destination_account}.
              </p>
            </div>
            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        )}

        {payment && payment.status !== "completed" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Payout</p>
              <p className="mt-1 text-[18px] font-extrabold text-secondary tnum">{money(payment.amount)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                to {providerName} · {payment.destination_account}
              </p>
            </div>

            {DEAD.includes(payment.status) ? (
              <p className="text-[12px] text-red-600">
                This payout {payment.status}. {payment.failure_reason || "No money left your float."}
              </p>
            ) : (
              <p className="flex items-center justify-center gap-2 text-[12px] text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing at Monime…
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