import { base44 } from "@/api/base44Client";
import { makeReference, randomCode, logEvent, notify, money } from "@/lib/wb";

/**
 * Community agents act as a payment point: they collect cash for a member's
 * account, and they pay providers on behalf of a member at the point of care.
 * Every action writes the operational record plus the agent's own ledger entry.
 */

export async function processServicePayment({ actor, agent, member, hpa, plan, provider, category, description, pricing }) {
  const now = new Date().toISOString();
  const reference = makeReference("SR");
  const authCode = `AUT-${randomCode(6)}`;
  const receiptNumber = `WB-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const totalValue = Number(pricing?.snapshot?.healthcare_value) || 0;

  const request = await base44.entities.ServiceRequest.create({
    reference,
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    member_code: member.member_code,
    hpa_id: hpa?.id || "",
    provider_id: provider.id,
    provider_name: provider.name,
    provider_email: provider.user_email || provider.contact_email || "",
    category,
    service_label: category,
    description: description || "",
    requested_amount: totalValue,
    credits: pricing.credits,
    copay: pricing.copay,
    currency: pricing.currency,
    status: "completed",
    authorization_code: authCode,
    verified_via: "code",
    requested_by_email: actor.email,
    requested_by_role: "agent",
    pricing_snapshot: pricing.snapshot,
    approved_at: now,
    completed_at: now,
  });

  const tx = await base44.entities.Transaction.create({
    reference: makeReference("TX"),
    receipt_number: receiptNumber,
    service_request_id: request.id,
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    member_code: member.member_code,
    provider_id: provider.id,
    provider_name: provider.name,
    provider_email: provider.user_email || provider.contact_email || "",
    category,
    service_label: category,
    credits_consumed: pricing.credits,
    copay_amount: pricing.copay,
    total_value: totalValue,
    currency: pricing.currency,
    status: "settled",
    pricing_snapshot: pricing.snapshot || {},
    settled_at: now,
  });

  await base44.entities.CreditLedger.create({
    hpa_id: hpa?.id || "",
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    event: "consume",
    credits: pricing.credits,
    service_request_id: request.id,
    service_label: category,
    reference: receiptNumber,
    note: `Paid at ${provider.name} through agent ${agent.full_name}`,
    actor_email: actor.email,
    actor_role: "agent",
    rule_version: plan?.version || 1,
  });

  await base44.entities.AgentTransaction.create({
    reference: makeReference("AG"),
    agent_id: agent.id,
    agent_email: agent.user_email,
    agent_name: agent.full_name,
    agent_code: agent.agent_code,
    type: "service_payment",
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    member_code: member.member_code,
    provider_id: provider.id,
    provider_name: provider.name,
    category,
    service_label: category,
    amount: pricing.copay,
    copay: pricing.copay,
    credits: pricing.credits,
    currency: pricing.currency,
    payment_method: "cash",
    status: "completed",
    service_request_id: request.id,
    transaction_id: tx.id,
    receipt_number: receiptNumber,
    note: `${category} for ${member.full_name}${pricing.copay ? ` · co-payment collected` : ""}`,
  });

  await base44.entities.CommunityAgent.update(agent.id, {
    total_processed: (Number(agent.total_processed) || 0) + totalValue,
    members_served: (Number(agent.members_served) || 0) + 1,
  });

  await logEvent({
    actor,
    action: "agent.payment_processed",
    entity: "Transaction",
    entityId: tx.id,
    details: `${category} for ${member.full_name} at ${provider.name} via agent ${agent.agent_code}`,
  });

  await notify({
    email: member.user_email,
    title: "Payment completed",
    body: `${category} at ${provider.name} is settled. ${pricing.credits} Health Credits used, co-payment ${money(pricing.copay, pricing.currency)} collected by ${agent.full_name}.`,
    type: "receipt",
    link: "/app/transactions",
  });

  return { request, tx, receiptNumber };
}

export async function collectCash({ actor, agent, member, hpa, plan, amount, method = "cash", note = "" }) {
  const now = new Date().toISOString();
  const reference = makeReference("CN");
  const valuePerCredit = Number(plan?.credit_value_nle) || 1;
  const credits = Math.max(0, Math.round(amount / valuePerCredit));
  const period = now.slice(0, 7);

  const contribution = await base44.entities.Contribution.create({
    reference,
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    org_id: member.org_id || "",
    org_name: member.org_name || "",
    plan_id: member.plan_id || "",
    plan_name: member.plan_name || "",
    amount,
    currency: plan?.currency || "NLe",
    period,
    type: "member",
    status: "received",
    paid_date: now,
    method,
    credits_released: credits,
  });

  if (credits > 0) {
    await base44.entities.CreditLedger.create({
      hpa_id: hpa?.id || "",
      member_id: member.id,
      member_email: member.user_email,
      member_name: member.full_name,
      event: "grant",
      credits,
      source: "agent_collection",
      reference,
      note: `Cash received by agent ${agent.full_name} (${agent.agent_code})${note ? ` · ${note}` : ""}`,
      actor_email: actor.email,
      actor_role: "agent",
      rule_version: plan?.version || 1,
    });
  }

  await base44.entities.AgentTransaction.create({
    reference: makeReference("AG"),
    agent_id: agent.id,
    agent_email: agent.user_email,
    agent_name: agent.full_name,
    agent_code: agent.agent_code,
    type: "cash_in",
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    member_code: member.member_code,
    amount,
    credits,
    currency: plan?.currency || "NLe",
    payment_method: method,
    status: "completed",
    note: note || `Cash received from ${member.full_name}`,
  });

  await base44.entities.CommunityAgent.update(agent.id, {
    float_balance: (Number(agent.float_balance) || 0) + amount,
    total_collected: (Number(agent.total_collected) || 0) + amount,
  });

  await logEvent({
    actor,
    action: "agent.cash_collected",
    entity: "Contribution",
    entityId: contribution.id,
    details: `${money(amount)} received from ${member.full_name} by agent ${agent.agent_code} · ${credits} HC released`,
  });

  await notify({
    email: member.user_email,
    title: "Payment received",
    body: `${money(amount, plan?.currency || "NLe")} received by ${agent.full_name}. ${credits} Health Credits added to your account.`,
    type: "credits",
    link: "/app/credits",
  });

  return { contribution, credits };
}