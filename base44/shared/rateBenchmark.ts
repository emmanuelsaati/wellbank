// Pooled provider-rate maths. Every provider quotes its own price for a service
// or product; this module turns the quotes for one service into a single
// benchmark: the median (robust to one clinic charging double), the spread
// around it, a confidence score, and the outliers that sit outside the band.

export const CREDIT_RATE = 3;

const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function normKey(category, label) {
  const c = String(category || "").trim().toLowerCase();
  const l = String(label || "").trim().toLowerCase();
  return `${c}::${l}`;
}

// Packaging words and bare counts say nothing about which service it is, so two
// providers describing the same item ("Paracetamol 500mg 20 tablets" and
// "Paracetamol 500mg pack") land on the same benchmark key.
const NOISE = new Set([
  "pack", "packs", "packet", "packets", "tablet", "tablets", "tab", "tabs",
  "capsule", "capsules", "box", "boxes", "bottle", "bottles", "sachet",
  "sachets", "strip", "strips", "piece", "pieces", "pcs", "pc", "of", "and",
  "the", "with", "for", "per", "a", "an", "x", "plus", "size", "small",
  "medium", "large", "each", "unit", "units",
]);

export function serviceKey(category, label) {
  const c = String(category || "").trim().toLowerCase();
  const tokens = String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((t) => !NOISE.has(t))
    .filter((t) => !/^\d{1,3}$/.test(t));
  const signature = [...new Set(tokens)].sort().slice(0, 3).join(" ");
  return `${c}::${signature || "general"}`;
}

const PLAN_HINTS = [
  [/screen|diagnos|laborator|test/i, "Laboratory tests"],
  [/pharmac|medicin|supplement|drug/i, "Medicines"],
  [/dental|tooth|oral/i, "Dental care"],
  [/matern|antenatal|pregnan|obstetric/i, "Maternity care"],
  [/optical|eye|vision/i, "Optical care"],
  [/consult/i, "General consultation"],
  [/emergenc|accident|trauma/i, "Emergency care"],
  [/home care|nursing|outpatient|immunis|immuniz|chronic/i, "Outpatient care"],
];

// A provider prices in its own words ("Screening", "Pharmacy"); a plan pays by
// its own line ("Laboratory tests", "Medicines"). This is the first guess at the
// plan line a pooled rate belongs to.
export function guessPlanCategory(category) {
  const value = String(category || "").trim();
  if (!value) return "";
  const hit = PLAN_HINTS.find(([pattern]) => pattern.test(value));
  return hit ? hit[1] : "";
}

export function median(values) {
  const list = (values || [])
    .map(Number)
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);
  if (!list.length) return 0;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

export function quantile(sorted, q) {
  const list = sorted || [];
  if (!list.length) return 0;
  const pos = (list.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (list[base + 1] !== undefined) return list[base] + rest * (list[base + 1] - list[base]);
  return list[base];
}

const deviation = (price, reference) =>
  reference ? Math.round(((Number(price) - reference) / reference) * 1000) / 10 : 0;

export function buildBenchmark({ key, category, service_label, quotes }) {
  const priced = (quotes || [])
    .filter((q) => Number(q.price) > 0)
    .sort((a, b) => Number(a.price) - Number(b.price));
  if (!priced.length) return null;

  const prices = priced.map((q) => Number(q.price));
  const q1 = round2(quantile(prices, 0.25));
  const q3 = round2(quantile(prices, 0.75));
  const iqr = round2(q3 - q1);
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;

  const kept = priced.filter((q) => Number(q.price) >= lowFence && Number(q.price) <= highFence);
  const pool = kept.length ? kept : priced;

  const medianPrice = round2(median(pool.map((q) => q.price)));
  const meanPrice = round2(pool.reduce((sum, q) => sum + Number(q.price), 0) / pool.length);
  const spreadPct = medianPrice ? Math.round((iqr / medianPrice) * 100) : 0;

  const providerSet = new Set(priced.map((q) => q.provider_id || q.provider_name || "unknown"));
  const outliers = priced
    .filter((q) => !kept.includes(q))
    .map((q) => ({
      provider_name: q.provider_name || "Unnamed provider",
      price: round2(q.price),
      deviation_pct: deviation(q.price, medianPrice),
    }));

  const quotedCredits = pool.map((q) => Number(q.credits)).filter((v) => v > 0);
  const credits = quotedCredits.length
    ? Math.max(1, Math.round(median(quotedCredits)))
    : Math.max(1, Math.round(medianPrice / CREDIT_RATE));

  const quotedCopay = pool.map((q) => Number(q.copay)).filter((v) => v > 0);
  const copay = quotedCopay.length ? round2(median(quotedCopay)) : 0;

  const sampleScore = Math.min(1, priced.length / 5);
  const dispersionScore = Math.max(0, 1 - Math.min(1, spreadPct / 100 / 0.6));
  const confidence = Math.round(100 * Math.pow(sampleScore, 0.6) * dispersionScore);
  const consistency =
    priced.length < 3 ? "thin" : spreadPct < 15 ? "tight" : spreadPct < 40 ? "fair" : "wide";

  return {
    key,
    category: category || "",
    service_label: service_label || "",
    quotes_count: priced.length,
    providers_count: providerSet.size,
    median_price: medianPrice,
    mean_price: meanPrice,
    min_price: round2(prices[0]),
    max_price: round2(prices[prices.length - 1]),
    q1_price: q1,
    q3_price: q3,
    iqr_price: iqr,
    spread_pct: spreadPct,
    confidence,
    consistency,
    outliers_count: outliers.length,
    outliers,
    quotes: priced.map((q) => ({
      provider_id: q.provider_id || "",
      provider_name: q.provider_name || "Unnamed provider",
      price: round2(q.price),
      source: q.source || "",
      deviation_pct: deviation(q.price, medianPrice),
    })),
    credits,
    copay,
    note: `${pool.length} of ${priced.length} quotes sit inside the median band`,
  };
}