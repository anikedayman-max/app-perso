import { addDays } from './time';
import { MUSCLES, MUSCLE_LABELS, type MuscleGroup, type ProgramBlock, type ProgramDay, type ProgramItem, type ProgramOutput, type SessionFocus, type TrainingGoal, type TrainingLevel, type TrainingProfile, type TrainingSession, type TrainingSplit, type SessionEntry } from './training';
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

export type PlannerProfile = Pick<TrainingProfile, 'goal' | 'level' | 'days_per_week' | 'session_min' | 'location' | 'equipment' | 'preferred_days'> & { split?: TrainingSplit };

export function availableEquipment(p: Pick<TrainingProfile, 'location' | 'equipment'>): string[] {
  // En salle : tout sauf l'élastique (une poulie fait mieux le même travail).
  return p.location === 'salle' ? EQUIPMENT.filter((e) => e !== 'elastique') : p.equipment;
}

// --------------------------------------------------------------- choix des exercices

const PREFS: Record<string, string[]> = {
  squat: ['squat_barre', 'presse_cuisses', 'goblet_squat', 'squat_pdc'],
  hinge: ['souleve_roumain', 'rdl_halteres', 'kettlebell_swing', 'pont_fessier'],
  lunge: ['fente_bulgare', 'fente_avant'],
  glutes: ['hip_thrust', 'pont_fessier'],
  quads: ['leg_extension', 'fente_bulgare', 'goblet_squat', 'squat_pdc'],
  hams: ['leg_curl', 'rdl_halteres', 'souleve_roumain', 'pont_fessier'],
  calves: ['mollets_debout'],
  push_h: ['developpe_couche', 'developpe_halteres', 'dips', 'pompes'],
  push_inc: ['developpe_incline_halteres', 'developpe_halteres', 'pompes'],
  chest: ['ecarte_poulie', 'ecarte_halteres', 'pompes'],
  push_v: ['developpe_militaire', 'developpe_epaules_halteres', 'pompes'],
  pull_v: ['tractions', 'tirage_vertical', 'rowing_haltere', 'rowing_elastique'],
  pull_h: ['rowing_barre', 'rowing_poulie', 'rowing_haltere', 'rowing_elastique', 'tirage_vertical'],
  shoulders: ['elevations_laterales', 'developpe_epaules_halteres', 'pompes'],
  rear_delts: ['face_pull', 'oiseau_halteres', 'rowing_elastique'],
  biceps: ['curl_halteres', 'curl_marteau', 'curl_barre', 'curl_poulie', 'rowing_elastique'],
  triceps: ['triceps_poulie', 'extension_triceps', 'dips', 'pompes'],
  core: ['gainage', 'dead_bug', 'releve_jambes'],
};

type Role = 'main' | 'acc';
interface Slot {
  p: keyof typeof PREFS;
  role: Role;
  /** Rang de l'option préférée (variété entre séances A et B). */
  v?: number;
}
interface Template {
  title: string;
  focus: string;
  slots: Slot[];
  lower?: boolean;
}

const m = (p: string, v?: number): Slot => ({ p, role: 'main', v });
const a = (p: string, v?: number): Slot => ({ p, role: 'acc', v });

const T: Record<string, Template> = {
  FULL_A: { title: 'Full body A', focus: 'Squat, développé, rowing', slots: [m('squat'), m('push_h'), a('pull_h'), a('hinge', 1), a('core')] },
  FULL_B: { title: 'Full body B', focus: 'Soulevé, épaules, tirage', slots: [m('hinge'), m('push_v'), a('pull_v'), a('lunge'), a('core', 1)] },
  FULL_C: { title: 'Full body C', focus: 'Variantes et fessiers', slots: [m('squat', 1), a('push_h', 1), a('pull_v', 1), a('glutes'), a('biceps')] },
  UPPER_A: { title: 'Haut du corps A', focus: 'Pectoraux, dos, bras', slots: [m('push_h'), m('pull_h'), a('push_v'), a('pull_v'), a('biceps'), a('triceps')] },
  UPPER_B: { title: 'Haut du corps B', focus: 'Épaules, dos, pectoraux', slots: [m('push_v'), m('pull_v'), a('push_inc'), a('pull_h', 1), a('shoulders'), a('rear_delts')] },
  LOWER_A: { title: 'Bas du corps A', focus: 'Quadriceps, fessiers', lower: true, slots: [m('squat'), a('hinge'), a('lunge'), a('glutes'), a('core')] },
  LOWER_B: { title: 'Bas du corps B', focus: 'Ischios, fessiers', lower: true, slots: [m('hinge'), a('squat', 1), a('hams'), a('glutes', 1), a('calves')] },
  PUSH_A: { title: 'Push A', focus: 'Pectoraux, épaules, triceps', slots: [m('push_h'), a('push_inc'), a('push_v'), a('shoulders'), a('chest'), a('triceps')] },
  PUSH_B: { title: 'Push B', focus: 'Épaules, haut des pecs, triceps', slots: [m('push_v'), m('push_inc'), a('push_h', 1), a('shoulders'), a('chest', 1), a('triceps', 1)] },
  PULL_A: { title: 'Pull A', focus: 'Largeur du dos, biceps', slots: [m('pull_v'), m('pull_h'), a('pull_h', 1), a('rear_delts'), a('biceps'), a('biceps', 1)] },
  PULL_B: { title: 'Pull B', focus: 'Épaisseur du dos, biceps', slots: [m('pull_h'), a('pull_v', 1), a('pull_h', 2), a('rear_delts', 1), a('biceps', 2), a('core', 2)] },
  LEGS_A: { title: 'Legs A', focus: 'Quadriceps, ischios, mollets', lower: true, slots: [m('squat'), a('hinge', 1), a('quads'), a('hams'), a('calves'), a('core')] },
  LEGS_B: { title: 'Legs B', focus: 'Chaîne postérieure, fessiers', lower: true, slots: [m('hinge'), a('squat', 1), a('lunge'), a('hams'), a('glutes'), a('calves')] },
  // Split par muscle : un groupe par séance, plus de volume pour lui.
  PECS: { title: 'Pectoraux', focus: 'Développés et écartés', slots: [m('push_h'), a('push_inc'), a('push_h', 1), a('chest'), a('chest', 1)] },
  DOS: { title: 'Dos', focus: 'Largeur et épaisseur', slots: [m('pull_v'), m('pull_h'), a('pull_h', 1), a('pull_v', 1), a('rear_delts')] },
  JAMBES: { title: 'Jambes', focus: 'Quadriceps, ischios, mollets', lower: true, slots: [m('squat'), a('hinge'), a('quads'), a('hams'), a('lunge'), a('calves')] },
  EPAULES: { title: 'Épaules', focus: 'Deltoïdes avant, latéraux, arrière', slots: [m('push_v'), a('shoulders'), a('rear_delts'), a('shoulders', 1), a('core')] },
  BRAS: { title: 'Bras', focus: 'Biceps et triceps', slots: [a('biceps'), a('triceps'), a('biceps', 1), a('triceps', 1), a('biceps', 2), a('triceps', 2)] },
  EPAULES_BRAS: { title: 'Épaules & bras', focus: 'Deltoïdes, biceps, triceps', slots: [m('push_v'), a('shoulders'), a('rear_delts'), a('biceps'), a('triceps'), a('biceps', 1)] },
};

/** Variantes A/B (C) par type de séance, dans l'ordre de rotation. */
const FOCUS_TEMPLATES: Record<'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full', string[]> = {
  push: ['PUSH_A', 'PUSH_B'],
  pull: ['PULL_A', 'PULL_B'],
  legs: ['LEGS_A', 'LEGS_B'],
  upper: ['UPPER_A', 'UPPER_B'],
  lower: ['LOWER_A', 'LOWER_B'],
  full: ['FULL_A', 'FULL_B', 'FULL_C'],
};

const cycle = (keys: string[], n: number) => Array.from({ length: n }, (_, i) => keys[i % keys.length]!);

function schedule(goal: TrainingGoal, n: number, split: TrainingSplit = 'auto'): string[] {
  if (split === 'full') return cycle(FOCUS_TEMPLATES.full, n);
  if (split === 'upper_lower') return cycle(['UPPER_A', 'LOWER_A', 'UPPER_B', 'LOWER_B'], n);
  if (split === 'ppl') {
    // Moins de 3 séances : un PPL laisse un groupe sans travail, on passe en haut / bas.
    if (n < 3) return ['UPPER_A', 'LOWER_A'];
    const base = ['PUSH_A', 'PULL_A', 'LEGS_A'];
    if (n === 3) return base;
    if (n === 4) return [...base, 'UPPER_B'];
    if (n === 5) return [...base, 'UPPER_B', 'LOWER_B'];
    return [...base, 'PUSH_B', 'PULL_B', 'LEGS_B'];
  }
  if (split === 'split_muscle') {
    // Un muscle par séance demande 4 jours ; en dessous on se replie, chaque muscle y passe déjà 2 fois.
    if (n < 3) return cycle(FOCUS_TEMPLATES.full, n);
    if (n === 3) return schedule(goal, n, 'ppl');
    if (n === 4) return ['PECS', 'DOS', 'JAMBES', 'EPAULES_BRAS'];
    if (n === 5) return ['PECS', 'DOS', 'JAMBES', 'EPAULES', 'BRAS'];
    return ['PECS', 'DOS', 'JAMBES', 'EPAULES', 'BRAS', 'LOWER_B'];
  }
  const cardio = goal === 'forme' || goal === 'seche';
  switch (n) {
    case 2:
      return ['FULL_A', 'FULL_B'];
    case 3:
      return goal === 'forme' ? ['FULL_A', 'CIRCUIT', 'FULL_B'] : ['FULL_A', 'FULL_B', 'FULL_C'];
    case 4:
      return goal === 'forme' ? ['FULL_A', 'CIRCUIT', 'FULL_B', 'CIRCUIT'] : ['UPPER_A', 'LOWER_A', 'UPPER_B', 'LOWER_B'];
    case 5:
      return cardio ? ['UPPER_A', 'LOWER_A', 'CIRCUIT', 'UPPER_B', 'LOWER_B'] : ['PUSH_A', 'PULL_A', 'LEGS_A', 'UPPER_A', 'LOWER_B'];
    default:
      return goal === 'forme' ? ['FULL_A', 'CIRCUIT', 'FULL_B', 'CIRCUIT', 'FULL_C', 'CIRCUIT'] : ['PUSH_A', 'PULL_A', 'LEGS_A', 'PUSH_B', 'PULL_B', 'LEGS_B'];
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

/** Séries en plus sur les accessoires selon la semaine du cycle (3 à 5 : +1). */
const extraSets = (week: number) => (week >= 3 && week <= 5 ? 1 : 0);

function itemFor(x: Exercise, role: Role, goal: TrainingGoal, level: TrainingLevel, deload: boolean, extra = 0): ProgramItem {
  const sc = SCHEMES[goal][role];
  let sets = sc.sets + (level === 'avance' && role === 'acc' ? 1 : 0) - (level === 'debutant' && role === 'main' ? 1 : 0);
  if (role === 'acc') sets = Math.min(5, sets + extra);
  if (deload) sets -= 1;
  sets = Math.max(2, sets);
  if (x.mode === 'time') return { ex: x.id, sets: 3, reps: null, time_s: HOLD_S[level], rest_s: 45 };
  // Poids du corps sans lest : fourchette plus haute, sinon on la valide trop vite.
  const reps: [number, number] = (x.load === 'bodyweight' && x.inc === 0) || x.load === 'band' ? [Math.max(sc.reps[0], 8), Math.max(sc.reps[1], 15)] : sc.reps;
  return { ex: x.id, sets, reps, time_s: null, rest_s: sc.rest };
}

const timed = (ex: string, time_s: number, rest_s = 10): ProgramItem => ({ ex, sets: 1, reps: null, time_s, rest_s });

/** Échauffement sans cardio : mobilité générale ; les séries d'approche suivent sur le premier exercice. */
function warmup(lower: boolean): ProgramBlock {
  return {
    type: 'warmup',
    title: 'Échauffement',
    items: [
      timed('cercles_bras', 30),
      timed('chat_vache', 40),
      ...(lower ? [timed('squat_profond', 40), timed('fente_basse', 30, 5)] : [timed('chien_tete_bas', 40)]),
    ],
  };
}

const APPROACH_NOTE = 'Séries d’approche : ~50 % × 8 puis ~70 % × 4 avant tes séries de travail.';

/** Note de séries d'approche sur le premier exercice chargé du bloc principal. */
function withApproach(items: ProgramItem[]): ProgramItem[] {
  const i = items.findIndex((it) => {
    const x = EXERCISE_BY_ID[it.ex];
    return x?.mode === 'reps' && x.load !== 'bodyweight' && x.load !== 'band';
  });
  return i < 0 ? items : items.map((it, k) => (k === i ? { ...it, note: APPROACH_NOTE } : it));
}

/** Échauffement cardio des jours de circuit. */
function cardioWarmup(lower: boolean, equip: string[]): ProgramBlock {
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

/** Ajoute le finisher cardio (~10 min) avant le retour au calme : option choisie au lancement. */
export function withFinisher(day: ProgramDay, level: TrainingLevel): ProgramDay {
  if (day.blocks.some((b) => b.type === 'circuit')) return day;
  const blocks = [...day.blocks];
  const at = blocks.at(-1)?.type === 'cooldown' ? blocks.length - 1 : blocks.length;
  blocks.splice(at, 0, finisher(level));
  return { ...day, blocks, est_min: Math.round(daySeconds({ blocks }) / 60) };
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
      cardioWarmup(true, equip),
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

/**
 * Semaine du cycle (1 à 6) : semaines régulières consécutives (au moins
 * days_per_week - 1 séances finies) juste avant celle-ci, modulo 6. Une
 * semaine manquée remet le cycle à 1 ; la semaine 6 est allégée.
 */
export function cycleWeek(ctx: ProgramContext): number {
  const target = Math.max(1, ctx.profile.days_per_week - 1);
  const count = new Map<string, number>();
  for (const s of ctx.history ?? []) if (s.finished_at) count.set(s.week_start, (count.get(s.week_start) ?? 0) + 1);
  let c = 0;
  while (c < 520 && (count.get(addDays(ctx.weekStart, -7 * (c + 1))) ?? 0) >= target) c++;
  return (c % 6) + 1;
}

export const needsDeload = (ctx: ProgramContext): boolean => cycleWeek(ctx) === 6;

const CYCLE_TXT: Record<number, string> = {
  1: 'garde 2-3 répétitions en réserve (RIR 2-3) et soigne la technique',
  2: 'garde 2-3 répétitions en réserve (RIR 2-3)',
  3: 'une série de plus sur les accessoires, RIR 1-2',
  4: 'une série de plus sur les accessoires, RIR 1-2',
  5: 'semaine la plus dure : RIR 0-1 sur la dernière série',
  6: 'semaine allégée : une série de moins, charges -10 %, ton corps consolide',
};

/**
 * Tient dans la durée demandée : retire d'abord les derniers exercices (3
 * minimum), puis enlève une série aux derniers (2 séries minimum).
 */
function fitBudget(blocks: ProgramBlock[], minutes: number) {
  const main = blocks.find((b) => b.type === 'main')!;
  const over = () => daySeconds({ blocks }) > minutes * 60;
  while (over() && main.items.length > 3) main.items.pop();
  for (let i = main.items.length - 1; over() && i >= 0; i = i === 0 ? main.items.length - 1 : i - 1) {
    if (main.items.every((it) => it.sets <= 2)) break;
    const it = main.items[i]!;
    if (it.sets > 2) main.items[i] = { ...it, sets: it.sets - 1 };
  }
}

function buildStrengthDay(t: Template, p: PlannerProfile, equip: string[], week: number): Omit<ProgramDay, 'day' | 'est_min'> {
  const deload = week === 6;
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
    items.push(itemFor(x, slot.role, p.goal, p.level, deload, extraSets(week)));
  }
  // Pas de cardio dans une séance de musculation : le finisher est une option au lancement.
  const blocks: ProgramBlock[] = [warmup(!!t.lower), { type: 'main', title: 'Séance', items }, COOLDOWN];
  fitBudget(blocks, p.session_min);
  blocks[1] = { ...blocks[1]!, items: withApproach(blocks[1]!.items) };
  const focus = blocks[1]!.items.map((it) => EXERCISE_BY_ID[it.ex]!.name).slice(0, 3).join(', ');
  return { kind: 'strength', title: t.title, focus: focus || t.focus, blocks };
}

export function buildProgram(ctx: ProgramContext): ProgramOutput {
  const p = ctx.profile;
  const equip = availableEquipment(p);
  const week = cycleWeek(ctx);
  const deload = week === 6;
  const plan = schedule(p.goal, p.days_per_week, p.split);
  const dayIdx = sessionDays(plan.length, p.preferred_days);

  const days: ProgramDay[] = [];
  let mobilityPlaced = false;
  for (let d = 0; d < 7; d++) {
    const date = addDays(ctx.weekStart, d);
    const k = dayIdx.indexOf(d);
    let body: Omit<ProgramDay, 'day' | 'est_min'>;
    if (k >= 0) {
      const key = plan[k]!;
      body = key === 'CIRCUIT' ? circuitDay(p.level, equip) : buildStrengthDay(T[key]!, p, equip, week);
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
    seche: 'séries soutenues et repos courts pour garder le muscle (finisher cardio en option)',
    forme: 'renforcement complet et circuits cardio',
  };
  const summary =
    `Semaine ${week}/6 du cycle : ${CYCLE_TXT[week]}. ` +
    `${sessions.length} séances d’environ ${avgMin} min ${p.location === 'salle' ? 'en salle' : 'à la maison'} : ${goalTxt[p.goal]}.` +
    (deload ? '' : ' Double progression : atteins le haut de la fourchette sur toutes les séries, la charge augmente.');

  return { week_start: ctx.weekStart, summary: summary.slice(0, 600), coach_note: null, deload, days };
}

// --------------------------------------------------------------- séance à la carte

/** Mouvements par groupe musculaire, du plus structurant au plus ciblé. */
const MUSCLE_SLOTS: Record<MuscleGroup, { big: boolean; slots: Slot[] }> = {
  pecs: { big: true, slots: [m('push_h'), a('push_inc'), a('chest'), a('push_h', 1)] },
  dos: { big: true, slots: [m('pull_v'), m('pull_h'), a('pull_h', 1), a('pull_v', 1)] },
  epaules: { big: false, slots: [m('push_v'), a('shoulders'), a('rear_delts')] },
  biceps: { big: false, slots: [a('biceps'), a('biceps', 1), a('biceps', 2)] },
  triceps: { big: false, slots: [a('triceps'), a('triceps', 1), a('triceps', 2)] },
  quadriceps: { big: true, slots: [m('squat'), a('quads'), a('lunge'), a('squat', 1)] },
  ischios: { big: true, slots: [m('hinge'), a('hams'), a('hinge', 1)] },
  fessiers: { big: true, slots: [m('glutes'), a('lunge', 1), a('hinge', 1)] },
  mollets: { big: false, slots: [a('calves')] },
  abdos: { big: false, slots: [a('core'), a('core', 2), a('core', 1)] },
};
const LOWER_MUSCLES = new Set<MuscleGroup>(['quadriceps', 'ischios', 'fessiers', 'mollets']);
const MAX_ITEMS = 7;

/**
 * Séance composée à partir des muscles choisis. Plus on en choisit, moins
 * chacun reçoit d'exercices : 1 muscle -> 3-4, 2 -> 2-3, 3 et plus -> 1-2.
 * Au plus deux mouvements principaux (charges lourdes) ; abdos en dernier.
 */
function customTemplate(muscles: MuscleGroup[]): Template {
  const list = [...new Set(muscles)].sort((x, y) => (x === 'abdos' ? 1 : 0) - (y === 'abdos' ? 1 : 0));
  const k = list.length;
  const picked: Slot[] = [];
  for (const mg of list) {
    const { big, slots } = MUSCLE_SLOTS[mg];
    const quota = k === 1 ? slots.length : k === 2 ? (big ? 3 : 2) : big ? 2 : 1;
    picked.push(...slots.slice(0, quota));
  }
  let mains = 0;
  const ordered = [...picked.filter((x) => x.role === 'main'), ...picked.filter((x) => x.role === 'acc')].map((x) => {
    if (x.role !== 'main') return x;
    mains += 1;
    return mains <= 2 ? x : { ...x, role: 'acc' as const };
  });
  const names = list.map((mg) => MUSCLE_LABELS[mg]);
  return {
    title: (k <= 3 ? names.join(' · ') : `${names.slice(0, 2).join(' · ')} +${k - 2}`).slice(0, 60),
    focus: names.join(', '),
    lower: list.some((mg) => LOWER_MUSCLES.has(mg)),
    slots: ordered.slice(0, MAX_ITEMS),
  };
}

/** Type de séance déduit du titre d'un jour (programmes générés par les règles). */
export function focusOfDay(d: Pick<ProgramDay, 'kind' | 'title'>): SessionFocus | null {
  if (d.kind === 'rest') return 'rest';
  if (d.kind === 'circuit') return 'circuit';
  if (d.kind === 'mobility') return 'mobility';
  const t = d.title.toLowerCase();
  if (t.startsWith('push') || t.startsWith('poussée')) return 'push';
  if (t.startsWith('pull') || t.startsWith('tirage')) return 'pull';
  if (t.startsWith('legs') || t.startsWith('jambes')) return 'legs';
  if (t.startsWith('haut du corps')) return 'upper';
  if (t.startsWith('bas du corps')) return 'lower';
  if (t.startsWith('full body')) return 'full';
  return null;
}

export interface DayChoice {
  focus: SessionFocus;
  /** Obligatoire pour focus "custom". */
  muscles?: MuscleGroup[];
}

/**
 * Recompose un jour du programme selon le type choisi (Push, Pull, Legs,
 * haut, bas, muscles ciblés...). La variante A/B alterne avec les séances du
 * même type plus tôt dans la semaine, pour ne pas refaire les mêmes exercices.
 */
export function rebuildDay(program: Pick<ProgramOutput, 'days' | 'deload'>, dayIdx: number, choice: DayChoice, profile: PlannerProfile, week = program.deload ? 6 : 1): ProgramDay {
  const day = program.days[dayIdx]!;
  const equip = availableEquipment(profile);
  let body: Omit<ProgramDay, 'day' | 'est_min'>;
  switch (choice.focus) {
    case 'rest':
      body = { kind: 'rest', title: 'Repos', focus: 'Marche, sommeil, hydratation', blocks: [] };
      break;
    case 'mobility':
      body = MOBILITY_DAY;
      break;
    case 'circuit':
      body = circuitDay(profile.level, equip);
      break;
    case 'custom': {
      if (!choice.muscles?.length) throw new Error('Choisis au moins un groupe musculaire.');
      body = buildStrengthDay(customTemplate(choice.muscles), profile, equip, week);
      break;
    }
    default: {
      const keys = FOCUS_TEMPLATES[choice.focus];
      const before = program.days.slice(0, dayIdx).filter((d) => focusOfDay(d) === choice.focus).length;
      body = buildStrengthDay(T[keys[before % keys.length]!]!, profile, equip, week);
    }
  }
  return { day: day.day, ...body, est_min: Math.round(daySeconds(body) / 60) };
}

/** Groupe musculaire principal d'un exercice (déduit du schéma moteur) ; null pour le cardio et la mobilité. */
export function muscleGroupOf(x: Exercise): MuscleGroup | null {
  switch (x.pattern) {
    case 'squat': case 'lunge': case 'quads': return 'quadriceps';
    case 'hinge': case 'hams': return 'ischios';
    case 'glutes': return 'fessiers';
    case 'push_h': case 'chest': return 'pecs';
    case 'push_v': case 'shoulders': case 'rear_delts': return 'epaules';
    case 'pull_h': case 'pull_v': return 'dos';
    case 'biceps': return 'biceps';
    case 'triceps': return 'triceps';
    case 'calves': return 'mollets';
    case 'core': return 'abdos';
    default: return null;
  }
}

/** Séries de travail (blocs principaux) par muscle sur la semaine : repère 10-20 pour l'hypertrophie. */
export function weeklySetsByMuscle(days: Pick<ProgramDay, 'blocks'>[]): Record<MuscleGroup, number> {
  const out = Object.fromEntries(MUSCLES.map((mu) => [mu, 0])) as Record<MuscleGroup, number>;
  for (const d of days)
    for (const b of d.blocks)
      if (b.type === 'main')
        for (const it of b.items) {
          const x = EXERCISE_BY_ID[it.ex];
          const mu = x ? muscleGroupOf(x) : null;
          if (mu) out[mu] += it.sets;
        }
  return out;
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
