import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { serviceKey } from '../../shared/rateBenchmark.ts';

// A provider pricing a new item may see the pooled network median, but never
// another provider's own quote. Aggregate only, and only once two or more
// providers have priced it.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    const kind = String(body.kind || '').trim();
    const category = String(body.category || '').trim();
    if (name.length < 3) return Response.json({ available: false });

    const itemKey = kind ? `item::${serviceKey(kind, name)}` : '';
    const catKey = category ? `cat::${category.toLowerCase()}` : '';
    const keys = [itemKey, catKey].filter(Boolean);
    if (!keys.length) return Response.json({ available: false });

    const found = await base44.asServiceRole.entities.RateBenchmark.filter(
      { key: { $in: keys } },
      { limit: 5 }
    );
    const rows = Array.isArray(found) ? found : found?.items || [];
    const item = rows.find((b) => b.key === itemKey);
    const cat = rows.find((b) => b.key === catKey);
    // Prefer the exact item; fall back to the whole group when only one
    // provider has priced that item so far.
    const match = [item, cat].find((b) => b && Number(b.providers_count) >= 2) || null;

    if (!match) {
      return Response.json({
        available: false,
        providers_count: Number(item?.providers_count || cat?.providers_count) || 0,
      });
    }

    return Response.json({
      available: true,
      scope: match.scope || 'item',
      median_price: Number(match.median_price) || 0,
      low: Number(match.q1_price) || 0,
      high: Number(match.q3_price) || 0,
      providers_count: Number(match.providers_count) || 0,
      confidence: Number(match.confidence) || 0,
      credits: Number(match.credits) || 0,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}