import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays, zonedDayBounds, zonedTimeToUtc, zonedToday } from '@perso/shared';
import type { Env } from './env';
import { getAccessToken, listEvents, type GoogleEvent } from './google';

/** Jours synchronisés : aujourd'hui + 6 jours (le front peut regarder demain). */
const WINDOW_DAYS = 7;

function toRow(env: Env, calendarId: string, e: GoogleEvent) {
  const allDay = !e.start.dateTime;
  const startsAt = allDay
    ? zonedTimeToUtc(e.start.date!, '00:00', env.TIMEZONE)
    : new Date(e.start.dateTime!);
  const endsAt = allDay ? zonedTimeToUtc(e.end.date!, '00:00', env.TIMEZONE) : new Date(e.end.dateTime!);
  return {
    user_id: env.OWNER_USER_ID,
    calendar_id: calendarId,
    google_event_id: e.id,
    title: e.summary ?? '(sans titre)',
    location: e.location ?? null,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    all_day: allDay,
  };
}

/**
 * Copie les événements Google de la fenêtre dans day_events : upsert des
 * présents, suppression de ceux qui ont disparu (annulés, supprimés).
 */
export async function syncCalendar(env: Env, db: SupabaseClient): Promise<{ upserted: number; deleted: number }> {
  const today = zonedToday(env.TIMEZONE);
  const [from] = zonedDayBounds(today, env.TIMEZONE);
  const [to] = zonedDayBounds(addDays(today, WINDOW_DAYS), env.TIMEZONE);
  const token = await getAccessToken(env);
  const calendars = env.GOOGLE_CALENDAR_IDS.split(',').map((s) => s.trim()).filter(Boolean);

  let upserted = 0;
  let deleted = 0;
  for (const calendarId of calendars) {
    const events = (await listEvents(token, calendarId, from, to)).filter((e) => e.status !== 'cancelled');
    const rows = events.map((e) => toRow(env, calendarId, e));

    if (rows.length > 0) {
      const { error } = await db
        .from('day_events')
        .upsert(rows, { onConflict: 'user_id,calendar_id,google_event_id' });
      if (error) throw new Error(`upsert day_events: ${error.message}`);
      upserted += rows.length;
    }

    // Supprime ce qui, dans la fenêtre, n'existe plus chez Google.
    let del = db
      .from('day_events')
      .delete({ count: 'exact' })
      .eq('user_id', env.OWNER_USER_ID)
      .eq('calendar_id', calendarId)
      .gte('starts_at', from.toISOString())
      .lt('starts_at', to.toISOString());
    if (rows.length > 0) {
      const ids = rows.map((r) => `"${r.google_event_id.replace(/"/g, '')}"`).join(',');
      del = del.not('google_event_id', 'in', `(${ids})`);
    }
    const { error, count } = await del;
    if (error) throw new Error(`purge day_events: ${error.message}`);
    deleted += count ?? 0;
  }
  return { upserted, deleted };
}
