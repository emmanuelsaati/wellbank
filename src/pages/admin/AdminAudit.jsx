import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Megaphone, ScrollText, LifeBuoy } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession } from "@/hooks/useSession";
import { fmtDateTime, logEvent, notify } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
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
import { toast } from "@/components/ui/use-toast";

const TONES = {
  info: "bg-blue-50 text-blue-700 border-blue-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  critical: "bg-red-50 text-red-700 border-red-200",
};

export default function AdminAudit() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const [tab, setTab] = useState("audit");
  const [form, setForm] = useState({ title: "", body: "", audience: "all" });
  const [replies, setReplies] = useState({});

  const { data: events = [] } = useQuery({
    queryKey: ["wb-audit"],
    queryFn: async () => {
      const r = await base44.entities.AuditEvent.list({ sort: "-created_date", limit: 120 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ["wb-admin-announcements"],
    queryFn: async () => {
      const r = await base44.entities.Announcement.list({ sort: "-created_date", limit: 50 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ["wb-admin-tickets"],
    queryFn: async () => {
      const r = await base44.entities.SupportTicket.list({ sort: "-created_date", limit: 100 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const respond = async (ticket) => {
    const text = replies[ticket.id];
    if (!text) return;
    await base44.entities.SupportTicket.update(ticket.id, {
      response: text,
      status: "resolved",
      responded_by: session.user.email,
    });
    await notify({
      email: ticket.member_email,
      title: "Wellbank replied to your request",
      body: text,
      type: "support",
      link: "/app/profile",
    });
    await logEvent({
      actor: session.user,
      action: "support.resolved",
      entity: "SupportTicket",
      entityId: ticket.id,
      details: `${ticket.subject} resolved`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-tickets"] });
    setReplies({ ...replies, [ticket.id]: "" });
    toast({ title: "Reply sent" });
  };

  const publish = async () => {
    if (!form.title || !form.body) return;
    await base44.entities.Announcement.create({ ...form, status: "published", pinned: false });
    await logEvent({
      actor: session.user,
      action: "announcement.published",
      entity: "Announcement",
      entityId: "",
      details: `${form.title} · ${form.audience}`,
    });
    await qc.invalidateQueries({ queryKey: ["wb-admin-announcements"] });
    setForm({ title: "", body: "", audience: "all" });
    toast({ title: "Announcement published" });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Governance"
        title="Audit trail & announcements"
        body="Privileged actions are recorded immutably. Announcements appear inside the member app."
      />

      <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
        {[
          ["audit", "Audit log", ScrollText],
          ["announcements", "Announcements", Megaphone],
          ["requests", `Support (${tickets.filter((t) => t.status !== "resolved").length})`, LifeBuoy],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[12px] font-semibold transition ${
              tab === key ? "bg-white text-secondary shadow-sm" : "text-slate-500"
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === "audit" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {events.length === 0 ? (
            <EmptyState icon={ScrollText} title="No audit events yet" body="Activation, authorisation and pricing changes are recorded here." className="m-4 border-0 bg-transparent" />
          ) : (
            <div className="divide-y divide-slate-50">
              {events.map((e) => (
                <div key={e.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-secondary">{e.action}</p>
                    <p className="mt-0.5 text-[11px] text-slate-600">{e.details}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {e.actor_name || e.actor_email} · {e.actor_role} · {fmtDateTime(e.created_date)}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TONES[e.severity] || TONES.info}`}>
                    {e.severity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "announcements" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <div className="wb-card space-y-3 p-5">
            <p className="text-[13px] font-bold text-secondary">New announcement</p>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-slate-600">Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-slate-600">Audience</Label>
              <Select value={form.audience} onValueChange={(v) => setForm({ ...form, audience: v })}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Everyone</SelectItem>
                  <SelectItem value="member">Members</SelectItem>
                  <SelectItem value="employer">Employers</SelectItem>
                  <SelectItem value="provider">Providers</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold text-slate-600">Message</Label>
              <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </div>
            <Button onClick={publish} className="h-11 w-full bg-[#F337A8] hover:bg-[#d92a93]">
              <Plus className="mr-1.5 h-4 w-4" /> Publish
            </Button>
          </div>

          <div className="space-y-2">
            {announcements.length === 0 ? (
              <EmptyState icon={Megaphone} title="Nothing published" body="Announcements you publish appear on the member home screen." />
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="wb-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-semibold text-secondary">{a.title}</p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] capitalize text-slate-500">{a.audience}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{a.body}</p>
                  <p className="mt-2 text-[10px] text-slate-400">{fmtDateTime(a.created_date)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "requests" && (
        <div className="space-y-2">
          {tickets.length === 0 ? (
            <EmptyState icon={LifeBuoy} title="No support requests" body="Member requests appear here for a response." />
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="wb-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-secondary">{t.subject}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t.member_name || t.member_email} · {t.category} · {fmtDateTime(t.created_date)}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                    {t.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-slate-600">{t.message}</p>
                {t.response ? (
                  <p className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-[11px] leading-relaxed text-emerald-800">
                    <span className="font-semibold">Reply:</span> {t.response}
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <Textarea
                      rows={2}
                      value={replies[t.id] || ""}
                      onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })}
                      placeholder="Write a reply to the member"
                      className="min-w-[14rem] flex-1 text-[12px]"
                    />
                    <Button size="sm" className="h-10 bg-[#F337A8] text-[11px] hover:bg-[#d92a93]" onClick={() => respond(t)}>
                      Reply & resolve
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}