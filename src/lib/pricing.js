/**
 * Wellbank pricing / eligibility engine.
 *
 * Every calculation resolves against the member's active plan (and its rule
 * version) at the moment of the request, and returns a pricing snapshot that is
 * stored on the transaction so later rule changes never rewrite history.
 */

export const DEFAULT_CATEGORY = "General consultation";

export function planRule(plan, category) {
  const rules = plan?.service_rules || [];
  return rules.find((r) => r.category === category) || null;
}

export function effectiveCredits(rule, provider) {
  if (!rule) return 0;
  const adjustment = Number(provider?.rate_adjustment_pct) || 0;
  const credits = Number(rule.credits) || 0;
  const adjusted = credits * (1 - adjustment / 100);
  return Math.max(1, Math.round(adjusted));
}

/**
 * @returns {{
 *   covered: boolean, reason: string, credits: number, copay: number,
 *   currency: string, limit: number, usedInCategory: number,
 *   remainingLimit: number, snapshot: object
 * }}
 */
export function calculatePricing({
  plan,
  provider,
  category,
  availableCredits = 0,
  usedInCategory = 0,
  requestedAmount = 0,
  memberStatus = "active",
}) {
  const currency = plan?.currency || "NLe";
  const valuePerCredit = Number(plan?.credit_value_nle) || 1;
  const rule = planRule(plan, category);
  const base = {
    currency,
    credits: 0,
    copay: 0,
    limit: rule?.annual_limit || 0,
    usedInCategory,
    remainingLimit: Math.max(0, (rule?.annual_limit || 0) - usedInCategory),
    covered: false,
    reason: "",
  };

  if (!plan) {
    return { ...base, reason: "You do not have an active plan attached to your account." };
  }
  if (memberStatus !== "active") {
    return {
      ...base,
      reason: "Your account is not active yet. Cover is checked again once it is activated.",
    };
  }
  if (!rule) {
    return { ...base, reason: `Your plan does not cover ${category.toLowerCase()}.` };
  }

  const credits = effectiveCredits(rule, provider);
  const copay = Number(rule.copay) || 0;
  const remainingLimit = base.remainingLimit;

  if (remainingLimit > 0 && usedInCategory + credits > remainingLimit) {
    return {
      ...base,
      credits,
      copay,
      reason: `This service exceeds your ${category.toLowerCase()} limit for the year (${remainingLimit} Health Credits left).`,
      snapshot: buildSnapshot({ plan, provider, category, credits, copay, valuePerCredit, currency, rule, availableCredits, usedInCategory, requestedAmount, outcome: "limit_exceeded" }),
    };
  }

  if (availableCredits < credits) {
    return {
      ...base,
      credits,
      copay,
      reason: `You need ${credits} Health Credits but only ${availableCredits} are available.`,
      snapshot: buildSnapshot({ plan, provider, category, credits, copay, valuePerCredit, currency, rule, availableCredits, usedInCategory, requestedAmount, outcome: "insufficient_credits" }),
    };
  }

  return {
    covered: true,
    reason: "Within your plan rules and available credits.",
    currency,
    credits,
    copay,
    limit: rule.annual_limit || 0,
    usedInCategory,
    remainingLimit: Math.max(0, remainingLimit - credits),
    snapshot: buildSnapshot({ plan, provider, category, credits, copay, valuePerCredit, currency, rule, availableCredits, usedInCategory, requestedAmount, outcome: "approved" }),
  };
}

function buildSnapshot({
  plan,
  provider,
  category,
  credits,
  copay,
  valuePerCredit,
  currency,
  rule,
  availableCredits,
  usedInCategory,
  requestedAmount,
  outcome,
}) {
  return {
    computed_at: new Date().toISOString(),
    plan_id: plan.id,
    plan_name: plan.name,
    plan_version: plan.version || 1,
    category,
    rule: {
      category: rule?.category,
      credits: rule?.credits,
      copay: rule?.copay,
      annual_limit: rule?.annual_limit,
    },
    provider_id: provider?.id || "",
    provider_name: provider?.name || "",
    provider_rate_adjustment_pct: Number(provider?.rate_adjustment_pct) || 0,
    credit_value_nle: valuePerCredit,
    credits_required: credits,
    copay,
    currency,
    healthcare_value: credits * valuePerCredit + copay,
    requested_amount: Number(requestedAmount) || 0,
    available_credits_at_request: availableCredits,
    used_in_category_at_request: usedInCategory,
    outcome,
    rule_version: plan.version || 1,
  };
}