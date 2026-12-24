import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { CheckCircle2, AlertTriangle, Loader2, MailX } from "lucide-react";

function isPreviewFrame() {
  return (
    window.self !== window.top ||
    /^preview(-sandbox)?--/.test(window.location.hostname)
  );
}

export default function Unsubscribe() {
  const [state, setState] = useState("loading");
  const [preview, setPreview] = useState(false);
  const tokenRef = useRef("");
  const started = useRef(false);

  const send = async (token) => {
    setState("loading");
    try {
      const res = await fetch("/api/app-emails/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (res.ok) setState("done");
      else if (res.status === 400) setState("invalid");
      else setState("error");
    } catch (e) {
      setState("error");
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) {
      if (isPreviewFrame()) {
        setPreview(true);
        setState("done");
      } else {
        setState("invalid");
      }
      return;
    }
    tokenRef.current = token;
    send(token);
  }, []);

  const content = {
    loading: {
      icon: <Loader2 className="h-6 w-6 animate-spin text-[#b10076]" />,
      tone: "bg-accent",
      title: "One moment",
      body: "We're updating your email preferences.",
    },
    done: {
      icon: <CheckCircle2 className="h-6 w-6 text-emerald-600" />,
      tone: "bg-emerald-50",
      title: "You're unsubscribed",
      body: "You won't receive marketing emails from Wellbank anymore. Transactional emails, like receipts and password resets, will still reach you.",
    },
    invalid: {
      icon: <MailX className="h-6 w-6 text-[#b10076]" />,
      tone: "bg-accent",
      title: "This link isn't valid",
      body: "The unsubscribe link may have expired or already been used. If you still receive emails from us, open the latest email and use its unsubscribe link.",
    },
    error: {
      icon: <AlertTriangle className="h-6 w-6 text-amber-600" />,
      tone: "bg-amber-50",
      title: "Something went wrong",
      body: "We couldn't process that just now. Please try again.",
    },
  }[state];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between px-5 pt-safe sm:px-10">
        <div className="flex h-16 items-center">
          <Link to="/" aria-label="Wellbank home">
            <Logo size="sm" />
          </Link>
        </div>
        {preview && (
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Preview
          </span>
        )}
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-16 pt-6 sm:px-10">
        <div className="w-full max-w-md">
          <div className="wb-card overflow-hidden">
            <div className="wb-pink px-6 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">
                Email preferences
              </p>
              <h1 className="mt-1.5 font-heading text-xl font-extrabold tracking-[-0.02em] text-white">
                Manage your Wellbank emails
              </h1>
            </div>

            <div className="px-6 py-7">
              <div className="flex items-start gap-4">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${content.tone}`}
                >
                  {content.icon}
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-secondary">
                    {content.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                    {content.body}
                  </p>
                </div>
              </div>

              {state === "error" && (
                <Button
                  className="mt-6 w-full"
                  onClick={() => send(tokenRef.current)}
                >
                  Try again
                </Button>
              )}

              <div className="mt-6 border-t border-slate-100 pt-5">
                <Link
                  to="/"
                  className="text-sm font-semibold text-[#b10076] hover:underline"
                >
                  Back to Wellbank
                </Link>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
            Wellbank, health financing for everyday care.
          </p>
        </div>
      </main>
    </div>
  );
}