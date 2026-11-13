import type { SupabaseClient } from '@supabase/supabase-js';
import {
  EXERCISES,
  EXERCISE_BY_ID,
  addDays,
  availableEquipment,
  buildProgram,
  canDo,
  daySeconds,
  mondayOf,
  programOutput,
  sessionVolume,
  summarizeEntry,
  trainingProfile,
  trainingSessions,
  zonedToday,
  type ProgramOutput,
} from '@perso/shared';
import type { Env } from './env';

/**
 * Endpoints de l'agent hebdomadaire "coach" (tâche planifiée Claude, sur
 * l'abonnement). Périmètre du jeton : lire le contexte d'entraînement,
 * déposer le programme d'une semaine. Rien d'autre.
 */

/** Le dimanche : la semaine qui commence demain ; sinon la semaine en cours. */
export const targetWeek = (env: Env) => mondayOf(addDays(zonedToday(env.TIMEZONE), 1));

export async function agentContext(env: Env, db: SupabaseClient) {
  const { data: p, error } = await db.from('training_profile').select('*').eq('user_id', env.OWNER_USER_ID).maybeSingle();
  if (error) throw new Error(`lecture training_profile: ${error.message}`);
  if (!p) throw new Error('no_profile');
  const profile = trainingProfile.row.parse(p);
  const week = targetWeek(env);

  const since = addDays(week, -42);
  const { data: rows, error: e2 } = await db
    .from('training_sessions')
    .select('*')
    .eq('user_id', env.OWNER_USER_ID)
    .gte('day', since)
    .not('finished_at', 'is', null)
    .order('started_at', { ascending: true });
  if (e2) throw new Error(`lecture training_sessions: ${e2.message}`);
  const sessions = trainingSessions.row.array().parse(rows ?? []);

  const equip = availableEquipment(profile);
  // Proposition des règles locales : l'agent l'ajuste plutôt que de partir de zéro.
  const baseline = buildProgram({ profile, weekStart: week, history: sessions });

  const weeks = Array.from({ length: 6 }, (_, i) => addDays(week, -7 * (6 - i)));
  return {
    week_start: week,
    days: Array.from({ length: 7 }, (_, i) => addDays(week, i)),
    profile: {
      goal: profile.goal,
      level: profile.level,
      days_per_week: profile.days_per_week,
      session_min: profile.session_min,
      location: profile.location,
      equipment: equip,
      preferred_days: profile.preferred_days,
      notes: profile.notes,
      split: profile.split,
    },
    adherence: weeks.map((w) => {
      const ss = sessions.filter((s) => s.week_start === w);
      return { week_start: w, sessions: ss.length, target: profile.days_per_week, volume_kg: ss.reduce((a, s) => a + sessionVolume(s), 0) };
    }),
    recent_sessions: sessions.slice(-16).map((s) => ({
      day: s.day,
      title: s.title,
      kind: s.kind,
      duration_min: Math.round(s.duration_s / 60),
      feeling_1_5: s.feeling,
      notes: s.notes,
      exercises: s.entries.map((e) => ({
        ex: e.ex,
        done: summarizeEntry(e),
        target_reps: e.target.reps,
        rpe: e.sets.map((x) => x.rpe).filter((x) => x != null),
      })),
    })),
    catalog: EXERCISES.filter((x) => canDo(x, equip)).map((x) => ({
      id: x.id,
      name: x.name,
      pattern: x.pattern,
      mode: x.mode,
      level: x.level,
      per_side: !!x.perSide,
    })),
    baseline,
  };
}

/** Validation métier en plus du schéma : catalogue, matériel, cohérence reps/durée. */
function checkProgram(p: ProgramOutput, equip: string[], week: string): string[] {
  const errs: string[] = [];
  if (p.week_start !== week) errs.push(`week_start doit valoir ${week}`);
  p.days.forEach((d, di) => {
    if (d.day !== addDays(week, di)) errs.push(`days[${di}].day doit valoir ${addDays(week, di)}`);
    if (d.kind === 'rest' && d.blocks.length) errs.push(`days[${di}] : un jour de repos n'a pas de blocs`);
    d.blocks.forEach((b, bi) =>
      b.items.forEach((it, ii) => {
        const at = `days[${di}].blocks[${bi}].items[${ii}]`;
        const x = EXERCISE_BY_ID[it.ex];
        if (!x) return errs.push(`${at}.ex inconnu : ${it.ex}`);
        if (!canDo(x, equip)) errs.push(`${at}.ex ${it.ex} : matériel indisponible`);
        if (b.type === 'circuit' && it.time_s == null) errs.push(`${at} : un circuit est chronométré (time_s)`);
        if (b.type !== 'circuit' && x.mode === 'reps' && !it.reps) errs.push(`${at} : ${it.ex} demande reps [min, max]`);
        if (x.mode === 'time' && it.time_s == null) errs.push(`${at} : ${it.ex} demande time_s`);
        if (it.reps && it.reps[0] > it.reps[1]) errs.push(`${at}.reps : min > max`);
      }),
    );
  });
  return errs;
}

export async function agentPutProgram(env: Env, db: SupabaseClient, body: unknown) {
  const { data: p, error } = await db.from('training_profile').select('*').eq('user_id', env.OWNER_USER_ID).maybeSingle();
  if (error) throw new Error(`lecture training_profile: ${error.message}`);
  if (!p) throw new Error('no_profile');
  const equip = availableEquipment(trainingProfile.row.parse(p));
  const week = targetWeek(env);

  const parsed = programOutput.safeParse(body);
  if (!parsed.success) throw new Error(`invalid: ${JSON.stringify(parsed.error.issues.slice(0, 15))}`);
  const errs = checkProgram(parsed.data, equip, week);
  if (errs.length) throw new Error(`invalid: ${JSON.stringify(errs.slice(0, 15))}`);

  // Durée recalculée côté serveur : on ne fait pas confiance au chiffre fourni.
  const days = parsed.data.days.map((d) => ({ ...d, est_min: Math.round(daySeconds(d) / 60) }));

  const { error: e2 } = await db.from('training_programs').upsert(
    {
      user_id: env.OWNER_USER_ID,
      week_start: week,
      summary: parsed.data.summary,
      coach_note: parsed.data.coach_note,
      deload: parsed.data.deload,
      days,
      model: 'agent:claude',
      created_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,week_start' },
  );
  if (e2) throw new Error(`écriture training_programs: ${e2.message}`);
  return { week_start: week, sessions: days.filter((d) => d.kind !== 'rest').length };
}
