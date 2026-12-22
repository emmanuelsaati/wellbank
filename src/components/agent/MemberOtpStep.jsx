import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export default function MemberOtpStep({ accountEmail, onVerified }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);

  const verify = async () => {
    setError("");
    setBusy(true);
    try {
      await base44.auth.verifyOtp({ email: accountEmail, otpCode: code });
      await onVerified();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "That code was not accepted.");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      await base44.auth.resendOtp(accountEmail);
      setResent(true);
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "The code could not be resent.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl bg-slate-50 px-4 py-3">
        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p className="text-[11.5px] leading-relaxed text-slate-600">
          We sent a 6-digit code to <b>{accountEmail}</b>. It arrives in your own inbox, so you can finish the
          member's sign-up for them. If it is not there within a minute, look in Spam or Promotions and send a new
          code.
        </p>
      </div>

      <div className="flex justify-center">
        <InputOTP maxLength={6} value={code} onChange={setCode}>
          <InputOTPGroup>
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <InputOTPSlot key={index} index={index} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>

      {error && <p className="text-center text-[11.5px] text-red-600">{error}</p>}
      {resent && !error && (
        <p className="text-center text-[11.5px] text-emerald-600">A new code is on its way.</p>
      )}

      <Button
        onClick={verify}
        disabled={busy || code.length < 6}
        className="h-11 w-full rounded-full bg-[#E8267F] hover:bg-[#c91563]"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {busy ? "Verifying…" : "Verify and finish"}
      </Button>

      <button
        type="button"
        onClick={resend}
        className="w-full text-center text-[11px] font-semibold text-[#E8267F]"
      >
        Send a new code
      </button>
    </div>
  );
}