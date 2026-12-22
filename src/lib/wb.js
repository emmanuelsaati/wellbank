import { base44 } from "@/api/base44Client";

export const first = (r) => (Array.isArray(r) ? r[0] : r?.items?.[0] || null);
export const rows = (r) => (Array.isArray(r) ? r : r?.items || r?.rows || []);

export const money = (n, currency = "NLe") =>
  `${currency} ${Math.round(Number(n) || 0).toLocaleString("en-US")}`;

export const hc = (n) => Math.round(Number(n) || 0).toLocaleString("en-US");

export const PLAN_CYCLES = [
  { id: "day", label: "Daily" },
  { id: "week", label: "Weekly" },
  { id: "month", label: "Monthly" },
  { id: "year", label: "Yearly" },
];

export const cycleLabel = (cycle) =>
  ({ day: "day", week: "week", month: "month", year: "year" }[cycle] || "month");

const monthlyBase = (plan) =>
  Number(plan?.monthly_price) ||
  Number(plan?.annual_price) / 12 ||
  Number(plan?.weekly_price) * 4 ||
  Number(plan?.daily_price) * 30 ||
  0;

// One price per plan: a cycle the plan sets is used as it is, anything else is
// calculated from the monthly price, so a plan can never carry two prices.
export const cycleAmount = (plan, cycle = "month") => {
  if (!plan) return 0;
  const stored =
    {
      day: Number(plan.daily_price),
      week: Number(plan.weekly_price),
      month: Number(plan.monthly_price),
      year: Number(plan.annual_price),
    }[cycle] || 0;
  if (stored > 0) return stored;
  const monthly = monthlyBase(plan);
  if (!monthly) return 0;
  const raw =
    cycle === "day"
      ? monthly / 30
      : cycle === "week"
        ? monthly / 4
        : cycle === "year"
          ? monthly * 12
          : monthly;
  return Math.round(raw * 100) / 100;
};

export const planCycle = (plan, cycle) => {
  if (!plan) return { cycle: "year", amount: 0 };
  const chosen = PLAN_CYCLES.some((c) => c.id === cycle)
    ? cycle
    : Number(plan.annual_price) > 0
      ? "year"
      : Number(plan.monthly_price) > 0
        ? "month"
        : Number(plan.weekly_price) > 0
          ? "week"
          : "day";
  return { cycle: chosen, amount: cycleAmount(plan, chosen) };
};

export const planPrice = (plan, cycle) => {
  const { cycle: chosen, amount } = planCycle(plan, cycle);
  if (!amount) return "—";
  return `${money(amount, plan.currency || "NLe")}/${cycleLabel(chosen)}`;
};

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export const daysUntil = (d) =>
  d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null;

const SEG = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const randomCode = (length = 8) => {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => SEG[b % SEG.length])
    .join("");
};

export const groupCode = (code = "") =>
  code.replace(/(.{4})/g, "$1 ").trim();

export const makeReference = (prefix) =>
  `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}${randomCode(2)}`;

export const makeMemberCode = () => `HPA-SL-${randomCode(6)}`;

export const STATUS_TONES = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  settled: "bg-emerald-50 text-emerald-700 border-emerald-200",
  reconciled: "bg-blue-50 text-blue-700 border-blue-200",
  published: "bg-emerald-50 text-emerald-700 border-emerald-200",
  received: "bg-blue-50 text-blue-700 border-blue-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  in_progress: "bg-blue-50 text-blue-700 border-blue-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  requested: "bg-amber-50 text-amber-700 border-amber-200",
  invited: "bg-slate-100 text-slate-600 border-slate-200",
  draft: "bg-slate-100 text-slate-600 border-slate-200",
  open: "bg-amber-50 text-amber-700 border-amber-200",
  missed: "bg-red-50 text-red-700 border-red-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  suspended: "bg-red-50 text-red-700 border-red-200",
  expired: "bg-red-50 text-red-700 border-red-200",
  revoked: "bg-red-50 text-red-700 border-red-200",
  disputed: "bg-red-50 text-red-700 border-red-200",
  reversed: "bg-red-50 text-red-700 border-red-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
  exited: "bg-slate-100 text-slate-600 border-slate-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
  used: "bg-slate-100 text-slate-600 border-slate-200",
  pending_activation: "bg-amber-50 text-amber-700 border-amber-200",
};

export const statusTone = (status = "") =>
  STATUS_TONES[String(status).toLowerCase()] ||
  "bg-slate-100 text-slate-600 border-slate-200";

export const humanStatus = (status = "") =>
  String(status)
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());

/**
 * Balances are derived from the immutable credit ledger, never from
 * client-side arithmetic on a stored figure.
 */
export const ledgerSummary = async (memberEmail) => {
  const empty = { granted: 0, reserved: 0, consumed: 0, released: 0, reversed: 0, available: 0, used: 0 };
  if (!memberEmail) return empty;
  const res = await base44.entities.CreditLedger.aggregate({
    query: { member_email: memberEmail },
    groupBy: "event",
    sum: ["credits"],
  });
  const totals = { grant: 0, reserve: 0, consume: 0, release: 0, reverse: 0, expire: 0 };
  rows(res).forEach((r) => {
    if (r.event in totals) totals[r.event] = Number(r.sum_credits) || 0;
  });
  const available = totals.grant + totals.release + totals.reverse - totals.reserve - totals.expire;
  const reserved = Math.max(0, totals.reserve - totals.release - totals.consume);
  const used = Math.max(0, totals.consume - totals.reverse);
  return {
    granted: totals.grant,
    reserved,
    consumed: totals.consumed || totals.consume,
    used,
    released: totals.release,
    reversed: totals.reverse,
    expiring: 0,
    available: Math.max(0, available),
  };
};

export const usedCreditsInCategory = async (memberEmail, category) => {
  if (!memberEmail || !category) return 0;
  const res = await base44.entities.CreditLedger.aggregate({
    query: { member_email: memberEmail, service_label: category },
    groupBy: "event",
    sum: ["credits"],
  });
  return rows(res)
    .filter((r) => ["consume", "reserve"].includes(r.event))
    .reduce((sum, r) => sum + (Number(r.sum_credits) || 0), 0);
};

export const logEvent = async ({ actor, action, entity, entityId, details, severity = "info" }) => {
  try {
    await base44.entities.AuditEvent.create({
      actor_email: actor?.email || "system",
      actor_name: actor?.full_name || actor?.email || "System",
      actor_role: actor?.role === "admin" ? "admin" : actor?.app_role || "member",
      action,
      entity: entity || "",
      entity_id: entityId || "",
      details: details || "",
      severity,
    });
  } catch (e) {
    /* audit failures must never block the user's action */
  }
};

export const notify = async ({ email, title, body, type = "account", link = "" }) => {
  if (!email) return;
  try {
    await base44.entities.Notification.create({ user_email: email, title, body, type, link, read: false });
  } catch (e) {
    /* non-blocking */
  }
};

export const downloadCsv = (filename, rowsData) => {
  if (!rowsData?.length) return;
  const headers = Object.keys(rowsData[0]);
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.join(","), ...rowsData.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const parseCsv = (text) => {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length);
  if (!lines.length) return { headers: [], rows: [] };
  const split = (line) => {
    const out = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else quoted = !quoted;
      } else if (ch === "," && !quoted) {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out.map((c) => c.trim());
  };
  const headers = split(lines[0]);
  const data = lines.slice(1).map((l) => {
    const cells = split(l);
    return headers.reduce((acc, h, i) => ({ ...acc, [h]: cells[i] || "" }), {});
  });
  return { headers, rows: data };
};