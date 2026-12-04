import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { fmtDateTime } from "@/lib/wb";
import { PageHeader, EmptyState } from "@/components/PageBits";
import { Button } from "@/components/ui/button";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "removed", label: "Deleted by user" },
];

export default function AdminNotifications() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState("all");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["wb-admin-notifications"],
    queryFn: async () => {
      const r = await base44.entities.Notification.list({ sort: "-created_date", limit: 200 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const shown = items.filter((n) =>
    filter === "removed" ? n.archived_by_user : filter === "unread" ? !n.read : true
  );

  const remove = async (notification) => {
    await base44.entities.Notification.delete(notification.id);
    await qc.invalidateQueries({ queryKey: ["wb-admin-notifications"] });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Notifications"
        title="Notification receipts"
        body="Every notification sent to a member, employer, provider or agent, including the ones a person has cleared from their own list."
      />

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              filter === f.id ? "bg-[#FCE8F4] text-[#b10076]" : "bg-slate-100 text-slate-600"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="wb-card overflow-hidden">
        {isLoading ? (
          <p className="px-4 py-10 text-center text-xs text-slate-400">Loading receipts…</p>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="Nothing here yet"
            body="Notifications appear here as soon as the app sends one."
            className="m-4 border-0 bg-transparent"
          />
        ) : (
          <div className="divide-y divide-slate-50">
            {shown.map((n) => (
              <div key={n.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[13px] font-semibold text-secondary">{n.title}</p>
                    {n.type && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                        {n.type}
                      </span>
                    )}
                    {n.archived_by_user && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-red-600">
                        Deleted by user
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{n.body}</p>
                  <p className="mt-1 truncate text-[10.5px] text-slate-400">
                    {n.user_email} · {fmtDateTime(n.created_date)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Delete notification ${n.title}`}
                  className="h-8 shrink-0 px-2 text-[11px] text-red-600 hover:bg-red-50"
                  onClick={() => remove(n)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}