import { addDays } from './time';
import type { ProgramBlock, ProgramDay, ProgramItem, ProgramOutput, TrainingGoal, TrainingLevel, TrainingProfile, TrainingSession, SessionEntry } from './training';
import { EQUIPMENT, EXERCISE_BY_ID, canDo, type Exercise, type Pattern } from './training-exercises';

/**
 * Planificateur local du module Sport : programme de la semaine et
 * recommandations de charge, sans LLM. L'agent hebdomadaire peut remplacer
 * le programme (worker training) ; la progression séance après séance reste
 * calculée ici, dans le navigateur, hors ligne.
 *
 * Méthode : double progression. Chaque exercice a une fourchette de
 * répétitions ; tant que toutes les séries n'atteignent pas le haut de la
 * fourchette, on garde la charge et on vise +1 rép ; quand c'est le cas, on
 * ajoute le plus petit incrément. Deux échecs de suite : -10 %. Toutes les
 * 6 semaines d'assiduité : semaine allégée (deload).
 */

export const RULES_MODEL = 'regles';

export type PlannerProfile = Pick<TrainingProfile, 'goal' | 'level' | 'days_per_week' | 'session_min' | 'location' | 'equipment' | 'preferred_days'>;

export function availableEquipment(p: Pick<TrainingProfile, 'location' | 'equipment'>): string[] {
  // En salle : tout sauf l'élastique (une poulie fait mieux le même travail).
  return p.location === 'salle' ? EQUIPMENT.filter((e) => e !== 'elastique') : p.equipment;
}

// --------------------------------------------------------------- choix des exercices

const PREFS: Record<string, string[]> = {
  squat: ['squat_barre', 'goblet_squat', 'squat_pdc'],
  hinge: ['souleve_roumain', 'rdl_halteres', 'kettlebell_swing', 'pont_fessier'],
  lunge: ['fente_bulgare', 'fente_avant'],
  glutes: ['hip_thrust', 'pont_fessier'],
  push_h: ['developpe_couche', 'developpe_halteres', 'dips', 'pompes'],
  push_v: ['developpe_militaire', 'developpe_epaules_halteres', 'pompes'],
  pull_v: ['tractions', 'tirage_vertical', 'rowing_haltere', 'rowing_elastique'],
  pull_h: ['rowing_barre', 'rowing_haltere', 'rowing_elastique', 'tirage_vertical'],
  shoulders: ['elevations_laterales', 'developpe_epaules_halteres', 'pompes'],
  biceps: ['curl_halteres', 'rowing_elastique'],
  triceps: ['extension_triceps', 'dips', 'pompes'],
  core: ['gainage', 'dead_bug'],
};

type Role = 'main' | 'acc';
interface Slot {
  p: keyof typeof PREFS;
  role: Role;
  /** 1 = deuxième option disponible (variété entre séances A et B). */
  v?: number;
}
interface Template {
  title: string;
  focus: string;
  slots: Slot[];
  lower?: boolean;
}

const T: Record<string, Template> = {
  FULL_A: { title: 'Full body A', focus: 'Squat, développé, rowing', slots: [{ p: 'squat', role: 'main' }, { p: 'push_h', role: 'main' }, { p: 'pull_h', role: 'acc' }, { p: 'hinge', role: 'acc', v: 1 }, { p: 'core', role: 'acc' }] },
  FULL_B: { title: 'Full body B', focus: 'Soulevé, épaules, tirage', slots: [{ p: 'hinge', role: 'main' }, { p: 'push_v', role: 'main' }, { p: 'pull_v', role: 'acc' }, { p: 'lunge', role: 'acc' }, { p: 'core', role: 'acc', v: 1 }] },
  FULL_C: { title: 'Full body C', focus: 'Variantes et fessiers', slots: [{ p: 'squat', role: 'main', v: 1 }, { p: 'push_h', role: 'acc', v: 1 }, { p: 'pull_v', role: 'acc', v: 1 }, { p: 'glutes', role: 'acc' }, { p: 'biceps', role: 'acc' }] },
  UPPER_A: { title: 'Haut du corps A', focus: 'Pectoraux, dos, bras', slots: [{ p: 'push_h', role: 'main' }, { p: 'pull_h', role: 'main' }, { p: 'push_v', role: 'acc' }, { p: 'pull_v', role: 'acc' }, { p: 'biceps', role: 'acc' }, { p: 'triceps', role: 'acc' }] },
  UPPER_B: { title: 'Haut du corps B', focus: 'Épaules, dos, pectoraux', slots: [{ p: 'push_v', role: 'main' }, { p: 'pull_v', role: 'main' }, { p: 'push_h', role: 'acc', v: 1 }, { p: 'pull_h', role: 'acc', v: 1 }, { p: 'shoulders', role: 'acc' }, { p: 'core', role: 'acc' }] },
  LOWER_A: { title: 'Bas du corps A', focus: 'Quadriceps, fessiers', lower: true, slots: [{ p: 'squat', role: 'main' }, { p: 'hinge', role: 'acc' }, { p: 'lunge', role: 'acc' }, { p: 'glutes', role: 'acc' }, { p: 'core', role: 'acc' }] },
  LOWER_B: { title: 'Bas du corps B', focus: 'Ischios, fessiers', lower: true, slots: [{ p: 'hinge', role: 'main' }, { p: 'squat', role: 'acc', v: 1 }, { p: 'lunge', role: 'acc', v: 1 }, { p: 'glutes', role: 'acc', v: 1 }, { p: 'core', role: 'acc', v: 1 }] },
  PUSH: { title: 'Poussée', focus: 'Pectoraux, épaules, triceps', slots: [{ p: 'push_h', role: 'main' }, { p: 'push_v', role: 'acc' }, { p: 'push_h', role: 'acc', v: 1 }, { p: 'shoulders', role: 'acc' }, { p: 'triceps', role: 'acc' }] },
  PULL: { title: 'Tirage', focus: 'Dos, biceps', slots: [{ p: 'pull_v', role: 'main' }, { p: 'pull_h', role: 'acc' }, { p: 'pull_h', role: 'acc', v: 1 }, { p: 'biceps', role: 'acc' }, { p: 'core', role: 'acc' }] },
  LEGS: { title: 'Jambes', focus: 'Quadriceps, ischios, fessiers', lower: true, slots: [{ p: 'squat', role: 'main' }, { p: 'hinge', role: 'acc' }, { p: 'lunge', role: 'acc' }, { p: 'glutes', role: 'acc' }, { p: 'core', role: 'acc' }] },
};

function schedule(goal: TrainingGoal, n: number): string[] {
  const cardio = goal === 'forme' || goal === 'seche';
  switch (n) {
    case 2:
      return ['FULL_A', 'FULL_B'];
    case 3:
      return goal === 'forme' ? ['FULL_A', 'CIRCUIT', 'FULL_B'] : ['FULL_A', 'FULL_B', 'FULL_C'];
    case 4:
      return goal === 'forme' ? ['FULL_A', 'CIRCUIT', 'FULL_B', 'CIRCUIT'] : ['UPPER_A', 'LOWER_A', 'UPPER_B', 'LOWER_B'];
    case 5:
      return cardio ? ['UPPER_A', 'LOWER_A', 'CIRCUIT', 'UPPER_B', 'LOWER_B'] : ['PUSH', 'PULL', 'LEGS', 'UPPER_A', 'LOWER_B'];
    default:
      return goal === 'forme' ? ['FULL_A', 'CIRCUIT', 'FULL_B', 'CIRCUIT', 'FULL_C', 'CIRCUIT'] : ['PUSH', 'PULL', 'LEGS', 'PUSH', 'PULL', 'LEGS'];
  }
}

/** Jours de séance (0 = lundi) : préférences si leur nombre colle, sinon répartis. */
export function sessionDays(n: number, preferred: number[]): number[] {
  const pref = [...new Set(preferred)].sort((a, b) => a - b);
  if (pref.length === n) return pref;
  const out = new Set<number>();
  for (let i = 0; i < n; i++) out.add(Math.min(6, Math.round((i * 7) / n)));
  let d = 0;
  while (out.size < n) out.add(d++);
  return [...out].sort((a, b) => a - b);
}

// --------------------------------------------------------------- volumes

interface Scheme {
  sets: number;
  reps: [number, number];
  rest: number;
}
const SCHEMES: Record<TrainingGoal, Record<Role, Scheme>> = {
  force: { main: { sets: 4, reps: [3, 5], rest: 180 }, acc: { sets: 3, reps: [6, 10], rest: 90 } },
  muscle: { main: { sets: 4, reps: [6, 10], rest: 120 }, acc: { sets: 3, reps: [10, 15], rest: 75 } },
  seche: { main: { sets: 3, reps: [8, 12], rest: 90 }, acc: { sets: 3, reps: [12, 15], rest: 60 } },
  forme: { main: { sets: 3, reps: [8, 12], rest: 75 }, acc: { sets: 2, reps: [12, 15], rest: 60 } },
};

const HOLD_S: Record<TrainingLevel, number> = { debutant: 30, intermediaire: 45, avance: 60 };
const INTERVAL: Record<TrainingLevel, [number, number]> = { debutant: [30, 30], intermediaire: [40, 20], avance: [45, 15] };

function itemFor(x: Exercise, role: Role, goal: TrainingGoal, level: TrainingLevel, deload: boolean): ProgramItem {
  const sc = SCHEMES[goal][role];
  let sets = sc.sets + (level === 'avance' && role === 'acc' ? 1 : 0) - (level === 'debutant' && role === 'main' ? 1 : 0);
  if (deload) sets -= 1;
  sets = Math.max(2, sets);
  if (x.mode === 'time') return { ex: x.id, sets: 3, reps: null, time_s: HOLD_S[level], rest_s: 45 };
  // Poids du corps sans lest : fourchette plus haute, sinon on la valide trop vite.
  const reps: [number, number] = (x.load === 'bodyweight' && x.inc === 0) || x.load === 'band' ? [Math.max(sc.reps[0], 8), Math.max(sc.reps[1], 15)] : sc.reps;
  return { ex: x.id, sets, reps, time_s: null, rest_s: sc.rest };
}

const timed = (ex: string, time_s: number, rest_s = 10): ProgramItem => ({ ex, sets: 1, reps: null, time_s, rest_s });

function warmup(lower: boolean, equip: string[]): ProgramBlock {
  return {
    type: 'warmup',
    title: 'Échauffement',
    items: [
      timed('jumping_jacks', 45),
      timed('cercles_bras', 30),
      timed('chat_vache', 40),
      lower ? timed('squat_profond', 40) : timed('chien_tete_bas', 40),
      ...(lower || !canDo(EXERCISE_BY_ID.kettlebell_swing!, equip) ? [timed('fente_basse', 30, 5)] : []),
    ],
  };
}

const COOLDOWN: ProgramBlock = {
  type: 'cooldown',
  title: 'Retour au calme',
  items: [timed('etirement_ischio', 45), timed('fente_basse', 40), timed('chien_tete_bas', 40)],
};

function finisher(level: TrainingLevel): ProgramBlock {
  const [work, rest] = INTERVAL[level];
  return {
    type: 'circuit',
    title: 'Finisher cardio',
    rounds: level === 'debutant' ? 2 : 3,
    round_rest_s: 45,
    items: [
      timed('mountain_climbers', work, rest),
      timed(level === 'debutant' ? 'montees_genoux' : 'squat_saute', work, rest),
      timed(level === 'debutant' ? 'jumping_jacks' : 'burpees', work, rest),
    ],
  };
}

function circuitDay(level: TrainingLevel, equip: string[]): Omit<ProgramDay, 'day' | 'est_min'> {
  const [work, rest] = INTERVAL[level];
  const ids = [
    'jumping_jacks',
    level === 'debutant' ? 'squat_pdc' : 'squat_saute',
    'pompes',
    'mountain_climbers',
    canDo(EXERCISE_BY_ID.kettlebell_swing!, equip) ? 'kettlebell_swing' : level === 'debutant' ? 'montees_genoux' : 'burpees',
  ];
  return {
    kind: 'circuit',
    title: 'Circuit cardio',
    focus: `${ids.length} exercices · ${work}/${rest} s`,
    blocks: [
      warmup(true, equip),
      { type: 'circuit', title: 'Circuit', rounds: level === 'avance' ? 5 : 4, round_rest_s: 60, items: ids.map((id) => timed(id, work, rest)) },
      { type: 'main', title: 'Gainage', items: [itemFor(EXERCISE_BY_ID.gainage!, 'acc', 'forme', level, false)] },
      COOLDOWN,
    ],
  };
}

const MOBILITY_DAY: Omit<ProgramDay, 'day' | 'est_min'> = {
  kind: 'mobility',
  title: 'Mobilité',
  focus: 'Récupération active, à faire quand tu veux',
  blocks: [
    {
      type: 'warmup',
      title: 'Mobilité',
      items: [timed('cercles_bras', 45), timed('chat_vache', 60), timed('fente_basse', 45), timed('squat_profond', 60), timed('chien_tete_bas', 45), timed('etirement_ischio', 60)],
    },
  ],
};

// --------------------------------------------------------------- estimation de durée

const REP_S = 3.5; // secondes par répétition (descente contrôlée)

export function itemSeconds(it: ProgramItem): number {
  const x = EXERCISE_BY_ID[it.ex];
  const side = x?.perSide ? 2 : 1;
  const work = it.time_s ?? (it.reps ? ((it.reps[0] + it.reps[1]) / 2) * REP_S : 30);
  return it.sets * (work * side + it.rest_s);
}

export function blockSeconds(b: ProgramBlock): number {
  const one = b.items.reduce((a, it) => a + itemSeconds(it), 0);
  const rounds = b.rounds ?? 1;
  return one * rounds + (b.round_rest_s ?? 0) * Math.max(0, rounds - 1) + 20 * b.items.length; // + installation
}

export const daySeconds = (d: Pick<ProgramDay, 'blocks'>) => d.blocks.reduce((a, b) => a + blockSeconds(b), 0);

// --------------------------------------------------------------- programme

export interface ProgramContext {
  profile: PlannerProfile;
  weekStart: string;
  /** Séances passées (pour décider d'une semaine allégée). */
  history?: Pick<TrainingSession, 'week_start' | 'finished_at'>[];
}

/** 6e semaine d'affilée avec quasiment toutes les séances faites -> deload. */
export function needsDeload(ctx: ProgramContext): boolean {
  const target = Math.max(1, ctx.profile.days_per_week - 1);
  const count = new Map<string, number>();
  for (const s of ctx.history ?? []) if (s.finished_at) count.set(s.week_start, (count.get(s.week_start) ?? 0) + 1);
  for (let w = 1; w <= 5; w++) if ((count.get(addDays(ctx.weekStart, -7 * w)) ?? 0) < target) return false;
  return true;
}

function buildStrengthDay(t: Template, p: PlannerProfile, equip: string[], deload: boolean): Omit<ProgramDay, 'day' | 'est_min'> {
  const used = new Set<string>();
  const items: ProgramItem[] = [];
  for (const slot of t.slots) {
    const options = PREFS[slot.p]!.map((id) => EXERCISE_BY_ID[id]!).filter((x) => canDo(x, equip) && x.level <= (p.level === 'debutant' ? 2 : 3));
    // Force : on garde les mouvements de base ; sinon on varie entre A et B.
    // L'index de variante porte sur la liste complète, puis on saute les doublons.
    const start = p.goal === 'force' && slot.role === 'main' ? 0 : Math.min(slot.v ?? 0, Math.max(0, options.length - 1));
    const x = [...options.slice(start), ...options.slice(0, start)].find((o) => !used.has(o.id));
    if (!x) continue;
    used.add(x.id);
    items.push(itemFor(x, slot.role, p.goal, p.level, deload));
  }
  const blocks: ProgramBlock[] = [warmup(!!t.lower, equip), { type: 'main', title: 'Séance', items }];
  if (p.goal === 'seche' || p.goal === 'forme') blocks.push(finisher(p.level));
  blocks.push(COOLDOWN);

  // Tient dans la durée demandée : retire d'abord le finisher, puis les derniers accessoires.
  const budget = p.session_min * 60;
  const main = blocks[1]!;
  while (daySeconds({ blocks }) > budget) {
    const fin = blocks.findIndex((b) => b.type === 'circuit');
    if (fin >= 0) blocks.splice(fin, 1);
    else if (main.items.length > 3) main.items.pop();
    else break;
  }
  const focus = items.map((it) => EXERCISE_BY_ID[it.ex]!.name).slice(0, 3).join(', ');
  return { kind: 'strength', title: t.title, focus: focus || t.focus, blocks };
}

export function buildProgram(ctx: ProgramContext): ProgramOutput {
  const p = ctx.profile;
  const equip = availableEquipment(p);
  const deload = needsDeload(ctx);
  const plan = schedule(p.goal, p.days_per_week);
  const dayIdx = sessionDays(plan.length, p.preferred_days);

  const days: ProgramDay[] = [];
  let mobilityPlaced = false;
  for (let d = 0; d < 7; d++) {
    const date = addDays(ctx.weekStart, d);
    const k = dayIdx.indexOf(d);
    let body: Omit<ProgramDay, 'day' | 'est_min'>;
    if (k >= 0) {
      const key = plan[k]!;
      body = key === 'CIRCUIT' ? circuitDay(p.level, equip) : buildStrengthDay(T[key]!, p, equip, deload);
    } else if (!mobilityPlaced && d >= 2 && p.days_per_week <= 4) {
      body = MOBILITY_DAY;
      mobilityPlaced = true;
    } else {
      body = { kind: 'rest', title: 'Repos', focus: 'Marche, sommeil, hydratation', blocks: [] };
    }
    days.push({ day: date, ...body, est_min: Math.round(daySeconds(body) / 60) });
  }

  const sessions = days.filter((d) => d.kind === 'strength' || d.kind === 'circuit');
  const avgMin = Math.round(sessions.reduce((a, d) => a + d.est_min, 0) / Math.max(1, sessions.length));
  const goalTxt: Record<TrainingGoal, string> = {
    force: 'charges lourdes, séries courtes et longs repos',
    muscle: 'volume modéré à élevé dans la fourchette 6-15 répétitions',
    seche: 'séries soutenues, repos courts et finisher cardio pour la dépense',
    forme: 'renforcement complet et circuits cardio',
  };
  const summary =
    `${sessions.length} séances d’environ ${avgMin} min ${p.location === 'salle' ? 'en salle' : 'à la maison'} : ${goalTxt[p.goal]}. ` +
    (deload
      ? 'Semaine allégée (une série de moins, charges -10 %) après 5 semaines régulières : ton corps consolide.'
      : 'Double progression : atteins le haut de la fourchette sur toutes les séries, la charge augmente.');

  return { week_start: ctx.weekStart, summary, coach_note: null, deload, days };
}

/** Remplace un exercice du programme (même schéma moteur) en gardant le volume. */
export function swapInDay(day: ProgramDay, blockIdx: number, itemIdx: number, newEx: string): ProgramDay {
  return {
    ...day,
    blocks: day.blocks.map((b, bi) =>
      bi !== blockIdx ? b : { ...b, items: b.items.map((it, ii) => (ii !== itemIdx ? it : adaptItem(it, newEx))) },
    ),
  };
}

function adaptItem(it: ProgramItem, ex: string): ProgramItem {
  const x = EXERCISE_BY_ID[ex]!;
  if (x.mode === 'time' && !it.time_s) return { ...it, ex, reps: null, time_s: 40 };
  if (x.mode === 'reps' && !it.reps) return { ...it, ex, reps: [10, 15], time_s: null };
  return { ...it, ex };
}

// --------------------------------------------------------------- progression

export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));
const roundTo = (x: number, step: number) => (step > 0 ? Math.round(x / step) * step : Math.round(x * 2) / 2);

export interface Recommendation {
  kind: 'new' | 'up' | 'reps' | 'hold' | 'down' | 'deload';
  kg: number | null;
  reps: [number, number] | null;
  time_s: number | null;
  /** Objectif chiffré pour la série : ce que l'app pré-remplit. */
  targetReps: number | null;
  text: string;
  /** Résumé de la dernière fois, ex. "3 × 10 · 40 kg". */
  last: string | null;
}

/** Entrées passées d'un exercice, de la plus récente à la plus ancienne. */
export function historyOf(ex: string, sessions: TrainingSession[]): { day: string; entry: SessionEntry }[] {
  const out: { day: string; entry: SessionEntry }[] = [];
  for (const s of [...sessions].sort((a, b) => b.started_at.localeCompare(a.started_at)))
    for (const en of s.entries) if (en.ex === ex && en.sets.length) out.push({ day: s.day, entry: en });
  return out;
}

const fmtKg = (kg: number) => `${String(kg).replace('.', ',')} kg`;

export function summarizeEntry(en: SessionEntry): string {
  const sets = en.sets;
  if (sets.every((s) => s.time_s != null && s.reps == null)) return `${sets.length} × ${Math.round(avg(sets.map((s) => s.time_s ?? 0)))} s`;
  const kgs = sets.map((s) => s.kg ?? 0);
  const top = Math.max(...kgs);
  const reps = sets.map((s) => s.reps ?? 0);
  const same = reps.every((r) => r === reps[0]);
  const repsTxt = same ? `${sets.length} × ${reps[0]}` : reps.join('-');
  return top > 0 ? `${repsTxt} · ${fmtKg(top)}` : `${repsTxt} reps`;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

export function recommend(item: ProgramItem, sessions: TrainingSession[], deload = false): Recommendation {
  const x = EXERCISE_BY_ID[item.ex];
  const hist = historyOf(item.ex, sessions);
  const last = hist[0]?.entry;
  const lastTxt = last ? summarizeEntry(last) : null;
  const base = { reps: item.reps, time_s: item.time_s, last: lastTxt };

  // Effort chronométré
  if (item.time_s != null || x?.mode === 'time') {
    const target = item.time_s ?? 30;
    const done = last?.sets.filter((s) => (s.time_s ?? 0) >= (last.target.time_s ?? target)) ?? [];
    if (last && x?.pattern === 'core' && done.length === last.sets.length && avg(last.sets.map((s) => s.rpe ?? 8)) <= 8)
      return { ...base, kind: 'up', kg: null, time_s: target + 5, targetReps: null, text: 'Tenu sans difficulté la dernière fois : +5 s.' };
    return { ...base, kind: last ? 'hold' : 'new', kg: null, time_s: target, targetReps: null, text: x?.cues[0] ?? '' };
  }

  const [rmin, rmax] = item.reps ?? [8, 12];
  const loaded = x && x.load !== 'bodyweight' && x.load !== 'band';

  if (!last) {
    return {
      ...base,
      kind: 'new',
      kg: null,
      targetReps: rmax,
      text: loaded
        ? `Première fois : choisis une charge que tu pourrais soulever ~${rmax + 2} fois. Note-la, l’app prend le relais.`
        : `Première fois : fais le maximum propre jusqu’à ${rmax} reps.`,
    };
  }

  const topKg = Math.max(0, ...last.sets.map((s) => s.kg ?? 0));
  const working = last.sets.filter((s) => (s.kg ?? 0) === topKg);
  const plannedSets = item.sets;
  const hitTop = working.length >= Math.min(plannedSets, last.sets.length) && working.every((s) => (s.reps ?? 0) >= rmax) && avg(working.map((s) => s.rpe ?? 8)) <= 9;
  const failed = (en: SessionEntry | undefined) => !!en && en.sets.some((s) => (s.reps ?? 0) < rmin || s.rpe === 10);
  const prev = hist[1]?.entry;
  const best = Math.max(...working.map((s) => s.reps ?? 0));

  if (deload && loaded && topKg > 0)
    return { ...base, kind: 'deload', kg: roundTo(topKg * 0.9, x.inc), targetReps: rmin, text: 'Semaine allégée : -10 % et une série de moins. Technique parfaite, aucune série à l’échec.' };

  if (hitTop) {
    if (loaded && topKg > 0)
      return { ...base, kind: 'up', kg: roundTo(topKg + x.inc, x.inc), targetReps: rmin, text: `Haut de fourchette validé (${rmax} reps) : +${String(x.inc).replace('.', ',')} kg, repars à ${rmin} reps.` };
    return { ...base, kind: 'up', kg: topKg || null, targetReps: rmax, text: 'Fourchette maîtrisée : descente en 3 s, ou ajoute du lest / un élastique plus dur.' };
  }

  if (failed(last) && failed(prev) && loaded && topKg > 0)
    return { ...base, kind: 'down', kg: roundTo(topKg * 0.9, x.inc), targetReps: rmin, text: 'Deux séances difficiles de suite : -10 % pour repartir proprement.' };

  const goal = Math.min(rmax, Math.max(rmin, best + 1));
  return { ...base, kind: 'reps', kg: topKg || null, targetReps: goal, text: `Même charge, vise ${goal} reps sur chaque série.` };
}

// --------------------------------------------------------------- statistiques

export function sessionVolume(s: Pick<TrainingSession, 'entries'>): number {
  return Math.round(s.entries.reduce((a, en) => a + en.sets.reduce((b, st) => b + (st.kg ?? 0) * (st.reps ?? 0), 0), 0));
}

/** Records (e1RM) battus par une séance, comparés aux séances précédentes. */
export function sessionRecords(s: TrainingSession, all: TrainingSession[]): { ex: string; kg: number; reps: number }[] {
  const before = all.filter((o) => o.id !== s.id && o.started_at < s.started_at);
  const out: { ex: string; kg: number; reps: number }[] = [];
  for (const en of s.entries) {
    const best = Math.max(0, ...historyOf(en.ex, before).flatMap((h) => h.entry.sets.map((st) => e1rm(st.kg ?? 0, st.reps ?? 0))));
    const top = en.sets.reduce<{ kg: number; reps: number; v: number } | null>((acc, st) => {
      const v = e1rm(st.kg ?? 0, st.reps ?? 0);
      return (st.kg ?? 0) > 0 && (!acc || v > acc.v) ? { kg: st.kg ?? 0, reps: st.reps ?? 0, v } : acc;
    }, null);
    if (top && best > 0 && top.v > best) out.push({ ex: en.ex, kg: top.kg, reps: top.reps });
  }
  return out;
}

export function patternOf(ex: string): Pattern | undefined {
  return EXERCISE_BY_ID[ex]?.pattern;
}
