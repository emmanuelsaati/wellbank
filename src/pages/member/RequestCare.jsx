import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { calculatePricing } from "@/lib/pricing";
import { hc, money, makeReference, randomCode, logEvent, notify, usedCreditsInCategory } from "@/lib/wb";
import { PageHeader } from "@/components/PageBits";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function RequestCare() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: session } = useSession();
  const member = session?.member;
  const hpa = session?.hpa;
  const summary = session?.summary || { available: 0 };
  const email = session?.user?.email;

  const [providerId, setProviderId] = useState(params.get("provider") || "");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const { data: providers = [] } = useQuery({
    queryKey: ["wb-providers-verified"],
    queryFn: async () => {
      const r = await base44.entities.Provider.filter({ status: "verified" }, { sort: "name", limit: 100 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: plan } = useQuery({
    queryKey: ["wb-plan", hpa?.plan_id],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter({ id: hpa.plan_id }, { limit: 1 });
      return Array.isArray(r) ? r[0] : r?.items?.[0];
    },
    enabled: !!hpa?.plan_id,
  });

  const provider = providers.find((p) => p.id === providerId);
  const rules = plan?.service_rules || [];

  const { data: usedInCategory = 0 } = useQuery({
    queryKey: ["wb-used-category", email, category],
    queryFn: () => usedCreditsInCategory(email, category),
    enabled: !!email && !!category,
  });

  const pricing = useMemo(
    () =>
      category
        ? calculatePricing({
            plan,
            provider,
            category,
            availableCredits: summary.available || 0,
            usedInCategory,
            memberStatus: member?.status,
          })
        : null,
    [plan, provider, category, summary.available, usedInCategory, member?.status]
  );

  const submit = async () => {
    setError("");
    if (!providerId || !category) {
      setError("Choose a provider and a service to continue.");
      return;
    }
    setSaving(true);
    try {
      const reference = makeReference("SR");
      const approved = pricing.covered;
      const authCode = approved ? `AUT-${randomCode(6)}` : "";
      const req = await base44.entities.ServiceRequest.create({
        reference,
        member_id: member.id,
        member_email: email,
        member_name: member.full_name,
        member_code: member.member_code,
        hpa_id: hpa?.id || "",
        provider_id: provider.id,
        provider_name: provider.name,
        provider_email: provider.user_email || provider.contact_email || "",
        category,
        service_label: category,
        description,
        requested_amount: pricing.snapshot?.healthcare_value || 0,
        credits: pricing.credits,
        copay: pricing.copay,
        currency: pricing.currency,
        status: approved ? "approved" : "requested",
        authorization_code: authCode,
        verified_via: "member",
        requested_by_email: email,
        requested_by_role: "member",
        pricing_snapshot: pricing.snapshot,
        approved_at: approved ? new Date().toISOString() : "",
      });

      if (approved) {
        await base44.entities.CreditLedger.create({
          hpa_id: hpa.id,
          member_id: member.id,
          member_email: email,
          member_name: member.full_name,
          event: "reserve",
          credits: pricing.credits,
          service_request_id: req.id,
          service_label: category,
          reference,
          note: `Reserved for ${category} at ${provider.name}`,
          actor_email: email,
          actor_role: "member",
          rule_version: plan?.version || 1,
        });
      }

      await logEvent({
        actor: session.user,
        action: approved ? "authorisation.created" : "authorisation.pending_review",
        entity: "ServiceRequest",
        entityId: req.id,
        details: `${category} at ${provider.name} · ${pricing.credits} HC${approved ? "" : ` · ${pricing.reason}`}`,
        severity: approved ? "info" : "warning",
      });
      await notify({
        email,
        title: approved ? "Care authorised" : "Request received for review",
        body: approved
          ? `${pricing.credits} Health Credits reserved for ${category.toLowerCase()} at ${provider.name}.`
          : `We could not authorise automatically: ${pricing.reason}`,
        type: "authorization",
        link: "/app/transactions",
      });

      qc.invalidateQueries({ queryKey: ["wb-session"] });
      setResult({ approved, authCode, reference, credits: pricing.credits });
      setSaving(false);
    } catch (err) {
      setError(err.message || "We could not submit your request. Please try again.");
      setSaving(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="wb-card p-6 text-center">
          <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${result.approved ? "bg-emerald-50" : "bg-amber-50"}`}>
            {result.approved ? <CheckCircle2 className="h-7 w-7 text-emerald-600" /> : <AlertTriangle className="h-7 w-7 text-amber-600" />}
          </span>
          <h1 className="mt-4 font-heading text-xl font-extrabold text-secondary">
            {result.approved ? "Care authorised" : "Request under review"}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
            {result.approved
              ? `Show your Wellbank ID at ${provider?.name}. ${result.credits} Health Credits are reserved until the visit is completed.`
              : "A Wellbank officer will review this request and update you. Nothing has been deducted from your credits."}
          </p>
          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-left">
            <Row label="Reference" value={result.reference} mono />
            {result.authCode && <Row label="Authorisation" value={result.authCode} mono />}
            <Row label="Provider" value={provider?.name} />
            <Row label="Service" value={category} />
          </div>
          <div className="mt-5 flex gap-2">
            <Button variant="outline" className="h-11 flex-1" onClick={() => navigate("/app/transactions")}>
              View records
            </Button>
            <Button className="h-11 flex-1 bg-[#F337A8] hover:bg-[#d92a93]" onClick={() => navigate("/app/id")}>
              Show Wellbank ID
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/app/healthcare" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-secondary">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to providers
      </Link>

      <PageHeader
        eyebrow="Request care"
        title="Check your cover first"
        body="We apply your plan rules before anything is reserved, so there are no surprises at the facility."
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div className="wb-card space-y-4 p-5">
          <div>
            <Label className="text-xs font-semibold text-slate-600">Provider</Label>
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger className="mt-1.5 h-11"><SelectValue placeholder="Select a verified provider" /></SelectTrigger>
              <SelectContent>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}{p.city ? ` · ${p.city}` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-600">Service</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="mt-1.5 h-11"><SelectValue placeholder="What do you need?" /></SelectTrigger>
              <SelectContent>
                {rules.map((r) => (
                  <SelectItem key={r.category} value={r.category}>{r.category}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-600">Anything the provider should know (optional)</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1.5"
              placeholder="For example: recurring fever for three days"
            />
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400" />
            We share only what is needed for this request. Verification and authorisation are separate steps.
          </div>

          <Button
            onClick={submit}
            disabled={saving || !category || !providerId}
            className="h-12 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]"
          >
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {pricing?.covered ? "Authorise and reserve credits" : "Submit for review"}
          </Button>
        </div>

        <div className="wb-card p-5">
          <p className="text-[13px] font-bold text-secondary">Cover calculation</p>
          {!pricing ? (
            <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
              Pick a service to see how many Health Credits it needs and what you would pay.
            </p>
          ) : (
            <>
              <div className="mt-4 space-y-3">
                <Line label="Health Credits required" value={`${hc(pricing.credits)} HC`} strong />
                <Line label="Co-payment at facility" value={pricing.copay ? money(pricing.copay, pricing.currency) : "None"} />
                <Line label="Available credits" value={`${hc(summary.available)} HC`} />
                <Line label="Plan" value={plan?.name || "—"} />
                <Line label="Annual limit" value={pricing.limit ? `${hc(pricing.limit)} HC` : "No limit"} />
              </div>
              <div
                className={`mt-4 rounded-lg px-3 py-2.5 text-[12px] leading-relaxed ${
                  pricing.covered ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
                }`}
              >
                {pricing.covered ? "Within your plan rules and available credits." : pricing.reason}
              </div>
              {pricing.covered && (
                <p className="mt-3 text-[11px] text-slate-400">
                  Pricing snapshot recorded against rule version {plan?.version || 1}.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Line({ label, value, strong }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
      <span className="text-[12px] text-slate-500">{label}</span>
      <span className={`text-[12px] tnum ${strong ? "font-bold text-secondary" : "font-medium text-slate-700"}`}>{value}</span>
    </div>
  );
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[11px] text-slate-500">{label}</span>
      <span className={`text-[12px] font-semibold text-secondary ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}