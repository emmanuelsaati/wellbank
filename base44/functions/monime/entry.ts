import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import {
  monimeConfig,
  monimeRequest,
  applyCompletion,
  normalizePhone,
  normalizeStatus,
  planCycle,
  toMinor,
  rows,
} from "../../shared/monime.ts";

const PAYOUT_PROVIDERS = ["m17", "m18", "m13", "slb001", "slb002"];

function statusPath(payment) {
  if (payment.kind === "payout") return `/payouts/${payment.monime_id}`;
  if (payment.channel === "checkout") return `/checkout-sessions/${payment.monime_id}`;
  return `/payment-codes/${payment.monime_id}`;
}

function collectionLabel(purpose) {
  return purpose === "agent_float" ? "Wellbank agent float top-up" : "Wellbank health account top-up";
}

function messageOf(error) {
  const candidates = [
    error?.response?.data?.message,
    error?.response?.data?.error,
    error?.data?.message,
    error?.data?.error,
    error?.message,
    error?.error,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate;
    if (candidate && typeof candidate === "object") {
      const nested = candidate.message || candidate.reason || candidate.detail;
      if (typeof nested === "string" && nested.trim()) return nested;
    }
  }
  try {
    const json = JSON.stringify(error);
    if (json && json !== "{}") return json;
  } catch {
    // fall through
  }
  return "The payment could not be started.";
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const cfg = monimeConfig();
    if (!cfg) {
      return Response.json(
        { error: "Monime isn't connected yet. Add the MONIME_ACCESS_TOKEN and MONIME_SPACE_ID secrets, then try again." },
        { status: 503 }
      );
    }

    if (action === "createCollection") {
      const purpose = ["agent_float", "plan_payment"].includes(String(body.purpose))
        ? String(body.purpose)
        : "member_topup";
      const channel =
        purpose === "plan_payment" ? "checkout" : body.channel === "checkout" ? "checkout" : "payment_code";
      const phone = normalizePhone(body.phone);
      if (channel === "payment_code" && phone.length < 9) {
        return Response.json({ error: "Enter the mobile money number that will pay." }, { status: 400 });
      }

      let amount = Number(body.amount);
      let plan: any = null;
      let familyMember: any = null;

      if (purpose === "plan_payment") {
        const planId = String(body.planId || "");
        plan = planId ? await base44.entities.Plan.get(planId).catch(() => null) : null;
        if (!plan) return Response.json({ error: "Choose a plan to pay for." }, { status: 400 });
        if (plan.status !== "active") {
          return Response.json({ error: "That plan isn't open for enrolment." }, { status: 400 });
        }
        amount = planCycle(plan, String(body.cycle || "")).amount;
        if (!Number.isFinite(amount) || amount < 1) {
          return Response.json({ error: "That plan has no price set yet." }, { status: 400 });
        }
        if (body.familyMemberId) {
          familyMember = await base44.entities.FamilyMember
            .get(String(body.familyMemberId))
            .catch(() => null);
          if (!familyMember || familyMember.user_email !== user.email) {
            return Response.json({ error: "That family member isn't on your account." }, { status: 400 });
          }
        }
      } else if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
        return Response.json({ error: "Enter an amount between NLe 1 and NLe 100,000." }, { status: 400 });
      }

      let agent = null;
      let member = null;
      if (purpose === "agent_float") {
        agent = rows(await base44.entities.CommunityAgent.filter({ user_email: user.email }, { limit: 1 }))[0];
        if (!agent) return Response.json({ error: "No community agent account is linked to you." }, { status: 400 });
        if (agent.status !== "active") {
          return Response.json({ error: "Your agent account isn't active yet." }, { status: 403 });
        }
      } else {
        member = rows(await base44.entities.Member.filter({ user_email: user.email }, { limit: 1 }))[0];
        if (!member) return Response.json({ error: "No member account is linked to you." }, { status: 400 });
      }

      // Transaction fee comes from the member's plan; it is charged on top of the
      // amount the member wants added, so the wallet is credited the full amount.
      let fee = 0;
      if (purpose === "plan_payment" && plan) {
        const pct = Number(plan.transaction_fee_pct);
        fee = Math.round(amount * (Number.isFinite(pct) ? pct : 10)) / 100;
      }
      if (purpose === "member_topup" && member?.plan_id) {
        const plan = rows(await base44.entities.Plan.filter({ id: member.plan_id }, { limit: 1 }))[0];
        const pct = Number(plan?.transaction_fee_pct);
        const feePct = Number.isFinite(pct) ? pct : 10;
        fee = Math.round(amount * feePct) / 100;
      }
      const total = amount + fee;

      const reference = `WB${Date.now().toString(36).toUpperCase()}`;
      const label =
        purpose === "plan_payment" && plan ? `${plan.name} plan payment` : collectionLabel(purpose);
      const appUrl = req.headers.get("X-Base44-App-Url") || "";
      const returnPath =
        purpose === "agent_float" ? "/agent" : purpose === "plan_payment" ? "/app/plans" : "/app/credits";

      const result =
        channel === "checkout"
          ? await monimeRequest(
              cfg,
              "POST",
              "/checkout-sessions",
              {
                name: label,
                reference,
                description: `${label} · ${user.full_name || user.email}`,
                lineItems: [{ type: "custom", name: label, quantity: 1, price: { currency: "SLE", value: toMinor(total) } }],
                ...(appUrl ? { successUrl: `${appUrl}${returnPath}`, cancelUrl: `${appUrl}${returnPath}` } : {}),
                metadata: { purpose, reference },
              },
              reference
            )
          : await monimeRequest(
              cfg,
              "POST",
              "/payment-codes",
              {
                name: `${label} ${total}`.slice(0, 64),
                mode: "one_time",
                amount: { currency: "SLE", value: toMinor(total) },
                duration: "30m",
                reference,
                ...(phone ? { authorizedPhoneNumber: phone } : {}),
                metadata: { purpose, reference },
              },
              reference
            );

      const payment = await base44.entities.MonimePayment.create({
        reference,
        kind: "collection",
        channel,
        purpose,
        user_email: user.email,
        user_name: user.full_name || "",
        member_email: member?.user_email || "",
        member_name: member?.full_name || "",
        agent_id: agent?.id || "",
        agent_email: agent?.user_email || "",
        agent_name: agent?.full_name || "",
        plan_id: plan?.id || "",
        plan_name: plan?.name || "",
        billing_cycle: purpose === "plan_payment" ? planCycle(plan, String(body.cycle || "")).cycle : "",
        family_member_id: familyMember?.id || "",
        family_member_name: familyMember?.full_name || "",
        amount,
        fee,
        total_amount: total,
        currency: "NLe",
        value_minor: toMinor(total),
        phone: phone || "",
        status: normalizeStatus(result.status),
        monime_id: result.id || "",
        checkout_url: result.redirectUrl || "",
        ussd_code: result.ussdCode || "",
      });

      return Response.json({ payment });
    }

    if (action === "createPayout") {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
        return Response.json({ error: "Enter an amount between NLe 1 and NLe 100,000." }, { status: 400 });
      }

      const providerId = String(body.providerId || "").trim();
      const rawAccount = String(body.accountNumber || "").replace(/\s+/g, "");
      if (!PAYOUT_PROVIDERS.includes(providerId)) {
        return Response.json({ error: "Choose where the money should go." }, { status: 400 });
      }
      if (rawAccount.length < 6) {
        return Response.json({ error: "Enter the wallet or account number to pay." }, { status: 400 });
      }

      const agent = rows(await base44.entities.CommunityAgent.filter({ user_email: user.email }, { limit: 1 }))[0];
      if (!agent) return Response.json({ error: "No community agent account is linked to you." }, { status: 400 });
      if (agent.status !== "active") {
        return Response.json({ error: "Your agent account isn't active yet." }, { status: 403 });
      }

      const float = Number(agent.float_balance) || 0;
      if (amount > float) {
        return Response.json({ error: `Your float is NLe ${float}. You can't withdraw more than that.` }, { status: 400 });
      }

      const isBank = providerId.startsWith("slb");
      const accountNumber = isBank ? rawAccount : normalizePhone(rawAccount);
      const reference = `WBP${Date.now().toString(36).toUpperCase()}`;

      const result = await monimeRequest(
        cfg,
        "POST",
        "/payouts",
        {
          amount: { currency: "SLE", value: toMinor(amount) },
          destination: { type: isBank ? "bank" : "mobile_money", providerId, accountNumber },
          metadata: { purpose: "agent_withdrawal", agent: agent.agent_code || agent.id },
        },
        reference
      );

      const payment = await base44.entities.MonimePayment.create({
        reference,
        kind: "payout",
        channel: "payout",
        purpose: "agent_withdrawal",
        user_email: user.email,
        user_name: user.full_name || "",
        agent_id: agent.id,
        agent_email: agent.user_email,
        agent_name: agent.full_name,
        amount,
        currency: "NLe",
        value_minor: toMinor(amount),
        status: normalizeStatus(result.status),
        monime_id: result.id || "",
        destination_type: isBank ? "bank" : "mobile_money",
        destination_provider: providerId,
        destination_account: accountNumber,
        note: String(body.note || "").slice(0, 200),
      });

      return Response.json({ payment });
    }

    if (action === "refresh" || action === "refreshPending") {
      const syncOne = async (payment) => {
        if (!payment.monime_id) return payment;
        if (["completed", "cancelled", "expired", "failed"].includes(payment.status)) return payment;
        const result = await monimeRequest(cfg, "GET", statusPath(payment));
        const status = normalizeStatus(result.status);
        let updated = payment;
        if (status !== payment.status) {
          updated = await base44.entities.MonimePayment.update(payment.id, {
            status,
            failure_reason: result?.failureDetail?.message || "",
          });
        }
        if (status === "completed" && !updated.applied) {
          updated = await applyCompletion(base44.asServiceRole, updated);
        }
        return updated;
      };

      if (action === "refresh") {
        if (!body.id) return Response.json({ error: "id is required" }, { status: 400 });
        const payment = await base44.entities.MonimePayment
          .get(body.id)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!payment) return Response.json({ error: "Not found" }, { status: 404 });
        if (payment.user_email !== user.email && user.role !== "admin") {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }
        const updated = await syncOne(payment);
        return Response.json({ payment: updated });
      }

      const pending = rows(
        await base44.entities.MonimePayment.filter(
          { user_email: user.email, status: { $in: ["pending", "processing"] } },
          { sort: "-created_date", limit: 5 }
        )
      );
      const results = await Promise.allSettled(pending.map(syncOne));
      return Response.json({
        payments: results.filter((r) => r.status === "fulfilled").map((r) => r.value),
      });
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("monime function failed", error);
    if (error?.status === 401) {
      return Response.json(
        { error: "Monime rejected the saved access token. Replace MONIME_ACCESS_TOKEN with a current token from your Monime dashboard, then try again." },
        { status: 502 }
      );
    }
    if (error?.status === 403) {
      return Response.json(
        { error: `${messageOf(error)} — the Monime access token needs this permission.` },
        { status: 502 }
      );
    }
    return Response.json({ error: messageOf(error) }, { status: 500 });
  }
}