import React, { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import { hc, money } from "@/lib/wb";
import { collectCash } from "@/lib/agentActions";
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

export default function CashCollection({ agent, member, hpa, plan, onDone }) {
  const { data: session } = useSession();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const value = Number(amount) || 0;
  const valuePerCredit = Number(plan?.credit_value_nle) || 1;
  const credits = value > 0 ? Math.round(value / valuePerCredit) : 0;

  const run = async () => {
    if (value <= 0) return;
    setBusy(true);
    try {
      const res = await collectCash({
        actor: session.user,
        agent,
        member,
        hpa,
        plan,
        amount: value,
        method,
        note,
      });
      setDone({ credits: res.credits, amount: value });
      toast({ title: "Payment received", description: `${credits} Health Credits added` });
      await onDone?.();
    } catch (e) {
      toast({ title: "Could not record payment", description: e.message || "Please try again." });
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="wb-card space-y-3 p-5 text-center">
        <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
        <p className="font-heading text-base font-bold text-secondary">Cash recorded</p>
        <p className="text-[12px] text-slate-500">
          {money(done.amount)} received from {member.full_name} · {hc(done.credits)} Health Credits added.
        </p>
        <Button
          variant="outline"
          className="h-10"
          onClick={() => {
            setDone(null);
            setAmount("");
            setNote("");
          }}
        >
          Take another payment
        </Button>
      </div>
    );
  }

  return (
    <div className="wb-card space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600">Amount received</Label>
          <Input
            type="number"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="h-11 tnum"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600">Method</Label>
          <Select value={method} onValueChange={setMethod}>
            <SelectTrigger className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="mobile_money">Mobile money</SelectItem>
              <SelectItem value="bank_transfer">Bank transfer</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs font-semibold text-slate-600">Note (optional)</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-11" />
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 p-4 text-[12px] text-slate-600">
        <div className="flex justify-between">
          <span>Credits to release</span>
          <span className="font-semibold text-secondary tnum">{hc(credits)} HC</span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          {value > 0
            ? `${money(value, plan?.currency || "NLe")} adds ${credits} Health Credits to ${member.full_name}'s account and is added to your float to remit to Wellbank.`
            : "Enter the amount to see the credits that will be released."}
        </p>
      </div>

      <Button
        onClick={run}
        disabled={busy || value <= 0}
        className="h-11 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]"
      >
        {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
        Record payment
      </Button>
    </div>
  );
}