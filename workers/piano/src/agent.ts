import type { SupabaseClient } from '@supabase/supabase-js';
import {
  JAM_PRESETS,
  MODES,
  PHRASES,
  RHYTHM_BY_ID,
  TECHNIQUES,
  WORKSHOPS,
  addDays,
  buildPianoPlan,
  mondayOf,
  phraseMastery,
  pianoLog,
  pianoPlanOutput,
  pianoProfile,
  zonedToday,
  type PianoPlanOutput,
} from '@perso/shared';
import type { Env } from './env';

/**
 * Endpoints de l'agent hebdomadaire "coach piano" (tâche planifiée Claude,
 * sur l'abonnement). Périmètre du jeton : lire le contexte, déposer le plan
 * d'une semaine. Rien d'autre.
 */

/** Le dimanche : la semaine qui commence demain ; sinon la semaine en cours. */
export const targetWeek = (env: Env) => mondayOf(addDays(zonedToday(env.TIMEZONE), 1));

async function readProfile(env: Env, db: SupabaseClient) {
  const { data, error } = await db.from('piano_profile').select('*').eq('user_id', env.OWNER_USER_ID).maybeSingle();
  if (error) throw new Error(`lecture piano_profile: ${error.message}`);
  if (!data) throw new Error('no_profile');
  return pianoProfile.row.parse(data);
}

export async function agentContext(env: Env, db: SupabaseClient) {
  const profile = await readProfile(env, db);
  const week = targetWeek(env);

  const { data: rows, error } = await db
    .from('piano_log')
    .select('*')
    .eq('user_id', env.OWNER_USER_ID)
    .gte('day', addDays(week, -56))
    .order('created_at', { ascending: true })
    .limit(3000);
  if (error) throw new Error(`lecture piano_log: ${error.message}`);
  const log = pianoLog.row.array().parse(rows ?? []);
  const mastery = phraseMastery(log);

  const weeks = Array.from({ length: 4 }, (_, i) => addDays(week, -7 * (4 - i)));
  const echoBy: Record<string, typeof log> = {};
  for (const l of log) if (l.kind === 'echo') (echoBy[l.ref] ??= []).push(l);

  return {
    week_start: week,
    days: Array.from({ length: 7 }, (_, i) => addDays(week, i)),
    profile: {
      level: profile.level,
      styles: profile.styles,
      minutes_per_session: profile.minutes_per_session,
      days_per_week: profile.days_per_week,
      notes: profile.notes,
    },
    adherence: weeks.map((w) => {
      const wl = log.filter((l) => l.day >= w && l.day <= addDays(w, 6));
      return {
        week_start: w,
        days_played: new Set(wl.map((l) => l.day)).size,
        target_days: profile.days_per_week,
        minutes: Math.round(wl.reduce((s, l) => s + l.duration_s, 0) / 60),
        by_kind: { echo: wl.filter((l) => l.kind === 'echo').length, jam: wl.filter((l) => l.kind === 'jam').length, atelier: wl.filter((l) => l.kind === 'atelier').length },
      };
    }),
    phrases: Object.entries(echoBy).map(([ref, ls]) => ({
      ref,
      mastery: mastery[ref],
      attempts: ls.length,
      best: Math.max(...ls.map((l) => l.score ?? 0)),
      last_scores: ls.slice(-4).map((l) => l.score),
      last_tempo_pct: ls[ls.length - 1]!.tempo_pct,
      last_day: ls[ls.length - 1]!.day,
    })),
    recent_jam_atelier: log
      .filter((l) => l.kind !== 'echo')
      .slice(-20)
      .map((l) => ({ day: l.day, kind: l.kind, ref: l.ref, minutes: Math.round(l.duration_s / 60) })),
    catalog: {
      modes: MODES.map((m) => ({ id: m.id, name: m.name, style: m.style })),
      echo: PHRASES.map((p) => ({ id: p.id, title: p.title, mode: p.mode, style: p.style, level: p.level, tags: p.tags, mastery: mastery[p.id] })),
      jam: JAM_PRESETS.map((j) => ({ id: j.id, title: j.title, mode: j.mode, style: j.style, rhythm: RHYTHM_BY_ID[j.rhythm]!.name })),
      atelier: [
        ...TECHNIQUES.map((t) => ({ id: t.id, title: t.title, style: t.style, level: t.level, kind: 'technique' })),
        ...WORKSHOPS.map((w) => ({ id: w.id, title: w.title, style: 'oriental', kind: 'morceau' })),
      ],
    },
    // Proposition des règles locales : l'agent l'ajuste plutôt que de partir de zéro.
    baseline: buildPianoPlan({ profile, weekStart: week, log, startWeek: mondayOf(zonedToday(env.TIMEZONE, new Date(profile.created_at))) }),
  };
}

/** Validation métier en plus du schéma (références déjà vérifiées par Zod). */
function checkPlan(p: PianoPlanOutput, week: string, maxMinutes: number): string[] {
  const errs: string[] = [];
  if (p.week_start !== week) errs.push(`week_start doit valoir ${week}`);
  p.days.forEach((d, i) => {
    if (d.day !== addDays(week, i)) errs.push(`days[${i}].day doit valoir ${addDays(week, i)}`);
    if (d.rest && d.items.length) errs.push(`days[${i}] : un jour de repos n'a pas d'items`);
    if (!d.rest && !d.items.length) errs.push(`days[${i}] : une séance a au moins un item`);
    const total = d.items.reduce((s, it) => s + it.minutes, 0);
    if (total > maxMinutes * 1.5) errs.push(`days[${i}] : ${total} min, trop long pour une séance de ${maxMinutes} min`);
  });
  return errs;
}

export async function agentPutPlan(env: Env, db: SupabaseClient, body: unknown) {
  const profile = await readProfile(env, db);
  const week = targetWeek(env);

  const parsed = pianoPlanOutput.safeParse(body);
  if (!parsed.success) throw new Error(`invalid: ${JSON.stringify(parsed.error.issues.slice(0, 15))}`);
  const errs = checkPlan(parsed.data, week, profile.minutes_per_session);
  if (errs.length) throw new Error(`invalid: ${JSON.stringify(errs.slice(0, 15))}`);

  const { error } = await db.from('piano_plans').upsert(
    {
      user_id: env.OWNER_USER_ID,
      week_start: week,
      theme: parsed.data.theme,
      summary: parsed.data.summary,
      coach_note: parsed.data.coach_note,
      days: parsed.data.days,
      model: 'agent:claude',
      created_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,week_start' },
  );
  if (error) throw new Error(`écriture piano_plans: ${error.message}`);
  return { week_start: week, sessions: parsed.data.days.filter((d) => !d.rest).length };
}
