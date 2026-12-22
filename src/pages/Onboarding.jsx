import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  UserRound,
  Building2,
  Stethoscope,
  GraduationCap,
  HandCoins,
  ArrowRight,
  Loader2,
  Check,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { money, makeMemberCode, randomCode, logEvent, notify } from "@/lib/wb";
import { normalizePhone } from "@/lib/phone";
import { LOGO_URL } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROLES = [
  { id: "member", label: "My own healthcare", body: "Open a Health Payment Account for yourself.", icon: UserRound },
  { id: "employer", label: "I manage an employer", body: "Sponsor cover for your staff.", icon: Building2 },
  { id: "institution", label: "A school or university", body: "Sponsor cover for your students.", icon: GraduationCap },
  { id: "agent", label: "I'm a community agent", body: "Collect payments and pay for members.", icon: HandCoins },
  { id: "provider", label: "I'm a healthcare provider", body: "Verify members and submit service requests.", icon: Stethoscope },
];

const CATEGORIES = [
  "General consultation",
  "Outpatient care",
  "Laboratory tests",
  "Medicines",
  "Maternity care",
  "Emergency care",
  "Dental care",
  "Optical care",
];

function pendingPhone() {
  try {
    return sessionStorage.getItem("wb-phone") || "";
  } catch {
    return "";
  }
}

// One mobile number can only belong to one Wellbank account.
async function phoneUsedByOther(normalized, email) {
  if (!normalized) return false;
  const takenIn = async (entity) => {
    const result = await entity.filter({ phone_normalized: normalized }, { limit: 5 });
    const found = Array.isArray(result) ? result : result?.items || [];
    return found.some((row) => row.user_email !== email);
  };
  return (await takenIn(base44.entities.Member)) || (await takenIn(base44.entities.CommunityAgent));
}

export default function Onboarding() {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const user = session?.user;
  const [role, setRole] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { data: plans = [] } = useQuery({
    queryKey: ["wb-plans-active"],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 50 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    phone: user?.phone || pendingPhone(),
    date_of_birth: "",
    gender: "prefer_not_to_say",
    city: "Freetown",
    national_id: "",
    next_of_kin: "",
    next_of_kin_phone: "",
    plan_id: "",
    enrollment_code: "",
    consent_terms: false,
    consent_privacy: false,
    consent_health_data: false,
    org_name: "",
    org_type: "employer",
    contact_name: user?.full_name || "",
    contact_phone: "",
    address: "",
    province: "Western Area",
    community: "",
    region: "Western Area",
    provider_name: "",
    provider_type: "clinic",
    branch_name: "",
    about: "",
    services: ["General consultation"],
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submitMember = async () => {
    if (!form.consent_terms || !form.consent_privacy || !form.consent_health_data) {
      setError("Please accept the terms, privacy notice and health-data consent to continue.");
      return;
    }
    if (await phoneUsedByOther(normalizePhone(form.phone), user.email)) {
      setError("This mobile number is already registered to another Wellbank account. Use a different number.");
      return;
    }
    let org = null;
    if (form.enrollment_code.trim()) {
      const found = await base44.entities.Organization.filter(
        { enrollment_code: form.enrollment_code.trim().toUpperCase() },
        { limit: 1 }
      );
      org = Array.isArray(found) ? found[0] : found?.items?.[0];
      if (!org) {
        setError("That enrollment code was not recognised. Check it with your employer, or leave it blank to fund your own account.");
        return;
      }
    }
    const planId = org?.plan_id || "";
    const plan = plans.find((p) => p.id === planId) || null;
    if (org && !plan) {
      setError("Your organisation has no plan set up yet. Contact Wellbank support.");
      return;
    }
    // A self-funded member gets no plan until their first plan payment clears.
    const selfFunded = !org;
    const active = !selfFunded;
    const existingRes = await base44.entities.Member.filter({ user_email: user.email }, { limit: 1 });
    const existingMember = Array.isArray(existingRes) ? existingRes[0] : existingRes?.items?.[0];
    const memberCode = existingMember?.member_code || makeMemberCode();
    const memberData = {
      user_email: user.email,
      full_name: form.full_name,
      phone: form.phone,
      phone_normalized: normalizePhone(form.phone),
      date_of_birth: form.date_of_birth,
      gender: form.gender,
      city: form.city,
      national_id: form.national_id,
      next_of_kin: form.next_of_kin,
      next_of_kin_phone: form.next_of_kin_phone,
      member_code: memberCode,
      org_id: org?.id || "",
      org_name: org?.name || "",
      plan_id: plan?.id || "",
      plan_name: plan?.name || "",
      funding_type: org ? org.type === "employer" ? "employer" : "institution" : "member",
      status: active ? "active" : "pending",
      effective_date: plan ? new Date().toISOString() : "",
      consent_terms: true,
      consent_privacy: true,
      consent_health_data: true,
      consent_marketing: false,
      consent_date: new Date().toISOString(),
    };
    const member = existingMember
      ? await base44.entities.Member.update(existingMember.id, memberData)
      : await base44.entities.Member.create(memberData);

    const monthlyRelease = !plan
      ? 0
      : plan.release === "monthly"
        ? Math.round((plan.credit_grant || 0) / 12)
        : plan.credit_grant || 0;
    const nextDate = new Date();
    nextDate.setMonth(nextDate.getMonth() + 1);

    const hpaRes = await base44.entities.HealthPaymentAccount.filter({ member_email: user.email }, { limit: 1 });
    const existingHpa = Array.isArray(hpaRes) ? hpaRes[0] : hpaRes?.items?.[0];
    const hpaData = {
      account_number: memberCode,
      member_id: member.id,
      member_email: user.email,
      member_name: form.full_name,
      member_code: memberCode,
      plan_id: plan?.id || "",
      plan_name: plan?.name || "",
      plan_version: plan?.version || 1,
      sponsor_type: org ? "employer" : "member",
      sponsor_org_id: org?.id || "",
      sponsor_org_name: org?.name || "",
      status: active ? "active" : "pending",
      currency: plan?.currency || "NLe",
      credit_value_nle: plan?.credit_value_nle || 1,
      annual_grant: plan?.credit_grant || 0,
      activated_date: active ? new Date().toISOString() : "",
      next_contribution_amount: plan?.monthly_price || 0,
      next_contribution_date: plan ? nextDate.toISOString() : "",
    };
    const hpa = existingHpa
      ? await base44.entities.HealthPaymentAccount.update(existingHpa.id, hpaData)
      : await base44.entities.HealthPaymentAccount.create(hpaData);

    if (active && monthlyRelease > 0 && !existingHpa) {
      await base44.entities.CreditLedger.create({
        hpa_id: hpa.id,
        member_id: member.id,
        member_email: user.email,
        member_name: form.full_name,
        event: "grant",
        credits: monthlyRelease,
        source: "account_activation",
        reference: memberCode,
        note: `First monthly release on ${plan.name}`,
        actor_email: user.email,
        actor_role: "member",
        rule_version: plan.version || 1,
      });
    }

    await base44.auth.updateMe({ app_role: "member", phone: form.phone, onboarded: true });
    await logEvent({
      actor: { ...user, app_role: "member" },
      action: "member.onboarded",
      entity: "Member",
      entityId: member.id,
      details: plan
        ? `${form.full_name} enrolled on ${plan.name}${org ? ` via ${org.name}` : ""}`
        : `${form.full_name} created an account awaiting plan payment`,
    });
    await notify({
      email: user.email,
      title: selfFunded ? "Pay for a plan to activate cover" : "Your Health Payment Account is active",
      body: selfFunded
        ? "Your account is ready. Choose a plan and pay with mobile money to activate your Health Credits."
        : `${monthlyRelease} Health Credits have been released on ${plan.name}.`,
      type: "account",
      link: selfFunded ? "/app/plans" : "/app",
    });
    navigate(selfFunded ? "/app/plans" : "/app", { replace: true });
  };

  const submitEmployer = async () => {
    if (!form.org_name.trim()) {
      setError("Enter your organisation's name.");
      return;
    }
    const plan = plans.find((p) => p.id === form.plan_id);
    const org = await base44.entities.Organization.create({
      name: form.org_name,
      type: form.org_type,
      contact_email: user.email,
      contact_name: form.contact_name,
      contact_phone: form.contact_phone,
      address: form.address,
      city: form.city,
      enrollment_code: randomCode(6),
      plan_id: plan?.id || "",
      plan_name: plan?.name || "",
      contribution_schedule: "monthly",
      per_member_contribution: plan?.monthly_price || 0,
      status: "active",
    });
    await base44.auth.updateMe({ app_role: "employer", org_id: org.id, onboarded: true });
    await logEvent({
      actor: { ...user, app_role: "employer" },
      action: "organisation.registered",
      entity: "Organization",
      entityId: org.id,
      details: `${form.org_name} registered for sponsorship review`,
      severity: "warning",
    });
    navigate("/employer", { replace: true });
  };

  const submitInstitution = async () => {
    if (!form.org_name.trim()) {
      setError("Enter your school or university's name.");
      return;
    }
    const plan = plans.find((p) => p.id === form.plan_id);
    const org = await base44.entities.Organization.create({
      name: form.org_name,
      type: form.org_type,
      contact_email: user.email,
      contact_name: form.contact_name,
      contact_phone: form.contact_phone,
      address: form.address,
      city: form.city,
      enrollment_code: randomCode(6),
      plan_id: plan?.id || "",
      plan_name: plan?.name || "",
      contribution_schedule: "monthly",
      per_member_contribution: plan?.monthly_price || 0,
      status: "active",
    });
    await base44.auth.updateMe({ app_role: "institution", org_id: org.id, onboarded: true });
    await logEvent({
      actor: { ...user, app_role: "institution" },
      action: "institution.registered",
      entity: "Organization",
      entityId: org.id,
      details: `${form.org_name} registered for student sponsorship`,
      severity: "warning",
    });
    navigate("/institution", { replace: true });
  };

  const submitAgent = async () => {
    if (!form.full_name.trim() || !form.phone.trim()) {
      setError("Enter your name and a phone number so members can reach you.");
      return;
    }
    if (await phoneUsedByOther(normalizePhone(form.phone), user.email)) {
      setError("This mobile number is already registered to another Wellbank account. Use a different number.");
      return;
    }
    await base44.entities.CommunityAgent.create({
      user_email: user.email,
      full_name: form.full_name,
      phone: form.phone,
      phone_normalized: normalizePhone(form.phone),
      agent_code: `AGT-${randomCode(6)}`,
      community: form.community,
      city: form.city,
      region: form.region,
      float_balance: 0,
      commission_pct: 2,
      total_collected: 0,
      total_processed: 0,
      members_served: 0,
      status: "active",
    });
    await base44.auth.updateMe({ app_role: "agent", phone: form.phone, onboarded: true });
    await logEvent({
      actor: { ...user, app_role: "agent" },
      action: "agent.registered",
      entity: "CommunityAgent",
      entityId: user.email,
      details: `${form.full_name} registered as a community agent in ${form.city || form.region}`,
    });
    navigate("/agent", { replace: true });
  };

  const submitProvider = async () => {
    if (!form.provider_name.trim()) {
      setError("Enter your facility's name.");
      return;
    }
    const provider = await base44.entities.Provider.create({
      name: form.provider_name,
      type: form.provider_type,
      about: form.about,
      contact_email: user.email,
      user_email: user.email,
      phone: form.contact_phone,
      address: form.address,
      city: form.city,
      branch_name: form.branch_name,
      verification_code: randomCode(6),
      services: form.services,
      contract_status: "none",
      status: "verified",
      rate_adjustment_pct: 0,
    });
    await base44.auth.updateMe({ app_role: "provider", provider_id: provider.id, onboarded: true });
    await logEvent({
      actor: { ...user, app_role: "provider" },
      action: "provider.registered",
      entity: "Provider",
      entityId: provider.id,
      details: `${form.provider_name} submitted for verification`,
      severity: "warning",
    });
    navigate("/provider", { replace: true });
  };

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      if (role === "member") await submitMember();
      else if (role === "employer") await submitEmployer();
      else if (role === "institution") await submitInstitution();
      else if (role === "agent") await submitAgent();
      else await submitProvider();
      window.location.reload();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <img src={LOGO_URL} alt="Wellbank" className="h-9 w-auto" draggable={false} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Step {role ? 2 : 1} of 2
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        {!role ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b10076]">Welcome</p>
            <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-[-0.03em] text-secondary">
              How will you use Wellbank?
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">
              This sets up the right workspace for you. You can always ask Wellbank support to change it later.
            </p>
            <div className="mt-8 grid gap-3">
              {ROLES.map((r, i) => (
                <motion.button
                  key={r.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className="flex w-full items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#F337A8] hover:shadow-[0_8px_24px_-16px_rgba(243,55,168,0.6)]"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FCE8F4]">
                    <r.icon className="h-5 w-5 text-[#b10076]" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-heading text-sm font-bold text-secondary">{r.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{r.body}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </motion.button>
              ))}
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setRole(null)}
              className="text-xs font-semibold text-slate-500 hover:text-secondary"
            >
              ← Change account type
            </button>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {role === "member" && (
              <div className="mt-5 space-y-6">
                <div>
                  <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary">
                    Your details
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">We only collect what's needed to run your account.</p>
                </div>
                <div className="wb-card space-y-4 p-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name"><Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} className="h-11" /></Field>
                    <Field label="Phone number"><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+232 …" className="h-11" /></Field>
                    <Field label="Date of birth"><Input type="date" value={form.date_of_birth} onChange={(e) => set("date_of_birth", e.target.value)} className="h-11" /></Field>
                    <Field label="Gender">
                      <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
                        <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                          <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="City / town"><Input value={form.city} onChange={(e) => set("city", e.target.value)} className="h-11" /></Field>
                    <Field label="National ID (optional)"><Input value={form.national_id} onChange={(e) => set("national_id", e.target.value)} className="h-11" /></Field>
                  </div>
                </div>

                <div className="wb-card space-y-4 p-5">
                  <h2 className="font-heading text-sm font-bold text-secondary">Cover</h2>
                  <Field label="Enrolment code from your employer or school (optional)">
                    <Input
                      value={form.enrollment_code}
                      onChange={(e) => set("enrollment_code", e.target.value.toUpperCase())}
                      placeholder="e.g. 7KQ2M9"
                      className="h-11 uppercase"
                    />
                  </Field>
                  {!form.enrollment_code && (
                    <p className="rounded-xl bg-[#FDEBF5] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#8c0459]">
                      Next you'll choose a plan and pay with mobile money. Your plan and Health Credits are only
                      activated once that payment is confirmed.
                    </p>
                  )}
                  <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                    With an enrolment code your employer or institution funds your cover. Without one, you fund
                    it yourself by paying for a plan.
                  </p>
                </div>

                <div className="wb-card space-y-3 p-5">
                  <h2 className="font-heading text-sm font-bold text-secondary">Consent</h2>
                  <Consent checked={form.consent_terms} onChange={(v) => set("consent_terms", v)} label="I accept the Wellbank terms of service." />
                  <Consent checked={form.consent_privacy} onChange={(v) => set("consent_privacy", v)} label="I have read the privacy notice and understand how my data is used." />
                  <Consent checked={form.consent_health_data} onChange={(v) => set("consent_health_data", v)} label="I consent to my healthcare transactions being recorded for my account and my sponsor's aggregate reporting." />
                </div>

                <Button onClick={submit} disabled={saving} className="h-12 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]">
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Create my Health Payment Account
                </Button>
              </div>
            )}

            {role === "employer" && (
              <div className="mt-5 space-y-6">
                <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary">
                  Register your organisation
                </h1>
                <div className="wb-card grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Organisation name"><Input value={form.org_name} onChange={(e) => set("org_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Type">
                    <Select value={form.org_type} onValueChange={(v) => set("org_type", v)}>
                      <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="employer">Employer</SelectItem>
                        <SelectItem value="institution">Institution</SelectItem>
                        <SelectItem value="university">University</SelectItem>
                        <SelectItem value="ngo">NGO</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Contact name"><Input value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Contact phone"><Input value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} className="h-11" /></Field>
                  <Field label="City"><Input value={form.city} onChange={(e) => set("city", e.target.value)} className="h-11" /></Field>
                  <Field label="Address"><Input value={form.address} onChange={(e) => set("address", e.target.value)} className="h-11" /></Field>
                  <div className="sm:col-span-2">
                    <Field label="Preferred staff plan">
                      <Select value={form.plan_id} onValueChange={(v) => set("plan_id", v)}>
                        <SelectTrigger className="h-11"><SelectValue placeholder="Select a plan" /></SelectTrigger>
                        <SelectContent>
                          {plans.filter((p) => p.audience === "employer").map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.name} — {money(p.monthly_price, p.currency)} per member/month</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                </div>
                <p className="rounded-lg bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
                  A Wellbank officer verifies your organisation before your people can be activated. You'll get an
                  enrolment code immediately so you can start building your roster.
                </p>
                <Button onClick={submit} disabled={saving} className="h-12 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]">
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Register organisation
                </Button>
              </div>
            )}

            {role === "institution" && (
              <div className="mt-5 space-y-6">
                <div>
                  <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary">
                    Register your school or university
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    One student plan covers everyone you sponsor. You fund it each month or term.
                  </p>
                </div>
                <div className="wb-card grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Institution name"><Input value={form.org_name} onChange={(e) => set("org_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Type">
                    <Select value={form.org_type === "employer" ? "university" : form.org_type} onValueChange={(v) => set("org_type", v)}>
                      <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="university">University</SelectItem>
                        <SelectItem value="institution">School / college</SelectItem>
                        <SelectItem value="ngo">NGO / foundation</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Contact name"><Input value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Contact phone"><Input value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} className="h-11" /></Field>
                  <Field label="City"><Input value={form.city} onChange={(e) => set("city", e.target.value)} className="h-11" /></Field>
                  <Field label="Address"><Input value={form.address} onChange={(e) => set("address", e.target.value)} className="h-11" /></Field>
                  <div className="sm:col-span-2">
                    <Field label="Student plan">
                      <Select value={form.plan_id} onValueChange={(v) => set("plan_id", v)}>
                        <SelectTrigger className="h-11"><SelectValue placeholder="Select a student plan" /></SelectTrigger>
                        <SelectContent>
                          {(plans.some((p) => p.audience === "student")
                            ? plans.filter((p) => p.audience === "student")
                            : plans.filter((p) => p.audience !== "employer")
                          ).map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} — {money(p.monthly_price, p.currency)} per student/month
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                </div>
                <p className="rounded-lg bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
                  A Wellbank officer verifies your institution before student cover activates. You get an enrolment
                  code immediately so you can start building your student roster.
                </p>
                <Button onClick={submit} disabled={saving} className="h-12 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]">
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Register institution
                </Button>
              </div>
            )}

            {role === "agent" && (
              <div className="mt-5 space-y-6">
                <div>
                  <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary">
                    Become a community agent
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Use your own agent account to receive payments for members and pay providers on their behalf.
                  </p>
                </div>
                <div className="wb-card grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Your name"><Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Phone number"><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+232 …" className="h-11" /></Field>
                  <Field label="Community you serve"><Input value={form.community} onChange={(e) => set("community", e.target.value)} placeholder="e.g. Kroo Bay" className="h-11" /></Field>
                  <Field label="City / town"><Input value={form.city} onChange={(e) => set("city", e.target.value)} className="h-11" /></Field>
                  <div className="sm:col-span-2">
                    <Field label="Region">
                      <Select value={form.region} onValueChange={(v) => set("region", v)}>
                        <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Western Area">Western Area</SelectItem>
                          <SelectItem value="Northern Province">Northern Province</SelectItem>
                          <SelectItem value="Southern Province">Southern Province</SelectItem>
                          <SelectItem value="Eastern Province">Eastern Province</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                </div>
                <p className="rounded-lg bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
                  Cash you collect is tracked as your float and every receipt is issued to the member's own account.
                  You earn a 2% commission on collections, which Wellbank reconciles with you.
                </p>
                <Button onClick={submit} disabled={saving} className="h-12 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]">
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Create my agent account
                </Button>
              </div>
            )}

            {role === "provider" && (
              <div className="mt-5 space-y-6">
                <h1 className="font-heading text-2xl font-extrabold tracking-[-0.03em] text-secondary">
                  Register your facility
                </h1>
                <div className="wb-card grid gap-4 p-5 sm:grid-cols-2">
                  <Field label="Facility name"><Input value={form.provider_name} onChange={(e) => set("provider_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Facility type">
                    <Select value={form.provider_type} onValueChange={(v) => set("provider_type", v)}>
                      <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hospital">Hospital</SelectItem>
                        <SelectItem value="clinic">Clinic</SelectItem>
                        <SelectItem value="laboratory">Laboratory</SelectItem>
                        <SelectItem value="pharmacy">Pharmacy</SelectItem>
                        <SelectItem value="diagnostic">Diagnostic centre</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Branch"><Input value={form.branch_name} onChange={(e) => set("branch_name", e.target.value)} className="h-11" /></Field>
                  <Field label="Phone"><Input value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} className="h-11" /></Field>
                  <Field label="City"><Input value={form.city} onChange={(e) => set("city", e.target.value)} className="h-11" /></Field>
                  <Field label="Address"><Input value={form.address} onChange={(e) => set("address", e.target.value)} className="h-11" /></Field>
                  <div className="sm:col-span-2">
                    <Field label="About the facility">
                      <Textarea value={form.about} onChange={(e) => set("about", e.target.value)} rows={3} />
                    </Field>
                  </div>
                </div>
                <div className="wb-card p-5">
                  <p className="text-[13px] font-semibold text-secondary">Services you provide</p>
                  <p className="mt-1 text-xs text-slate-500">Members are only covered for services on their plan.</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {CATEGORIES.map((c) => (
                      <label key={c} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-[13px] text-slate-700">
                        <Checkbox
                          checked={form.services.includes(c)}
                          onCheckedChange={(v) =>
                            set("services", v ? [...form.services, c] : form.services.filter((s) => s !== c))
                          }
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                </div>
                <Button onClick={submit} disabled={saving} className="h-12 w-full bg-[#F337A8] text-sm font-semibold hover:bg-[#d92a93]">
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Submit for verification
                </Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold text-slate-600">{label}</Label>
      {children}
    </div>
  );
}

function Consent({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-[13px] leading-relaxed text-slate-600">
      <Checkbox checked={checked} onCheckedChange={onChange} className="mt-0.5" />
      <span>{label}</span>
      {checked && <Check className="ml-auto h-4 w-4 shrink-0 text-emerald-600" />}
    </label>
  );
}