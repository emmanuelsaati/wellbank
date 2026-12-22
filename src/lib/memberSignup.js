import { base44 } from "@/api/base44Client";
import { normalizePhone } from "@/lib/phone";

/**
 * A member without an email still signs in with their number. The account itself
 * needs an address that can receive the code, so it borrows the agent's address
 * with a tag per number: every member gets their own unique account, and every
 * code still lands in the agent's inbox.
 */
export function accountEmailFor(agentEmail, phone) {
  const clean = String(agentEmail || "").trim();
  const at = clean.lastIndexOf("@");
  if (at < 1) throw new Error("Your agent account has no email address on file.");
  const local = clean.slice(0, at).split("+")[0];
  const domain = clean.slice(at + 1);
  const digits = normalizePhone(phone);
  return `${local}+wb${digits}@${domain}`;
}

export async function phoneTaken(normalized) {
  if (!normalized) return false;
  const takenIn = async (entity) => {
    const result = await entity.filter({ phone_normalized: normalized }, { limit: 1 });
    const found = Array.isArray(result) ? result : result?.items || [];
    return found.length > 0;
  };
  return (await takenIn(base44.entities.Member)) || (await takenIn(base44.entities.CommunityAgent));
}

const memberCode = () => `WB-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

/** Creates the member profile and their health payment account, ready for a plan. */
export async function createMemberProfile({ accountEmail, fullName, phone, agent }) {
  const normalized = normalizePhone(phone);
  const code = memberCode();
  const member = await base44.entities.Member.create({
    user_email: accountEmail,
    full_name: fullName.trim(),
    phone: phone.trim(),
    phone_normalized: normalized,
    member_code: code,
    status: "active",
    funding_type: "member",
    city: agent?.city || "",
    notes: `Registered by community agent ${agent?.full_name || ""} (${agent?.user_email || ""})`.trim(),
  });

  await base44.entities.HealthPaymentAccount.create({
    account_number: `HPA-${code}`,
    member_id: member.id,
    member_email: accountEmail,
    member_name: fullName.trim(),
    member_code: code,
    sponsor_type: "member",
    status: "pending",
    currency: "NLe",
    credit_value_nle: 1,
    annual_grant: 0,
  });

  return member;
}