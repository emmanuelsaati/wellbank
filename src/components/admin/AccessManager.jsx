import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { logEvent } from "@/lib/wb";
import { SESSION_KEY } from "@/hooks/useSession";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";

const PORTALS = [
  { value: "member", label: "Member portal" },
  { value: "employer", label: "Employer portal" },
  { value: "institution", label: "School / university" },
  { value: "provider", label: "Provider portal" },
  { value: "agent", label: "Community agent" },
];

export default function AccessManager({ actor }) {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);

  const { data: users = [] } = useQuery({
    queryKey: ["wb-admin-users"],
    queryFn: async () => {
      const r = await base44.entities.User.list("-created_date", 200);
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const change = async (user, appRole) => {
    setBusyId(user.id);
    try {
      if (user.id === actor?.id) {
        await base44.auth.updateMe({ app_role: appRole });
      } else {
        await base44.entities.User.update(user.id, { app_role: appRole });
      }
      await logEvent({
        actor: actor || {},
        action: "access.portal_changed",
        entity: "User",
        entityId: user.id,
        details: `${user.email} → ${appRole} portal`,
        severity: "warning",
      });
      await qc.invalidateQueries({ queryKey: ["wb-admin-users"] });
      await qc.invalidateQueries({ queryKey: SESSION_KEY });
      toast({ title: "Access updated", description: `${user.full_name || user.email} → ${appRole} portal` });
    } finally {
      setBusyId(null);
    }
  };

  const term = query.trim().toLowerCase();
  const visible = users.filter(
    (u) => !term || (u.full_name || "").toLowerCase().includes(term) || (u.email || "").toLowerCase().includes(term)
  );

  return (
    <div className="wb-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <p className="text-[12px] font-bold text-secondary">Team access</p>
          <p className="text-[11px] text-slate-500">Set which portal each person signs in to.</p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people"
            className="h-9 w-48 pl-8 text-[12px]"
          />
        </div>
      </div>

      <div className="divide-y divide-slate-50">
        {visible.map((u) => {
          const current = u.app_role || "member";
          const isSelf = u.id === actor?.id;
          return (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-secondary">
                  {u.full_name || u.email}
                  {isSelf && <span className="ml-1.5 text-[10px] font-medium text-slate-400">(you)</span>}
                  {u.role === "admin" && (
                    <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-[#FCE8F4] px-1.5 py-0.5 align-middle text-[9px] font-semibold text-[#b10076]">
                      <ShieldCheck className="h-2.5 w-2.5" /> Admin
                    </span>
                  )}
                </p>
                <p className="truncate text-[11px] text-slate-500">{u.email}</p>
              </div>
              <Select value={current} onValueChange={(v) => change(u, v)} disabled={busyId === u.id}>
                <SelectTrigger className="h-9 w-[10.5rem] text-[12px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PORTALS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        })}
        {visible.length === 0 && (
          <p className="px-4 py-8 text-center text-[11px] text-slate-500">No people match that search.</p>
        )}
      </div>

      <p className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10.5px] leading-relaxed text-slate-500">
        Changes apply from that person's next screen load. Admin accounts keep an “Admin console” shortcut when they
        switch to another portal, so nobody can lock themselves out. Admin rights themselves are granted by the app's
        workspace owners.
      </p>
    </div>
  );
}