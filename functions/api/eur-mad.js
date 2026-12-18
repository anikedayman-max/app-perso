// EUR/MAD par défaut pour les versions antérieures du hub.
export async function onRequestGet({ request }) {
  const currency = new URL(request.url).searchParams.get('quote') ?? 'MAD';
  if (!['MAD', 'USD', 'GBP', 'CHF'].includes(currency)) return Response.json({ error: 'unknown_currency' }, { status: 400 });
  try {
    const response = await fetch(`https://api.frankfurter.dev/v2/rate/EUR/${currency}`, {
      signal: AbortSignal.timeout(6000),
      cf: { cacheEverything: true, cacheTtl: 3600 },
    });
    if (!response.ok) throw new Error();
    const { date, base, quote, rate } = await response.json();
    const age = Date.now() - Date.parse(date + 'T00:00:00Z');
    if (base !== 'EUR' || quote !== currency || !Number.isFinite(rate) || rate <= 0 ||
        !Number.isFinite(age) || age < -86400000 || age > 7 * 86400000) throw new Error();
    return Response.json({ quote, date, rate }, { headers: { 'cache-control': 'public, max-age=3600' } });
  } catch {
    return Response.json({ error: 'rate_unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
