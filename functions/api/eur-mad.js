// EUR/MAD par défaut pour les versions antérieures du hub.
export async function onRequestGet({ request }) {
  const params = new URL(request.url).searchParams;
  const currency = params.get('quote') ?? 'MAD';
  if (!['MAD', 'USD', 'GBP', 'CHF'].includes(currency)) return Response.json({ error: 'unknown_currency' }, { status: 400 });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const requested = params.get('day');
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  const cutoff = requested === yesterday ? yesterday : today;
  const url = `https://api.frankfurter.dev/v2/rate/EUR/${currency}`;
  const signal = AbortSignal.timeout(7000);
  async function read(path) {
    const response = await fetch(path, { signal, cf: { cacheEverything: true, cacheTtl: 3600 } });
    if (!response.ok) throw new Error();
    const { date, base, quote, rate } = await response.json();
    if (base !== 'EUR' || quote !== currency || !Number.isFinite(rate) || rate <= 0 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) throw new Error();
    return { quote, date, rate };
  }
  try {
    let result = await read(url);
    if (result.date > cutoff) result = await read(`${url}?date=${cutoff}`);
    if (result.date > cutoff || Date.parse(cutoff) - Date.parse(result.date) > 6 * 86400000) throw new Error();
    return Response.json(result, { headers: { 'cache-control': 'public, max-age=3600' } });
  } catch {
    return Response.json({ error: 'rate_unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
