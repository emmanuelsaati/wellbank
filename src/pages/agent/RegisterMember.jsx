import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import { PageHeader } from "@/components/PageBits";
import MemberSignupForm from "@/components/agent/MemberSignupForm";
import MemberOtpStep from "@/components/agent/MemberOtpStep";
import { createMemberProfile } from "@/lib/memberSignup";

export default function RegisterMember() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const agent = session?.agent;
  const [step, setStep] = useState("form");
  const [pending, setPending] = useState(null);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState("");

  const finish = async () => {
    setError("");
    try {
      const member = await createMemberProfile({
        accountEmail: pending.accountEmail,
        fullName: pending.fullName,
        phone: pending.phone,
        agent,
      });
      setCreated({ ...pending, code: member.member_code });
      qc.invalidateQueries();
      setStep("done");
    } catch (e) {
      setError(e?.response?.data?.error || "The sign-in was verified but the member profile failed. Try again.");
    }
  };

  const reset = () => {
    setPending(null);
    setCreated(null);
    setError("");
    setStep("form");
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link to="/agent" className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </Link>
        <p className="text-[13px] font-bold text-secondary">Register a member</p>
      </div>

      {step === "form" && (
        <>
          <PageHeader
            eyebrow="No email needed"
            title="Sign someone up on the spot"
            body="Some people have no email address. Register them with their name, their mobile number and a password they choose, and they sign in with just that number."
          />
          <div className="rounded-2xl border border-slate-100 bg-white p-4">
            <MemberSignupForm
              agent={agent}
              onRegistered={(info) => {
                setPending(info);
                setStep("otp");
              }}
            />
          </div>
        </>
      )}

      {step === "otp" && pending && (
        <>
          <PageHeader
            eyebrow="One step left"
            title="Confirm the code"
            body={`The account for ${pending.fullName} is created. Confirm the code that just reached your inbox to switch it on.`}
          />
          <div className="rounded-2xl border border-slate-100 bg-white p-4">
            <MemberOtpStep accountEmail={pending.accountEmail} onVerified={finish} />
            {error && <p className="mt-3 text-[11.5px] text-red-600">{error}</p>}
          </div>
        </>
      )}

      {step === "done" && created && (
        <>
          <div className="rounded-2xl bg-secondary p-5 text-white">
            <CheckCircle2 className="h-6 w-6 text-emerald-300" />
            <p className="mt-3 font-heading text-[17px] font-extrabold">{created.fullName} is registered</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-white/70">
              Give them their number and password. They sign in on Wellbank with the number {created.phone} and the
              password you set. Their plan and Health Credits start once they pay for a plan.
            </p>
            <p className="mt-3 text-[10.5px] uppercase tracking-[0.08em] text-white/50">
              Member code · {created.code}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="h-11 flex-1 rounded-full bg-[#E8267F] text-[12px] font-semibold text-white"
            >
              Register another member
            </button>
            <Link
              to="/agent"
              className="flex h-11 flex-1 items-center justify-center rounded-full border border-slate-200 bg-white text-[12px] font-semibold text-secondary"
            >
              Back to dashboard
            </Link>
          </div>
        </>
      )}
    </div>
  );
}