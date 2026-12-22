import { secrets } from "base44:runtime";

const BASE_URL = "https://api.monime.io/v1";

export function monimeConfig() {
  try {
    const token = secrets.get("MONIME_ACCESS_TOKEN");
    const spaceId = secrets.get("MONIME_SPACE_ID");
    if (!token || !spaceId) return null;
    return { token, spaceId };
  } catch {
    return null;
  }
}

// Monime amounts are in minor units: 25000 = SLE 250.00
export function toMinor(amount) {
  return Math.round(Number(amount) * 100);
}

/** The cycle a plan is sold on: the longest priced period wins. */
export const PLAN_CYCLES = ["day", "week", "month", "year"];

function monthlyBase(plan: any) {
  return (
    Number(plan?.monthly_price) ||
    Number(plan?.annual_price) / 12 ||
    Number(plan?.weekly_price) * 4 ||
    Number(plan?.daily_price) * 30 ||
    0
  );
}

/** A cycle the plan sets is used as it is; anything else is calculated from the monthly price. */
export function cycleAmount(plan: any, cycle: string) {
  if (!plan) return 0;
  const stored =
    ({
      day: Number(plan.daily_price),
      week: Number(plan.weekly_price),
      month: Number(plan.monthly_price),
      year: Number(plan.annual_price),
    } as Record<string, number>)[cycle] || 0;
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
}

export function planCycle(plan: any, cycle?: string) {
  if (!plan) return { cycle: "year", amount: 0 };
  const chosen = PLAN_CYCLES.includes(String(cycle))
    ? String(cycle)
    : Number(plan.annual_price) > 0
      ? "year"
      : Number(plan.monthly_price) > 0
        ? "month"
        : Number(plan.weekly_price) > 0
          ? "week"
          : "day";
  return { cycle: chosen, amount: cycleAmount(plan, chosen) };
}

function nextChargeDate(cycle, from) {
  const d = new Date(from);
  if (cycle === "day") d.setDate(d.getDate() + 1);
  else if (cycle === "week") d.setDate(d.getDate() + 7);
  else if (cycle === "month") d.setMonth(d.getMonth() + 1);
  else d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
}

export function normalizePhone(input) {
  const digits = String(input || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("232")) return digits;
  if (digits.startsWith("0")) return `232${digits.slice(1)}`;
  return digits.length === 9 ? `232${digits}` : digits;
}

export function normalizeStatus(status) {
  const value = String(status || "").toLowerCase();
  if (["pending", "processing", "completed", "cancelled", "expired", "failed"].includes(value)) return value;
  return "pending";
}

export function rows(result) {
  return Array.isArray(result) ? result : result?.items || [];
}

export async function monimeRequest(cfg, method, path, body, idempotencyKey) {
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    "Monime-Space-Id": cfg.spaceId,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = String(idempotencyKey).slice(0, 64);

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const first = json?.messages?.[0];
    const detail =
      (typeof first === "string" ? first : first?.message || first?.description) ||
      json?.error?.message ||
      json?.error?.reason ||
      json?.message ||
      (typeof json?.error === "string" ? json.error : "") ||
      `Monime request failed (${response.status})`;
    const failure = new Error(String(detail).slice(0, 240));
    (failure as any).status = response.status;
    throw failure;
  }

  return json?.result ?? json ?? {};
}

/**
 * Applies the app-side effect of a completed Monime payment exactly once.
 * Call with the service-role client: fulfilment must not be blocked by RLS.
 */
export async function applyCompletion(db, payment) {
  if (payment.applied) return payment;

  const amount = Number(payment.amount) || 0;
  const now = new Date().toISOString();

  if (payment.purpose === "plan_payment" && payment.plan_id) {
    const plan = await db.entities.Plan.get(payment.plan_id).catch(() => null);
    const planName = payment.plan_name || plan?.name || "New plan";
    const { cycle } = planCycle(plan, payment.billing_cycle);
    const split = `${Number(plan?.benefit_split_pct ?? 60)}% benefits / ${Number(
      plan?.emergency_split_pct ?? 40
    )}% emergency reserve`;

    if (payment.family_member_id) {
      await db.entities.FamilyMember.update(payment.family_member_id, {
        plan_id: payment.plan_id,
        plan_name: planName,
        status: "active",
        coverage_start: now,
      });
      await db.entities.Notification.create({
        user_email: payment.user_email,
        title: "Family cover activated",
        body: `${payment.family_member_name || "Your family member"} is now covered by ${planName}.`,
        type: "account",
        link: "/app/family",
      });
    } else {
      const member = rows(await db.entities.Member.filter({ user_email: payment.member_email }, { limit: 1 }))[0];
      if (member) {
        await db.entities.Member.update(member.id, { plan_id: payment.plan_id, plan_name: planName });
      }

      const hpa = rows(
        await db.entities.HealthPaymentAccount.filter({ member_email: payment.member_email }, { limit: 1 })
      )[0];
      if (hpa) {
        await db.entities.HealthPaymentAccount.update(hpa.id, {
          plan_id: payment.plan_id,
          plan_name: planName,
          plan_version: plan?.version || 1,
          credit_value_nle: Number(plan?.credit_value_nle) || hpa.credit_value_nle || 1,
          annual_grant: Number(plan?.annual_ceiling) || hpa.annual_grant || 0,
          status: "active",
          next_contribution_amount: Number(payment.amount) || 0,
          next_contribution_date: nextChargeDate(cycle, now),
        });
      }

      const grant = Math.max(0, Math.round(Number(plan?.credit_grant) || 0));
      if (grant > 0) {
        await db.entities.CreditLedger.create({
          hpa_id: hpa?.id || "",
          member_id: member?.id || "",
          member_email: payment.member_email,
          member_name: payment.member_name || "",
          event: "grant",
          credits: grant,
          source: "plan_payment",
          reference: payment.reference,
          note: `${planName} activated · ${split}`,
          actor_email: payment.user_email,
          actor_role: "member",
          rule_version: plan?.version || 1,
        });
      }

      await db.entities.Notification.create({
        user_email: payment.member_email,
        title: "Plan activated",
        body: `${planName} is now active. NLe ${amount} received.`,
        type: "account",
        link: "/app/plans",
      });
    }
  }

  if (payment.purpose === "member_topup") {
    const member = rows(await db.entities.Member.filter({ user_email: payment.member_email }, { limit: 1 }))[0];
    let plan = null;
    if (member?.plan_id) {
      plan = rows(await db.entities.Plan.filter({ id: member.plan_id }, { limit: 1 }))[0] || null;
    }
    const perCredit = Number(plan?.credit_value_nle) || 1;
    const credits = Math.max(0, Math.round(amount / perCredit));

    await db.entities.Contribution.create({
      reference: payment.reference,
      member_id: member?.id || "",
      member_email: payment.member_email,
      member_name: payment.member_name || "",
      org_id: member?.org_id || "",
      org_name: member?.org_name || "",
      plan_id: member?.plan_id || "",
      plan_name: member?.plan_name || "",
      amount,
      currency: payment.currency || "NLe",
      period: now.slice(0, 7),
      type: "member",
      status: "received",
      paid_date: now,
      method: "mobile_money",
      credits_released: credits,
    });

    if (credits > 0) {
      await db.entities.CreditLedger.create({
        hpa_id: member?.id || "",
        member_id: member?.id || "",
        member_email: payment.member_email,
        member_name: payment.member_name || "",
        event: "grant",
        credits,
        source: "monime",
        reference: payment.reference,
        note: `Mobile money top-up of NLe ${amount}`,
        actor_email: payment.user_email,
        actor_role: "member",
        rule_version: plan?.version || 1,
      });
    }

    await db.entities.Notification.create({
      user_email: payment.member_email,
      title: "Mobile money payment received",
      body: `NLe ${amount} was received. ${credits} Health Credits added to your account.`,
      type: "credits",
      link: "/app/credits",
    });
  }

  if (payment.purpose === "agent_float" || payment.purpose === "agent_withdrawal") {
    const agent = payment.agent_id
      ? await db.entities.CommunityAgent.get(payment.agent_id).catch(() => null)
      : null;

    if (agent) {
      const current = Number(agent.float_balance) || 0;
      const next = payment.purpose === "agent_float" ? current + amount : Math.max(0, current - amount);
      const patch = { float_balance: next };
      if (payment.purpose === "agent_float") {
        patch.total_collected = (Number(agent.total_collected) || 0) + amount;
      }
      await db.entities.CommunityAgent.update(agent.id, patch);

      if (payment.purpose === "agent_float") {
        await db.entities.AgentTransaction.create({
          reference: payment.reference,
          agent_id: agent.id,
          agent_email: agent.user_email,
          agent_name: agent.full_name,
          agent_code: agent.agent_code,
          type: "cash_in",
          amount,
          currency: payment.currency || "NLe",
          payment_method: "mobile_money",
          status: "completed",
          note: "Float top-up paid by mobile money",
        });
      }

      await db.entities.Notification.create({
        user_email: agent.user_email,
        title: payment.purpose === "agent_float" ? "Float topped up" : "Withdrawal sent",
        body:
          payment.purpose === "agent_float"
            ? `NLe ${amount} was added to your float. New balance NLe ${next}.`
            : `NLe ${amount} is on its way to your payout account. New float balance NLe ${next}.`,
        type: "account",
        link: "/agent",
      });
    }
  }

  await db.entities.AuditEvent.create({
    actor_email: payment.user_email,
    actor_name: payment.user_name || "",
    actor_role: "system",
    action: "monime.payment_completed",
    entity: "MonimePayment",
    entity_id: payment.id,
    details: `${payment.purpose} · NLe ${amount} · ${payment.reference}`,
  });

  return await db.entities.MonimePayment.update(payment.id, { applied: true, status: "completed" });
}