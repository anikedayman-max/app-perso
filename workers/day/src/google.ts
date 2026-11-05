import type { Env } from './env';

export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

/**
 * Échange le refresh token contre un access token (valable ~1 h).
 * Si Google répond invalid_grant : le refresh token est révoqué ou a
 * expiré (app OAuth restée en "Testing" -> 7 jours, CLAUDE.md §8).
 */
export async function getAccessToken(env: Env): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: env.GOOGLE_REFRESH_TOKEN,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    const hint = body.includes('invalid_grant')
      ? ' -> refresh token révoqué/expiré : refaire le jeton (app OAuth bien en "In production" ?)'
      : '';
    throw new Error(`Google token ${res.status}${hint}: ${body.slice(0, 200)}`);
  }
  return ((await res.json()) as { access_token: string }).access_token;
}

/**
 * Événements d'un agenda sur [timeMin, timeMax[. `fields` limite la réponse
 * aux champs utiles : moins d'octets à parser = moins de CPU (10 ms en Free).
 */
export async function listEvents(
  accessToken: string,
  calendarId: string,
  timeMin: Date,
  timeMax: Date,
): Promise<GoogleEvent[]> {
  const out: GoogleEvent[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
      fields: 'items(id,status,summary,location,start,end),nextPageToken',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
      { headers: { authorization: `Bearer ${accessToken}` } },
    );
    if (!res.ok) throw new Error(`Google Calendar ${calendarId} ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = (await res.json()) as { items?: GoogleEvent[]; nextPageToken?: string };
    out.push(...(data.items ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return out;
}
