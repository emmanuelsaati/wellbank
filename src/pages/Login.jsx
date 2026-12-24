import React, { useState } from "react";
import { Link } from "react-router-dom";
import { loginWithMfa, continueMfa, loginWithGoogle } from "@/lib/authMfa";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, Mail, Lock, Loader2, Phone, CheckCircle2, ShieldCheck } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import LaunchSplash from "@/components/LaunchSplash";
import { safeReturnTo } from "@/lib/authReturnTo";
import { normalizePhone, phoneMatches, phoneTail } from "@/lib/phone";
import { cn } from "@/lib/utils";

const rows = (result) => (Array.isArray(result) ? result : result?.items || []);

export default function Login() {
  const [justVerified] = useState(
    () => new URLSearchParams(window.location.search).get("verified") === "1"
  );
  // Post-login destination (e.g. the MCP OAuth consent page sends users here
  // with returnTo so the grant flow can resume). Same-origin paths only.
  const returnTo = safeReturnTo();

  const [mode, setMode] = useState("email");
  const [email, setEmail] = useState(
    () => new URLSearchParams(window.location.search).get("email") || ""
  );
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [launching, setLaunching] = useState(justVerified);
  // Set when the account exists but its email was never verified: the person
  // finishes the code here instead of hitting a dead end.
  const [verifyFor, setVerifyFor] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState("");
  const [badCreds, setBadCreds] = useState(false);

  const signIn = async (accountEmail) => {
    const result = await loginWithMfa(accountEmail, password);
    if (result.mfa_required) {
      await continueMfa(result, returnTo);
      return;
    }
    try {
      sessionStorage.removeItem("wb-opened");
    } catch {
      /* ignore */
    }
    window.location.href = returnTo;
  };

  const accountForPhone = async (raw) => {
    const target = normalizePhone(raw);
    if (target.length < 9) throw new Error("Enter your mobile number, for example 076 123456.");
    const tail = phoneTail(raw);
    const findOne = async (entity) => {
      const exact = rows(await entity.filter({ phone_normalized: target }, { limit: 1 }))[0];
      if (exact) return exact;
      // Older records only hold the number as it was typed.
      const loose = rows(await entity.filter({ phone: { $regex: tail } }, { limit: 10 }));
      return loose.find((row) => phoneMatches(row.phone, target)) || null;
    };
    const match =
      (await findOne(base44.entities.Member)) || (await findOne(base44.entities.CommunityAgent));
    if (!match?.user_email) {
      throw new Error(
        "No account uses this number yet. Create one with your email and this number."
      );
    }
    return match.user_email;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBadCreds(false);
    setLoading(true);
    let accountEmail = email.trim();
    try {
      if (mode === "phone") accountEmail = await accountForPhone(phone);
      await signIn(accountEmail);
    } catch (err) {
      const message = err.message || "";
      if (/verify your email/i.test(message)) {
        setError("");
        setVerifyFor(accountEmail);
        setNotice(`Confirm ${accountEmail} to finish signing in. Enter the 6-digit code we emailed you.`);
      } else if (/invalid email or password|invalid credentials/i.test(message)) {
        setError("That email and password don't match.");
        setBadCreds(true);
      } else {
        setError(message || "Invalid email or password");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setVerifying(true);
    try {
      await base44.auth.verifyOtp({ email: verifyFor, otpCode });
      await signIn(verifyFor);
    } catch (err) {
      setError(err.message || "That code didn't work. Check it or send a new one.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendVerify = async () => {
    setError("");
    try {
      await base44.auth.resendOtp(verifyFor);
      setNotice(`A new code is on its way to ${verifyFor}.`);
    } catch (err) {
      setError(err.message || "Couldn't send a new code. Please try again.");
    }
  };

  const handleGoogle = async () => {
    try {
      await loginWithGoogle(returnTo);
    } catch (err) {
      setError(err.message || "Unable to sign in with Google");
    }
  };

  return (
    <>
      {launching && (
        <LaunchSplash
          onDone={() => {
            setLaunching(false);
            if (justVerified) window.history.replaceState({}, "", "/login");
          }}
        />
      )}
      <AuthLayout
        icon={LogIn}
        title="Welcome back"
        subtitle="Log in to your account"
        footer={
          <>
            Don't have an account?{" "}
            <Link
              to={"/register" + (returnTo !== "/" ? "?returnTo=" + encodeURIComponent(returnTo) : "")}
              className="text-primary font-medium hover:underline"
            >
              Create one
            </Link>
          </>
        }
      >
        {justVerified && !launching && (
          <div className="mb-5 flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[12px] leading-relaxed text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Your account is ready. Sign in to open your dashboard.
          </div>
        )}

        {verifyFor ? (
          <div>
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                {error}
              </div>
            )}
            <div className="mb-5 flex items-start gap-2 rounded-lg bg-accent px-3 py-2.5 text-[12px] leading-relaxed text-accent-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {notice}
            </div>
            <div className="mb-6 flex justify-center">
              <InputOTP
                maxLength={6}
                value={otpCode}
                onChange={setOtpCode}
                autoFocus
                autoComplete="one-time-code"
              >
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
            </div>
            <Button
              className="w-full h-12 font-medium"
              onClick={handleVerify}
              disabled={verifying || otpCode.length < 6}
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Verify and sign in"
              )}
            </Button>
            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={handleResendVerify}
                className="text-sm font-medium text-primary hover:underline"
              >
                Send a new code
              </button>
              <button
                type="button"
                onClick={() => {
                  setVerifyFor("");
                  setOtpCode("");
                  setError("");
                  setNotice("");
                }}
                className="text-xs text-muted-foreground hover:underline"
              >
                Use a different account
              </button>
            </div>
          </div>
        ) : (
          <>
        <Button
          variant="outline"
          className="w-full h-12 text-sm font-medium mb-6"
          onClick={handleGoogle}
        >
          <GoogleIcon className="w-5 h-5 mr-2" />
          Continue with Google
        </Button>

        <div className="relative mb-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-3 text-muted-foreground">or</span>
          </div>
        </div>

        <div className="mb-5 flex gap-1 rounded-xl bg-muted p-1">
          {[
            { id: "email", label: "Email", icon: Mail },
            { id: "phone", label: "Phone number", icon: Phone },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError("");
                setBadCreds(false);
              }}
              className={cn(
                "flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold transition",
                mode === tab.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              )}
            >
              <tab.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}

        {badCreds && (
          <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[12px] leading-relaxed text-slate-600">
            If you signed up with Google, use <strong>Continue with Google</strong> above. Otherwise{" "}
            <Link
              to={"/forgot-password?email=" + encodeURIComponent(email.trim())}
              className="font-semibold text-primary hover:underline"
            >
              reset your password
            </Link>{" "}
            and we'll email you a link to set a new one.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "email" ? (
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-12"
                  required
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="phone">Mobile number</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  autoFocus
                  placeholder="076 123 456"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="pl-10 h-12"
                  required
                />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Use the mobile number on your Wellbank account.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === "email" && (
                <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Logging in...
              </>
            ) : (
              "Log in"
            )}
          </Button>
        </form>
          </>
        )}
      </AuthLayout>
    </>
  );
}