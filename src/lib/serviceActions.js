import { base44 } from "@/api/base44Client";
import { makeReference, randomCode, logEvent, notify, hc, money } from "@/lib/wb";

export async function authoriseRequest({
  actor,
  provider,
  member,
  hpa,
  plan,
  pricing,
  category,
  description,
  via = "code",
  tokenId,
}) {
  const reference = makeReference("SR");
  const authCode = `AUT-${randomCode(6)}`;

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
    requested_amount: pricing.snapshot?.healthcare_value || 0,
    credits: pricing.credits,
    copay: pricing.copay,
    currency: pricing.currency,
    status: "approved",
    authorization_code: authCode,
    verified_via: via,
    requested_by_email: actor.email,
    requested_by_role: actor.role === "admin" ? "admin" : "provider",
    pricing_snapshot: pricing.snapshot,
    approved_at: new Date().toISOString(),
  });

  await base44.entities.CreditLedger.create({
    hpa_id: hpa?.id || "",
    member_id: member.id,
    member_email: member.user_email,
    member_name: member.full_name,
    event: "reserve",
    credits: pricing.credits,
    service_request_id: request.id,
    service_label: category,
    reference,
    note: `Reserved for ${category} at ${provider.name}`,
    actor_email: actor.email,
    actor_role: "provider",
    rule_version: plan?.version || 1,
  });

  if (tokenId) {
    await base44.entities.VerificationToken.update(tokenId, { status: "used" }).catch(() => null);
  }

  await logEvent({
    actor,
    action: "authorisation.approved",
    entity: "ServiceRequest",
    entityId: request.id,
    details: `${category} · ${pricing.credits} HC held for ${member.full_name} at ${provider.name}`,
  });

  await notify({
    email: member.user_email,
    title: "Care authorised",
    body: `${pricing.credits} Health Credits held for ${category.toLowerCase()} at ${provider.name}. Co-payment ${money(pricing.copay, pricing.currency)}.`,
    type: "authorization",
    link: "/app/transactions",
  });

  return request;
}

export async function completeService({ actor, request, evidenceUrl = "" }) {
  const receiptNumber = `WB-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const now = new Date().toISOString();

  const tx = await base44.entities.Transaction.create({
    reference: makeReference("TX"),
    receipt_number: receiptNumber,
    service_request_id: request.id,
    member_id: request.member_id,
    member_email: request.member_email,
    member_name: request.member_name,
    member_code: request.member_code,
    provider_id: request.provider_id,
    provider_name: request.provider_name,
    provider_email: request.provider_email,
    category: request.category,
    service_label: request.service_label,
    credits_consumed: request.credits || 0,
    copay_amount: request.copay || 0,
    total_value: request.pricing_snapshot?.healthcare_value || 0,
    currency: request.currency || "NLe",
    status: "settled",
    pricing_snapshot: request.pricing_snapshot || {},
    evidence_url: evidenceUrl,
    settled_at: now,
  });

  await base44.entities.CreditLedger.create({
    hpa_id: request.hpa_id,
    member_id: request.member_id,
    member_email: request.member_email,
    member_name: request.member_name,
    event: "consume",
    credits: request.credits || 0,
    service_request_id: request.id,
    service_label: request.category,
    reference: receiptNumber,
    note: `Service completed at ${request.provider_name}`,
    actor_email: actor.email,
    actor_role: "provider",
  });

  await base44.entities.ServiceRequest.update(request.id, {
    status: "completed",
    completed_at: now,
  });

  await logEvent({
    actor,
    action: "service.completed",
    entity: "Transaction",
    entityId: tx.id,
    details: `${request.category} for ${request.member_name} · ${hc(request.credits)} HC · receipt ${receiptNumber}`,
  });

  await notify({
    email: request.member_email,
    title: "Receipt ready",
    body: `${request.category} at ${request.provider_name} is settled. ${hc(request.credits)} Health Credits used.`,
    type: "receipt",
    link: "/app/transactions",
  });

  return tx;
}

export async function rejectRequest({ actor, request, reason }) {
  await base44.entities.ServiceRequest.update(request.id, {
    status: "rejected",
    rejection_reason: reason || "Rejected by provider",
  });

  if (request.status === "approved" && request.credits) {
    await base44.entities.CreditLedger.create({
      hpa_id: request.hpa_id,
      member_id: request.member_id,
      member_email: request.member_email,
      member_name: request.member_name,
      event: "release",
      credits: request.credits,
      service_request_id: request.id,
      service_label: request.category,
      reference: request.reference,
      note: `Reservation released — ${reason || "request rejected"}`,
      actor_email: actor.email,
      actor_role: "provider",
    });
  }

  await logEvent({
    actor,
    action: "authorisation.rejected",
    entity: "ServiceRequest",
    entityId: request.id,
    details: `${request.category} rejected · ${reason || "no reason given"}`,
    severity: "warning",
  });

  await notify({
    email: request.member_email,
    title: "Request not approved",
    body: `${request.category} at ${request.provider_name} was not approved. ${reason || ""}`,
    type: "authorization",
    link: "/app/transactions",
  });
}