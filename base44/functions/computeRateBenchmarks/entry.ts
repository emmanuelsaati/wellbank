import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildBenchmark, serviceKey, guessPlanCategory, median, CREDIT_RATE } from '../../shared/rateBenchmark.ts';

const arr = (res) => (Array.isArray(res) ? res : res?.items || []);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const mode = body.mode === 'apply' ? 'apply' : 'compute';
    const now = new Date().toISOString();

    const [planRes, productRes, providerRes] = await Promise.all([
      base44.asServiceRole.entities.ProviderPlan.list({ limit: 500 }),
      base44.asServiceRole.entities.CareProduct.list({ limit: 500 }),
      base44.asServiceRole.entities.Provider.list({ limit: 300 }),
    ]);
    const planRows = arr(planRes);
    const productRows = arr(productRes);
    const providerRows = arr(providerRes);

    // Pool every provider's own quote under one service key.
    const groups = new Map();
    const addQuote = (bucket, category, label, quote) => {
      if (!(Number(quote.price) > 0)) return;
      const key = `item::${serviceKey(bucket, label)}`;
      if (!key || key === 'item::::') return;
      const group = groups.get(key) || { key, category: category || '', service_label: label || '', quotes: [] };
      if (!group.category && category) group.category = category;
      if (!group.service_label && label) group.service_label = label;
      group.quotes.push(quote);
      groups.set(key, group);
    };

    planRows.forEach((row) => {
      addQuote(row.category, row.category, row.service_label, {
        provider_id: row.provider_id || '',
        provider_name: row.provider_name || '',
        price: Number(row.tariff) || 0,
        credits: Number(row.credits) || 0,
        copay: Number(row.copay) || 0,
        source: 'provider_rate',
      });
    });

    productRows.forEach((row) => {
      addQuote(row.kind, row.category || row.kind, row.name, {
        provider_id: row.provider_id || '',
        provider_name: row.provider_name || '',
        price: Number(row.price) || 0,
        credits: Number(row.credits) || 0,
        copay: 0,
        source: 'catalog',
      });
    });

    const itemBenchmarks = [...groups.values()].map((g) => buildBenchmark(g)).filter(Boolean);

    // A second tier: the whole category pooled, which is what a plan rule covers.
    // Only kept once at least two providers have quoted inside it.
    const catGroups = new Map();
    groups.forEach((g) => {
      const c = String(g.category || '').trim().toLowerCase();
      if (!c) return;
      const entry = catGroups.get(c) || { category: g.category || '', quotes: [] };
      entry.quotes.push(...g.quotes);
      catGroups.set(c, entry);
    });
    const categoryBenchmarks = [...catGroups.values()]
      .map((g) =>
        buildBenchmark({
          key: `cat::${String(g.category).toLowerCase()}`,
          category: g.category,
          service_label: '',
          quotes: g.quotes,
        })
      )
      .filter((b) => b && b.providers_count >= 2);

    const benchmarks = [...itemBenchmarks, ...categoryBenchmarks].map((b) => ({
      ...b,
      scope: b.key.startsWith('cat::') ? 'category' : 'item',
    }));

    const existing = arr(await base44.asServiceRole.entities.RateBenchmark.list({ limit: 500 }));
    const byKey = new Map(existing.map((row) => [row.key, row]));
    const liveKeys = new Set(benchmarks.map((b) => b.key));
    const staleIds = existing.filter((row) => !liveKeys.has(row.key)).map((row) => row.id);
    if (staleIds.length) {
      await base44.asServiceRole.entities.RateBenchmark.deleteMany({ id: { $in: staleIds } });
    }

    const toCreate = [];
    const toUpdate = [];
    for (const b of benchmarks) {
      const current = byKey.get(b.key);
      const planCategory = current?.plan_category || guessPlanCategory(b.category);
      b.plan_category = planCategory;
      if (current) toUpdate.push({ id: current.id, ...b, computed_at: now });
      else toCreate.push({ ...b, computed_at: now, status: 'active' });
    }
    if (toCreate.length) await base44.asServiceRole.entities.RateBenchmark.bulkCreate(toCreate);
    if (toUpdate.length) await base44.asServiceRole.entities.RateBenchmark.bulkUpdate(toUpdate);

    let ratesUpdated = 0;
    let ratesCreated = 0;
    let plansAligned = 0;

    if (mode === 'apply') {
      const wanted = Array.isArray(body.keys) && body.keys.length ? new Set(body.keys) : null;
      const targets = benchmarks.filter((b) =>
        wanted ? wanted.has(b.key) : b.scope === 'category' || b.quotes_count >= 2
      );
      const verified = providerRows.filter((p) => p.status === 'verified');
      const currentPlans = arr(await base44.asServiceRole.entities.ProviderPlan.list({ limit: 500 }));

      const updates = [];
      const creates = [];
      for (const b of targets) {
        const covered = new Set();
        const isCategory = b.scope === 'category';
        for (const row of currentPlans) {
          const rowKey = isCategory
            ? `cat::${String(row.category || '').trim().toLowerCase()}`
            : `item::${serviceKey(row.category, row.service_label)}`;
          if (rowKey !== b.key) continue;
          covered.add(row.provider_id || row.provider_name);
          const unchanged =
            Number(row.tariff) === b.median_price &&
            Number(row.credits) === b.credits &&
            Number(row.copay) === b.copay;
          if (unchanged) continue;
          updates.push({
            id: row.id,
            tariff: b.median_price,
            credits: b.credits,
            copay: b.copay,
            pricing_source: 'median',
            benchmark_key: b.key,
            median_price: b.median_price,
            applied_at: now,
          });
        }
        // Bring providers who never quoted onto the same pooled rate.
        if (!isCategory && b.quotes_count >= 2 && creates.length < 200) {
          for (const provider of verified) {
            const tag = provider.id || provider.name;
            if (covered.has(tag)) continue;
            if (creates.length >= 200) break;
            creates.push({
              provider_id: provider.id,
              provider_name: provider.name,
              provider_email: provider.user_email || provider.contact_email || '',
              category: b.category,
              service_label: b.service_label,
              tariff: b.median_price,
              credits: b.credits,
              copay: b.copay,
              status: 'active',
              pricing_source: 'median',
              benchmark_key: b.key,
              median_price: b.median_price,
              applied_at: now,
              notes: 'Set automatically from the pooled provider median',
            });
          }
        }
      }

      // Move each plan's own rule for that category onto the pooled median too.
      const planUpdates = [];
      if (body.align_plans !== false && targets.length) {
        const itemMap = new Map();
        const catMap = new Map();
        for (const b of targets) {
          const c = String(b.plan_category || '').trim().toLowerCase();
          if (!c) continue;
          if (b.scope === 'category') {
            catMap.set(c, [b]);
            continue;
          }
          const list = itemMap.get(c) || [];
          list.push(b);
          itemMap.set(c, list);
        }
        const ruleSource = new Map([...itemMap, ...catMap]);

        const plans = arr(await base44.asServiceRole.entities.Plan.list({ limit: 100 }));
        for (const plan of plans) {
          const rules = Array.isArray(plan.service_rules) ? plan.service_rules : [];
          let changed = false;
          const next = rules.map((rule) => {
            const list = ruleSource.get(String(rule.category || '').trim().toLowerCase());
            if (!list || !list.length) return rule;
            const price = median(list.map((b) => b.median_price));
            const credits = Math.max(1, Math.round(price / CREDIT_RATE));
            const copays = list.map((b) => Number(b.copay)).filter((v) => v > 0);
            const copay = copays.length ? Math.round(median(copays) * 100) / 100 : Number(rule.copay) || 0;
            if (Number(rule.credits) === credits && Number(rule.copay) === copay) return rule;
            changed = true;
            return { ...rule, credits, copay };
          });
          if (changed) planUpdates.push({ id: plan.id, service_rules: next });
        }
      }

      if (body.dry_run) {
        return Response.json({
          ok: true,
          mode,
          dry_run: true,
          benchmarks: benchmarks.length,
          rates_updated: updates.length,
          rates_created: creates.length,
          plans_aligned: planUpdates.length,
        });
      }

      if (updates.length) {
        await base44.asServiceRole.entities.ProviderPlan.bulkUpdate(updates);
        ratesUpdated = updates.length;
      }
      if (creates.length) {
        await base44.asServiceRole.entities.ProviderPlan.bulkCreate(creates);
        ratesCreated = creates.length;
      }
      if (planUpdates.length) {
        await base44.asServiceRole.entities.Plan.bulkUpdate(planUpdates);
        plansAligned = planUpdates.length;
      }
    }

    return Response.json({
      ok: true,
      mode,
      benchmarks: benchmarks.length,
      created: toCreate.length,
      updated: toUpdate.length,
      rates_updated: ratesUpdated,
      rates_created: ratesCreated,
      plans_aligned: plansAligned,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}