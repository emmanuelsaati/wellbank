import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus, Upload, FileSpreadsheet, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { makeMemberCode, parseCsv, logEvent, notify, fmtDate } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const FIELDS = [
  { key: "full_name", label: "Full name", required: true },
  { key: "user_email", label: "Email address", required: true },
  { key: "phone", label: "Phone" },
  { key: "employment_ref", label: "Staff / student ID" },
];

export default function EmployerMembers() {
  const { data: session } = useSession();
  const org = session?.org;
  const qc = useQueryClient();
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", user_email: "", phone: "", employment_ref: "" });
  const [csv, setCsv] = useState(null);
  const [mapping, setMapping] = useState({});
  const [busy, setBusy] = useState(false);

  const { data: members = [] } = useQuery({
    queryKey: ["wb-org-members", org?.id],
    queryFn: async () => {
      const r = await base44.entities.Member.filter({ org_id: org.id }, { sort: "-created_date", limit: 300 });
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!org?.id,
  });

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return members.filter((m) => {
      const matchQ = !q || [m.full_name, m.user_email, m.employment_ref].join(" ").toLowerCase().includes(q);
      const matchS = status === "all" || m.status === status;
      return matchQ && matchS;
    });
  }, [members, term, status]);

  const baseMember = (data) => ({
    user_email: data.user_email.trim().toLowerCase(),
    full_name: data.full_name,
    phone: data.phone || "",
    employment_ref: data.employment_ref || "",
    member_code: makeMemberCode(),
    org_id: org.id,
    org_name: org.name,
    plan_id: org.plan_id || "",
    plan_name: org.plan_name || "",
    funding_type: org.type === "employer" ? "employer" : "institution",
    status: "invited",
    effective_date: new Date().toISOString(),
    consent_terms: false,
    consent_privacy: false,
    consent_health_data: false,
    consent_marketing: false,
  });

  const addMember = async () => {
    if (!form.full_name || !form.user_email) return;
    setBusy(true);
    await base44.entities.Member.create(baseMember(form));
    await logEvent({
      actor: session.user,
      action: "member.invited",
      entity: "Member",
      entityId: org.id,
      details: `${form.full_name} invited to ${org.name}`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-org-members", org.id] });
    setForm({ full_name: "", user_email: "", phone: "", employment_ref: "" });
    setAddOpen(false);
    setBusy(false);
    toast({ title: "Member invited", description: "They can join using the organisation enrolment code." });
  };

  const onFile = async (file) => {
    const text = await file.text();
    const parsed = parseCsv(text);
    setCsv(parsed);
    const guess = {};
    FIELDS.forEach((f) => {
      const hit = parsed.headers.find((h) =>
        h.toLowerCase().replace(/[^a-z]/g, "").includes(f.key.replace("user_email", "email").replace("full_name", "name").replace(/[^a-z]/g, ""))
      );
      if (hit) guess[f.key] = hit;
    });
    setMapping(guess);
  };

  const runImport = async () => {
    const missing = FIELDS.filter((f) => f.required && !mapping[f.key]);
    if (missing.length) {
      toast({ title: "Map required columns", description: `Map ${missing.map((m) => m.label).join(", ")}.` });
      return;
    }
    setBusy(true);
    const records = csv.rows
      .map((row) =>
        baseMember({
          full_name: row[mapping.full_name],
          user_email: row[mapping.user_email],
          phone: mapping.phone ? row[mapping.phone] : "",
          employment_ref: mapping.employment_ref ? row[mapping.employment_ref] : "",
        })
      )
      .filter((r) => r.full_name && r.user_email);
    if (records.length) await base44.entities.Member.bulkCreate(records);
    await logEvent({
      actor: session.user,
      action: "members.bulk_imported",
      entity: "Organization",
      entityId: org.id,
      details: `${records.length} members imported into ${org.name}`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-org-members", org.id] });
    setImportOpen(false);
    setCsv(null);
    setBusy(false);
    toast({ title: `${records.length} members imported` });
  };

  const setMemberStatus = async (member, next) => {
    await base44.entities.Member.update(member.id, { status: next });
    await logEvent({
      actor: session.user,
      action: `member.${next}`,
      entity: "Member",
      entityId: member.id,
      details: `${member.full_name} marked ${next}`,
      severity: next === "suspended" ? "warning" : "info",
    });
    if (next === "active") {
      await notify({
        email: member.user_email,
        title: "Your cover is active",
        body: `${org.name} has activated your Wellbank cover.`,
        type: "account",
        link: "/app",
      });
    }
    await qc.invalidateQueries({ queryKey: ["wb-org-members", org.id] });
  };

  if (!org) return <EmptyState title="No organisation linked" body="Complete your organisation setup first." />;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="Your roster"
        body="Invite people individually or import a CSV. Members activate their own account with the enrolment code."
        action={
          <div className="flex gap-2">
            <Button variant="outline" className="h-10" onClick={() => setImportOpen(true)}>
              <Upload className="mr-1.5 h-4 w-4" /> Import
            </Button>
            <Button className="h-10 bg-[#F337A8] hover:bg-[#d92a93]" onClick={() => setAddOpen(true)}>
              <UserPlus className="mr-1.5 h-4 w-4" /> Add person
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name, email or staff ID" className="h-11 pl-9" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-11 w-[10rem]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="invited">Invited</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="exited">Exited</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FileSpreadsheet} title="No people to show" body="Add someone or import your roster to get started." />
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filtered.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-secondary">{m.full_name}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {m.user_email}{m.employment_ref ? ` · ${m.employment_ref}` : ""} · {fmtDate(m.effective_date)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill status={m.status} dot={false} />
                <Select value={m.status} onValueChange={(v) => setMemberStatus(m, v)}>
                  <SelectTrigger className="h-9 w-[8.5rem] text-[11px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="invited">Invited</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                    <SelectItem value="exited">Exited</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add a person</DialogTitle>
            <DialogDescription>They join with the organisation enrolment code {org.enrollment_code}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Full name"><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="h-11" /></Field>
            <Field label="Email"><Input type="email" value={form.user_email} onChange={(e) => setForm({ ...form, user_email: e.target.value })} className="h-11" /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-11" /></Field>
            <Field label="Staff / student ID"><Input value={form.employment_ref} onChange={(e) => setForm({ ...form, employment_ref: e.target.value })} className="h-11" /></Field>
            <Button onClick={addMember} disabled={busy} className="h-11 w-full bg-[#F337A8] hover:bg-[#d92a93]">
              <Check className="mr-1.5 h-4 w-4" /> Invite member
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Import your roster</DialogTitle>
            <DialogDescription>Upload a CSV, then map your columns to Wellbank fields.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input type="file" accept=".csv,text/csv" className="h-11 cursor-pointer" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            {csv && (
              <>
                <p className="text-[11px] text-slate-500">
                  {csv.rows.length} rows · {csv.headers.length} columns detected
                </p>
                <div className="space-y-2">
                  {FIELDS.map((f) => (
                    <div key={f.key} className="grid grid-cols-2 items-center gap-2">
                      <span className="text-[12px] text-slate-600">
                        {f.label}{f.required && <span className="text-[#F337A8]"> *</span>}
                      </span>
                      <Select value={mapping[f.key] || ""} onValueChange={(v) => setMapping({ ...mapping, [f.key]: v })}>
                        <SelectTrigger className="h-10 text-[12px]"><SelectValue placeholder="Not mapped" /></SelectTrigger>
                        <SelectContent>
                          {csv.headers.map((h) => (<SelectItem key={h} value={h}>{h}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
                <Button onClick={runImport} disabled={busy} className="h-11 w-full bg-[#F337A8] hover:bg-[#d92a93]">
                  Import {csv.rows.length} people
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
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