import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { UserPlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizePhone } from "@/lib/phone";
import { accountEmailFor, phoneTaken } from "@/lib/memberSignup";

export default function MemberSignupForm({ agent, onRegistered }) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!fullName.trim()) {
      setError("Enter the member's full name.");
      return;
    }
    if (normalizePhone(phone).length < 9) {
      setError("Enter their mobile number, for example 076 123 456.");
      return;
    }
    if (password.length < 6) {
      setError("Use a password of at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      if (await phoneTaken(normalizePhone(phone))) {
        setError("This number already has a Wellbank account. Ask them to sign in with it instead.");
        return;
      }
      const accountEmail = accountEmailFor(agent?.user_email || agent?.email, phone);
      try {
        await base44.auth.register({ email: accountEmail, password });
      } catch (e) {
        // An earlier attempt may have created the account without confirming it.
        const message = String(e?.response?.data?.error || e?.message || "");
        if (!/exist|already/i.test(message)) throw e;
        // The account is already there from an earlier try, so ask for a fresh code.
        await base44.auth.resendOtp(accountEmail);
      }
      onRegistered({ accountEmail, fullName: fullName.trim(), phone: phone.trim() });
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "This member could not be registered. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <Label className="text-xs">Member's full name</Label>
        <Input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Aminata Kamara"
          className="mt-1 h-11"
        />
      </div>
      <div>
        <Label className="text-xs">Their mobile number</Label>
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="076 123 456"
          inputMode="tel"
          className="mt-1 h-11"
        />
        <p className="mt-1 text-[10.5px] text-slate-400">This is what they sign in with.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Password</Label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 h-11"
          />
        </div>
        <div>
          <Label className="text-xs">Repeat password</Label>
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1 h-11"
          />
        </div>
      </div>

      <p className="rounded-xl bg-[#FDEBF5] px-3 py-2.5 text-[10.5px] leading-relaxed text-[#8c0459]">
        Their account is created under your own email ({agent?.user_email || agent?.email}), so one email can
        carry as many members as you register. They only ever sign in with their number and this password.
      </p>

      {error && <p className="text-[11.5px] text-red-600">{error}</p>}

      <Button
        type="submit"
        disabled={busy}
        className="h-11 w-full rounded-full bg-[#E8267F] hover:bg-[#c91563]"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        {busy ? "Creating account…" : "Register member"}
      </Button>
    </form>
  );
}