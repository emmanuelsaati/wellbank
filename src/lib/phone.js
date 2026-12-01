export function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("232")) return digits;
  if (digits.startsWith("0")) return `232${digits.slice(1)}`;
  if (digits.length === 8) return `232${digits}`;
  return digits;
}

export function phoneMatches(a, b) {
  const left = normalizePhone(a);
  const right = normalizePhone(b);
  if (!left || !right) return false;
  return left === right || left.slice(-8) === right.slice(-8);
}

export function phoneTail(raw, length = 7) {
  return normalizePhone(raw).slice(-length);
}