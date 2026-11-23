/**
 * Module Piano -- planificateur local (sans LLM) de la semaine.
 * Une semaine = un mode travaillé en profondeur (thème), décliné en séances
 * courtes : technique, Écho, Jam, et un jour "atelier morceau".
 * L'agent hebdomadaire part de cette proposition (baseline) et l'ajuste.
 */
import { JAM_PRESETS, PHRASES, TECHNIQUES, WORKSHOPS, type EchoPhrase } from './piano-content';
import { masteryOf, type Mastery } from './piano-listen';
import type { PianoPlanOutput, PianoPlanDay, PianoPlanItem, PianoProfile } from './piano';
import { MODE_BY_ID, type PianoStyle } from './piano-theory';
import { addDays } from './time';

export const PIANO_RULES_MODEL = 'regles:v1';

type ProfileLike = Pick<PianoProfile, 'level' | 'styles' | 'minutes_per_session' | 'days_per_week'>;
type LogLike = { day: string; kind: string; ref: string; score: number | null; tempo_pct: number | null };

const ORIENTAL_CYCLE = ['hijaz', 'nahawand', 'kurd', 'bayati', 'hijazkar', 'nikriz', 'ajam'];

/** Cycle des thèmes selon les styles choisis : oriental en fil rouge, flamenco et néo-classique intercalés. */
export function themeCycle(styles: PianoStyle[]): string[] {
  const out: string[] = [];
  const o = styles.includes('oriental');
  const f = styles.includes('flamenco');
  const n = styles.includes('neoclassique');
  if (!o) {
    if (f) out.push('flamenco');
    if (n) out.push('mineur');
    return out.length ? out : ['hijaz'];
  }
  ORIENTAL_CYCLE.forEach((m, i) => {
    out.push(m);
    if (f && i % 2 === 1) out.push('flamenco');
    if (n && i % 3 === 2) out.push('mineur');
  });
  return out;
}

/** Numéro de semaine stable (lundis depuis le 5 janvier 2026). */
export function weekIndex(weekStart: string): number {
  const ms = Date.parse(`${weekStart}T00:00:00Z`) - Date.parse('2026-01-05T00:00:00Z');
  return Math.floor(ms / (7 * 86400000));
}

/** Thème de la semaine. `startWeek` = première semaine de l'utilisateur : le cycle commence par le Hijaz. */
export function themeOf(styles: PianoStyle[], weekStart: string, startWeek?: string): string {
  const c = themeCycle(styles);
  const i = weekIndex(weekStart) - (startWeek ? weekIndex(startWeek) : 0);
  return c[((i % c.length) + c.length) % c.length]!;
}

const ACTIVE_DAYS: Record<number, number[]> = { 1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

/** Maîtrise de chaque phrase d'après le journal. */
export function phraseMastery(log: LogLike[]): Record<string, Mastery> {
  const by: Record<string, LogLike[]> = {};
  for (const l of log) if (l.kind === 'echo') (by[l.ref] ??= []).push(l);
  return Object.fromEntries(PHRASES.map((p) => [p.id, masteryOf(by[p.id] ?? [])]));
}

const lastPracticed = (log: LogLike[], kind: string, ref: string) =>
  log.filter((l) => l.kind === kind && l.ref === ref).reduce((m, l) => (l.day > m ? l.day : m), '');

export function buildPianoPlan(input: { profile: ProfileLike; weekStart: string; log: LogLike[]; startWeek?: string }): PianoPlanOutput {
  const { profile, weekStart, log } = input;
  const theme = themeOf(profile.styles, weekStart, input.startWeek ?? weekStart);
  const mode = MODE_BY_ID[theme]!;
  const mastery = phraseMastery(log);
  const maxLevel = Math.min(3, profile.level + 1);

  // Phrases du thème : en cours d'abord, puis nouvelles, puis acquises (entretien).
  const rank: Record<Mastery, number> = { en_cours: 0, nouveau: 1, acquis: 2 };
  const themePhrases = PHRASES.filter((p) => p.mode === theme && p.level <= maxLevel).sort((a, b) => rank[mastery[a.id]!] - rank[mastery[b.id]!] || a.level - b.level);
  const stylePhrases = PHRASES.filter((p) => p.style === mode.style && p.mode !== theme && p.level <= maxLevel);
  const reviews = PHRASES.filter((p) => mastery[p.id] === 'acquis' && p.mode !== theme && profile.styles.includes(p.style)).sort((a, b) =>
    lastPracticed(log, 'echo', a.id).localeCompare(lastPracticed(log, 'echo', b.id)),
  );
  const echoPool: EchoPhrase[] = [...themePhrases, ...stylePhrases.filter((p) => mastery[p.id] !== 'acquis')];
  if (!echoPool.length) echoPool.push(...PHRASES.filter((p) => p.style === mode.style));

  const jams = JAM_PRESETS.filter((j) => j.mode === theme);
  const jamPool = jams.length ? jams : JAM_PRESETS.filter((j) => j.style === mode.style);
  const techs = TECHNIQUES.filter((t) => (t.style === mode.style || t.style === 'tous') && t.level <= maxLevel);
  const techPool = techs.length ? techs : TECHNIQUES;
  const workshops = profile.styles.includes('oriental') ? WORKSHOPS : [];

  const active = ACTIVE_DAYS[profile.days_per_week] ?? ACTIVE_DAYS[5]!;
  const M = profile.minutes_per_session;
  const share = (r: number) => Math.max(2, Math.round(M * r));
  let echoCursor = 0;
  const workshopDay = active.length >= 3 && workshops.length ? active[active.length - 2] : undefined;
  const wk = weekIndex(weekStart);

  const days: PianoPlanDay[] = Array.from({ length: 7 }, (_, d) => {
    const day = addDays(weekStart, d);
    const k = active.indexOf(d);
    if (k < 0) return { day, rest: true, title: 'Repos', items: [] };

    const items: PianoPlanItem[] = [];
    let title: string;
    if (d === workshopDay) {
      const w = workshops[wk % workshops.length]!;
      title = 'Atelier morceau';
      items.push({ kind: 'atelier', ref: w.id, minutes: share(0.6) });
      items.push({ kind: 'jam', ref: jamPool[(k + wk) % jamPool.length]!.id, minutes: share(0.4), note: 'Rejoue ton morceau dans ce cadre.' });
    } else {
      const tech = techPool[(k + wk) % techPool.length]!;
      const nEcho = M >= 30 ? 3 : 2;
      const picks: EchoPhrase[] = [];
      for (let i = 0; i < nEcho; i++) picks.push(echoPool[(echoCursor + i) % echoPool.length]!);
      echoCursor += nEcho - 1; // une phrase revient le lendemain : répétition espacée
      const review = k === active.length - 1 ? reviews[0] : undefined;
      const echoRefs = [...new Set([...picks.map((p) => p.id), ...(review ? [review.id] : [])])];
      title = k === 0 ? `Découverte : ${mode.name}` : k === active.length - 1 ? `Jam libre en ${mode.name}` : picks[0]!.title;

      items.push({ kind: 'atelier', ref: tech.id, minutes: share(0.2) });
      const echoMin = share(0.4);
      echoRefs.forEach((ref) => items.push({ kind: 'echo', ref, minutes: Math.max(2, Math.round(echoMin / echoRefs.length)) }));
      items.push({ kind: 'jam', ref: jamPool[(k + wk) % jamPool.length]!.id, minutes: share(0.4) });
    }
    return { day, rest: false, title: title.slice(0, 60), items };
  });

  return {
    week_start: weekStart,
    theme,
    summary: `Semaine ${mode.name}. ${mode.feel}`.slice(0, 600),
    coach_note: null,
    days,
  };
}
