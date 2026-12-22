// Provider catalogue helpers. Providers only enter a price; Health Credits are
// worked out from it, so nobody has to price the same item twice.
// NLe 3 buys one Health Credit, the same rate the existing catalogue uses.
export const CREDIT_RATE = 3;

export const creditsFromPrice = (price) => Math.max(1, Math.round((Number(price) || 0) / CREDIT_RATE));

export const KINDS = [
  { id: "medicine", label: "Medicine" },
  { id: "supplement", label: "Supplement" },
  { id: "test", label: "Test or lab" },
  { id: "service", label: "Service" },
];

export const AUDIENCES = [
  { id: "all", label: "Everyone" },
  { id: "men", label: "Men" },
  { id: "women", label: "Women" },
  { id: "children", label: "Children" },
  { id: "elderly", label: "Elderly" },
];

export const CARE_TYPES = [
  { id: "preventive", label: "Preventive" },
  { id: "reactive", label: "Reactive" },
];

export const PRODUCT_STATUS = [
  { id: "active", label: "Live in the store" },
  { id: "draft", label: "Draft" },
];

export const defaultFulfilment = (provider) =>
  provider?.name ? `Collect at ${provider.name}${provider.city ? `, ${provider.city}` : ""}` : "Collect at the facility";