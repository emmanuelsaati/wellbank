// Monime provider IDs for Sierra Leone payout destinations.
export const MOBILE_MONEY_PROVIDERS = [
  { id: "m17", name: "Orange Money" },
  { id: "m18", name: "Africell Money" },
  { id: "m13", name: "QMoney" },
];

export const BANK_PROVIDERS = [
  { id: "slb001", name: "Sierra Leone Commercial Bank" },
  { id: "slb002", name: "Rokel Commercial Bank" },
];

export const PAYOUT_PROVIDERS = [...MOBILE_MONEY_PROVIDERS, ...BANK_PROVIDERS];

export const isBankProvider = (id) => String(id || "").startsWith("slb");