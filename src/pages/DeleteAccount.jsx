import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2 } from "lucide-react";

export default function DeleteAccount() {
  const [form, setForm] = useState({ email: "", name: "", reason: "" });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!form.email.trim()) {
      setError("Enter the email or phone number on the account.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await base44.entities.SupportTicket.create({
        reference: `DEL-${Date.now().toString(36).toUpperCase()}`,
        member_email: form.email.trim(),
        member_name: form.name.trim(),
        subject: "Account deletion request",
        message: form.reason.trim() || "Please delete my Wellbank account and the data on it.",
        category: "account",
        status: "open",
      });
      setSent(true);
    } catch (e) {
      setError("The request could not be sent. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="wb-card p-6">
          <p className="font-heading text-lg font-extrabold text-secondary">Delete your Wellbank account</p>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-600">
            Signed in? Open Profile in the app and choose Delete account to remove it straight away. Otherwise send
            this request and Wellbank support will delete your account and its data.
          </p>

          {sent ? (
            <div className="mt-6 flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-[12px] leading-relaxed text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              Request received. Wellbank will delete the account and confirm by email.
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Email or phone on the account</Label>
                <Input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="h-11"
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Full name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-slate-600">Anything we should know? (optional)</Label>
                <Textarea
                  rows={3}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </div>
              {error && <p className="text-[12px] text-red-600">{error}</p>}
              <Button
                onClick={submit}
                disabled={busy}
                className="h-11 w-full bg-[#E8267F] hover:bg-[#c91563]"
              >
                {busy ? "Sending…" : "Send deletion request"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}