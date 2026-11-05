import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Video, CameraOff, Search, CheckCircle2, AlertTriangle, ArrowRight, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { calculatePricing } from "@/lib/pricing";
import { groupCode, hc, money, ledgerSummary, usedCreditsInCategory, logEvent } from "@/lib/wb";
import { authoriseRequest } from "@/lib/serviceActions";
import { PageHeader } from "@/components/PageBits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function VerifyMember() {
  const { data: session } = useSession();
  const provider = session?.provider;
  const [code, setCode] = useState("");
  const [stage, setStage] = useState("verify");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(null);
  const [category, setCategory] = useState("");
  const [notes, setNotes] = useState("");
  const [auth, setAuth] = useState(null);
  const [scanning, setScanning] = useState(false);

  const verify = async (raw) => {
    setError("");
    const cleaned = String(raw || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
    if (cleaned.length < 6) {
      setError("Enter the 8-character code shown on the member's Wellbank ID.");
      return;
    }
    setBusy(true);
    try {
      const found = await base44.entities.VerificationToken.filter({ token: cleaned }, { limit: 1 });
      const token = Array.isArray(found) ? found[0] : found?.items?.[0];
      if (!token) {
        setError("That code was not found. Ask the member to refresh their Wellbank ID.");
        setBusy(false);
        return;
      }
      if (token.status !== "active") {
        setError(`This code is ${token.status}. Ask the member for a fresh code.`);
        await logEvent({
          actor: session.user,
          action: "verification.failed",
          entity: "VerificationToken",
          entityId: token.id,
          details: `Provider attempted ${token.status} code`,
          severity: "warning",
        });
        setBusy(false);
        return;
      }
      if (new Date(token.expires_at).getTime() < Date.now()) {
        await base44.entities.VerificationToken.update(token.id, { status: "expired" });
        setError("This code has expired. Ask the member to generate a new one.");
        setBusy(false);
        return;
      }

      const mres = await base44.entities.Member.filter({ user_email: token.member_email }, { limit: 1 });
      const member = Array.isArray(mres) ? mres[0] : mres?.items?.[0];
      if (!member) {
        setError("Member record not found.");
        setBusy(false);
        return;
      }

      const hres = await base44.entities.HealthPaymentAccount.filter(
        { member_email: token.member_email },
        { limit: 1 }
      );
      const hpa = Array.isArray(hres) ? hres[0] : hres?.items?.[0];
      const pres = await base44.entities.Plan.filter({ id: hpa?.plan_id }, { limit: 1 });
      const plan = Array.isArray(pres) ? pres[0] : pres?.items?.[0];
      const summary = await ledgerSummary(member.user_email);

      await logEvent({
        actor: session.user,
        action: "verification.succeeded",
        entity: "Member",
        entityId: member.id,
        details: `${provider?.name} verified ${member.member_code}`,
      });

      setVerified({ token, member, hpa, plan, summary });
      setStage("benefits");
    } catch (err) {
      setError(err.message || "Verification failed. Check your connection and try again.");
    }
    setBusy(false);
  };

  const pricing = useMemo(() => {
    if (!verified || !category) return null;
    return calculatePricing({
      plan: verified.plan,
      provider,
      category,
      availableCredits: verified.summary.available,
      usedInCategory: verified.usedInCategory || 0,
      memberStatus: verified.member.status,
    });
  }, [verified, category, provider]);

  useEffect(() => {
    if (!verified || !category) return;
    let alive = true;
    usedCreditsInCategory(verified.member.user_email, category).then((n) => {
      if (alive) setVerified((v) => (v ? { ...v, usedInCategory: n } : v));
    });
    return () => {
      alive = false;
    };
  }, [verified?.member?.user_email, category]);

  const authorise = async () => {
    if (!pricing?.covered) return;
    setBusy(true);
    try {
      const request = await authoriseRequest({
        actor: session.user,
        provider,
        member: verified.member,
        hpa: verified.hpa,
        plan: verified.plan,
        pricing,
        category,
        description: notes,
        via: "code",
        tokenId: verified.token.id,
      });
      setAuth(request);
      setStage("authorized");
    } catch (err) {
      setError(err.message || "Could not authorise this request.");
    }
    setBusy(false);
  };

  const reset = () => {
    setCode("");
    setVerified(null);
    setCategory("");
    setNotes("");
    setAuth(null);
    setError("");
    setStage("verify");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        eyebrow="Verify member"
        title="Check cover before care"
        body="Verification confirms who the member is and what their plan covers. It does not authorise a service on its own."
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[12px] text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {stage === "verify" && (
        <>
          <div className="wb-card p-5">
            <Label className="text-xs font-semibold text-slate-600">Member code</Label>
            <div className="mt-2 flex gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABCD 1234"
                className="h-12 font-mono text-lg tracking-[0.15em] uppercase"
                onKeyDown={(e) => e.key === "Enter" && verify(code)}
              />
              <Button onClick={() => verify(code)} disabled={busy} className="h-12 bg-[#F337A8] px-5 hover:bg-[#d92a93]">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Enter the 8 characters from the member's Wellbank ID. Codes expire after 3 minutes.
            </p>
          </div>

          <ScanPanel
            scanning={scanning}
            setScanning={setScanning}
            onDetected={(value) => {
              const cleaned = value.replace(/^WB\|/, "");
              setCode(cleaned);
              verify(cleaned);
            }}
          />
        </>
      )}

      {stage === "benefits" && verified && (
        <>
          <div className="wb-card overflow-hidden">
            <div className="wb-navy px-5 py-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Verified member</p>
                  <p className="mt-1.5 font-heading text-lg font-extrabold text-white">{verified.member.full_name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-white/50">{verified.member.member_code}</p>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Verified
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                {[
                  ["Available", `${hc(verified.summary.available)} HC`],
                  ["Plan", verified.plan?.name || "—"],
                  ["Account", verified.hpa?.status || "—"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[9px] uppercase tracking-[0.1em] text-white/40">{k}</p>
                    <p className="mt-1 truncate text-[12px] font-semibold text-white">{v}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">Covered services</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(verified.plan?.service_rules || []).map((r) => (
                  <span key={r.category} className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">
                    {r.category} · {r.credits} HC
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="wb-card space-y-4 p-5">
            <div>
              <Label className="text-xs font-semibold text-slate-600">Service requested</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1.5 h-11"><SelectValue placeholder="Select the service" /></SelectTrigger>
                <SelectContent>
                  {(verified.plan?.service_rules || []).map((r) => (
                    <SelectItem key={r.category} value={r.category}>{r.category}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-600">Clinical note (optional)</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1.5" />
            </div>

            {pricing && (
              <div className={`rounded-xl px-4 py-3.5 ${pricing.covered ? "bg-emerald-50" : "bg-amber-50"}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[12px] font-semibold ${pricing.covered ? "text-emerald-900" : "text-amber-900"}`}>
                    {pricing.covered ? "Authorisation available" : "Cannot authorise"}
                  </span>
                  <span className={`text-[13px] font-bold tnum ${pricing.covered ? "text-emerald-900" : "text-amber-900"}`}>
                    {hc(pricing.credits)} HC
                  </span>
                </div>
                <p className={`mt-1 text-[11px] leading-relaxed ${pricing.covered ? "text-emerald-800" : "text-amber-800"}`}>
                  {pricing.covered
                    ? `Member co-payment ${money(pricing.copay, pricing.currency)}. Credits are held until you complete the service.`
                    : pricing.reason}
                </p>
              </div>
            )}

            {provider?.status !== "verified" && (
              <p className="rounded-lg bg-slate-100 px-3 py-2.5 text-[11px] leading-relaxed text-slate-600">
                Your facility is not verified yet, so care cannot be authorised from this portal.
              </p>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="h-11" onClick={reset}>Cancel</Button>
              <Button
                onClick={authorise}
                disabled={busy || !pricing?.covered || provider?.status !== "verified"}
                className="h-11 flex-1 bg-[#F337A8] font-semibold hover:bg-[#d92a93]"
              >
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Authorise and hold credits
              </Button>
            </div>
          </div>
        </>
      )}

      {stage === "authorized" && auth && (
        <div className="wb-card p-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </span>
          <h2 className="mt-4 font-heading text-xl font-extrabold text-secondary">Service authorised</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
            {hc(auth.credits)} Health Credits are held for {auth.member_name}. Complete the service to convert the
            hold into a settled transaction and issue the receipt.
          </p>
          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-left">
            <Line label="Authorisation" value={auth.authorization_code} mono />
            <Line label="Reference" value={auth.reference} mono />
            <Line label="Service" value={auth.category} />
            <Line label="Co-payment" value={money(auth.copay, auth.currency)} />
          </div>
          <div className="mt-5 flex gap-2">
            <Button variant="outline" className="h-11 flex-1" onClick={reset}>New member</Button>
            <Link to="/provider/requests" className="flex-1">
              <Button className="h-11 w-full bg-[#F337A8] font-semibold hover:bg-[#d92a93]">
                Complete service <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function ScanPanel({ scanning, setScanning, onDetected }) {
  const videoRef = useRef(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!scanning) return;
    let stream;
    let raf;
    let detector;

    const start = async () => {
      if (!("BarcodeDetector" in window)) {
        setMessage("This device's browser cannot scan QR codes. Use the manual code instead.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const tick = async () => {
          if (!videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length && codes[0].rawValue) {
              onDetected(codes[0].rawValue);
              setScanning(false);
              return;
            }
          } catch {
            /* keep scanning */
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setMessage("Camera permission was declined. Enter the code manually.");
      }
    };
    start();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  return (
    <div className="wb-card p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[13px] font-bold text-secondary">Scan member QR</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Point the camera at the member's Wellbank ID.</p>
        </div>
        <Button variant="outline" size="sm" className="h-9" onClick={() => { setScanning((v) => !v); setMessage(""); }}>
          {scanning ? <CameraOff className="mr-1.5 h-3.5 w-3.5" /> : <Video className="mr-1.5 h-3.5 w-3.5" />}
          {scanning ? "Stop" : "Open camera"}
        </Button>
      </div>
      {scanning && (
        <div className="mt-3 overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} muted playsInline className="h-56 w-full object-cover" />
        </div>
      )}
      {message && <p className="mt-2 text-[11px] text-amber-700">{message}</p>}
    </div>
  );
}

function Line({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[11px] text-slate-500">{label}</span>
      <span className={`text-[12px] font-semibold text-secondary ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}