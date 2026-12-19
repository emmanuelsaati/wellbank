import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, LifeBuoy, Pencil, Check, ShieldCheck, Trash2, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { useSession } from "@/hooks/useSession";
import { fmtDate, logEvent } from "@/lib/wb";
import { normalizePhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageBits";
import StatusPill from "@/components/StatusPill";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { promptInstall } from "@/lib/pwa";
import { toast } from "@/components/ui/use-toast";

export default function Profile() {
  const { data: session } = useSession();
  const member = session?.member;
  const hpa = session?.hpa;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    phone: member?.phone || "",
    city: member?.city || "",
    address: member?.address || "",
    next_of_kin: member?.next_of_kin || "",
    next_of_kin_phone: member?.next_of_kin_phone || "",
  });
  const [ticket, setTicket] = useState({ subject: "", message: "", category: "account" });
  const [opening, setOpening] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { data: tickets = [] } = useQuery({
    queryKey: ["wb-tickets", session?.user?.email],
    queryFn: async () => {
      const r = await base44.entities.SupportTicket.filter(
        { member_email: session.user.email },
        { sort: "-created_date", limit: 20 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
    enabled: !!session?.user?.email,
  });

  const save = async () => {
    await base44.entities.Member.update(member.id, {
      ...form,
      phone_normalized: normalizePhone(form.phone),
    });
    await logEvent({
      actor: session.user,
      action: "member.profile_updated",
      entity: "Member",
      entityId: member.id,
      details: "Member updated contact details",
    });
    await qc.invalidateQueries();
    setEditing(false);
    toast({ title: "Details saved" });
  };

  const openTicket = async () => {
    if (!ticket.subject || !ticket.message) return;
    await base44.entities.SupportTicket.create({
      reference: `ST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      member_email: session.user.email,
      member_name: member?.full_name || session.user.full_name,
      subject: ticket.subject,
      message: ticket.message,
      category: ticket.category,
      status: "open",
    });
    await qc.invalidateQueries({ queryKey: ["wb-tickets"] });
    setTicket({ subject: "", message: "", category: "account" });
    setOpening(false);
    toast({ title: "Request sent", description: "Wellbank support will respond in the app." });
  };

  const removeAccount = async () => {
    setDeleting(true);
    try {
      await base44.functions.invoke("deleteAccount", {});
      await base44.auth.logout();
      navigate("/login");
    } catch (e) {
      toast({
        title: "Could not delete the account",
        description: "Contact Wellbank support and we will finish it for you.",
      });
      setDeleting(false);
    }
  };

  const install = async () => {
    const done = await promptInstall();
    toast({
      title: done ? "Installing Wellbank" : "Use your browser menu to install",
      description: done
        ? "The app is being added to your home screen."
        : "Choose 'Add to home screen' from the browser menu.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Profile" title="Your account" body="Your details, consent and support requests." />

      <div className="wb-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Member</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-secondary">{member?.full_name}</p>
            <p className="mt-0.5 text-[12px] text-slate-500">{session?.user?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill status={member?.status} />
            <Button variant="outline" size="sm" className="h-9" onClick={() => setEditing((v) => !v)}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> {editing ? "Cancel" : "Edit"}
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {editing ? (
            <>
              <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-11" /></Field>
              <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-11" /></Field>
              <Field label="Address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-11" /></Field>
              <Field label="Next of kin"><Input value={form.next_of_kin} onChange={(e) => setForm({ ...form, next_of_kin: e.target.value })} className="h-11" /></Field>
              <Field label="Next of kin phone"><Input value={form.next_of_kin_phone} onChange={(e) => setForm({ ...form, next_of_kin_phone: e.target.value })} className="h-11" /></Field>
              <div className="sm:col-span-2">
                <Button onClick={save} className="h-11 bg-[#F337A8] hover:bg-[#d92a93]"><Check className="mr-1.5 h-4 w-4" /> Save details</Button>
              </div>
            </>
          ) : (
            <>
              <Info label="Member number" value={member?.member_code} mono />
              <Info label="Plan" value={hpa?.plan_name} />
              <Info label="Phone" value={member?.phone || "—"} />
              <Info label="City" value={member?.city || "—"} />
              <Info label="Sponsor" value={hpa?.sponsor_org_name || "Self-funded"} />
              <Info label="Activated" value={fmtDate(hpa?.activated_date)} />
            </>
          )}
        </div>
      </div>

      <div className="wb-card p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <p className="text-[13px] font-bold text-secondary">Consent on record</p>
        </div>
        <div className="mt-3 space-y-2 text-[12px] text-slate-600">
          {[
            ["Terms of service", member?.consent_terms],
            ["Privacy notice", member?.consent_privacy],
            ["Health data processing", member?.consent_health_data],
            ["Marketing messages", member?.consent_marketing],
          ].map(([label, on]) => (
            <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
              <span>{label}</span>
              <span className={`text-[11px] font-semibold ${on ? "text-emerald-600" : "text-slate-400"}`}>
                {on ? "Given" : "Not given"}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          Consent recorded {fmtDate(member?.consent_date)}. Contact support to withdraw consent or request correction of your data.
        </p>
      </div>

      <div className="wb-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-slate-400" />
            <p className="text-[13px] font-bold text-secondary">Support</p>
          </div>
          <Button variant="outline" size="sm" className="h-9" onClick={() => setOpening((v) => !v)}>
            {opening ? "Close" : "New request"}
          </Button>
        </div>

        {opening && (
          <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4">
            <Field label="Subject"><Input value={ticket.subject} onChange={(e) => setTicket({ ...ticket, subject: e.target.value })} className="h-11 bg-white" /></Field>
            <Field label="Category">
              <Select value={ticket.category} onValueChange={(v) => setTicket({ ...ticket, category: v })}>
                <SelectTrigger className="h-11 bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="account">Account</SelectItem>
                  <SelectItem value="credits">Health Credits</SelectItem>
                  <SelectItem value="transaction">A transaction</SelectItem>
                  <SelectItem value="provider">A provider</SelectItem>
                  <SelectItem value="other">Something else</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="How can we help?"><Textarea rows={3} value={ticket.message} onChange={(e) => setTicket({ ...ticket, message: e.target.value })} className="bg-white" /></Field>
            <Button onClick={openTicket} className="h-11 bg-[#F337A8] hover:bg-[#d92a93]">Send request</Button>
          </div>
        )}

        <div className="mt-4 space-y-2">
          {tickets.length === 0 ? (
            <p className="text-[12px] text-slate-500">No support requests yet.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="rounded-lg border border-slate-100 px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[12px] font-semibold text-secondary">{t.subject}</p>
                  <StatusPill status={t.status} dot={false} />
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{t.message}</p>
                {t.response && (
                  <p className="mt-2 rounded-md bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
                    <span className="font-semibold">Wellbank:</span> {t.response}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="wb-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-bold text-secondary">Install the app</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Add Wellbank to your home screen and open it like any other app.
            </p>
          </div>
          <Button variant="outline" size="sm" className="h-9 shrink-0" onClick={install}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Install
          </Button>
        </div>
      </div>

      <div className="wb-card border-red-100 p-5">
        <p className="text-[13px] font-bold text-red-700">Delete account</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Deletes your profile, family members, orders and notifications, and closes your Wellbank account.
          Financial receipts are kept for audit. This cannot be undone.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 h-9 text-red-600 hover:bg-red-50"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete my account
        </Button>
      </div>

      <Button
        variant="outline"
        className="h-11 w-full text-slate-600"
        onClick={async () => {
          await base44.auth.logout();
          navigate("/login");
        }}
      >
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              Your profile and data are removed and the account is closed. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              className="flex-1 bg-red-600 hover:bg-red-700"
              disabled={deleting}
              onClick={removeAccount}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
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

function Info({ label, value, mono }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">{label}</p>
      <p className={`mt-1 text-[13px] font-medium text-secondary ${mono ? "font-mono" : ""}`}>{value || "—"}</p>
    </div>
  );
}