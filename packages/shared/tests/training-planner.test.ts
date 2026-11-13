import { describe, expect, it } from 'vitest';
import {
  EXERCISE_BY_ID,
  addDays,
  buildProgram,
  buildTargetedDay,
  buildTemplateDay,
  SESSION_CHOICES,
  canDo,
  cycleWeek,
  muscleOf,
  needsDeload,
  splitFallback,
  trainingProfile,
  weeklySetsByMuscle,
  withFinisher,
  availableEquipment,
  type PlannerProfile,
  type ProgramDay,
  type TrainingSession,
} from '../src/index';

const WEEK = '2026-11-16'; // lundi
const base: PlannerProfile = { goal: 'muscle', level: 'intermediaire', days_per_week: 4, session_min: 75, location: 'salle', equipment: [], preferred_days: [], split: 'auto' };
const prof = (p: Partial<PlannerProfile>): PlannerProfile => ({ ...base, ...p });
const sessionsOf = (days: ProgramDay[]) => days.filter((d) => d.kind === 'strength' || d.kind === 'circuit');
const titles = (p: PlannerProfile) => sessionsOf(buildProgram({ profile: p, weekStart: WEEK }).days).map((d) => d.title);

/** n semaines régulières (days_per_week séances finies) juste avant WEEK. */
function history(n: number, perWeek = 4): Pick<TrainingSession, 'week_start' | 'finished_at'>[] {
  const out: Pick<TrainingSession, 'week_start' | 'finished_at'>[] = [];
  for (let w = 1; w <= n; w++) for (let i = 0; i < perWeek; i++) out.push({ week_start: addDays(WEEK, -7 * w), finished_at: '2026-01-01T10:00:00Z' });
  return out;
}

describe('programmes', () => {
  it('PPL sur 6 jours : poussée, tirage, jambes deux fois', () => {
    expect(titles(prof({ split: 'ppl', days_per_week: 6 }))).toEqual(['Poussée', 'Tirage', 'Jambes', 'Poussée', 'Tirage', 'Jambes']);
  });
  it('PPL sur 6 jours : la deuxième poussée varie les exercices', () => {
    const push = sessionsOf(buildProgram({ profile: prof({ split: 'ppl', days_per_week: 6 }), weekStart: WEEK }).days).filter((d) => d.title === 'Poussée');
    const ex = (d: ProgramDay) => d.blocks.find((b) => b.type === 'main')!.items.map((i) => i.ex);
    expect(ex(push[0]!)).not.toEqual(ex(push[1]!));
  });
  it('Haut / Bas sur 4 jours', () => {
    expect(titles(prof({ split: 'upper_lower', days_per_week: 4 }))).toEqual(['Haut du corps A', 'Bas du corps A', 'Haut du corps B', 'Bas du corps B']);
  });
  it('Full body sur 3 jours', () => {
    expect(titles(prof({ split: 'full_body', days_per_week: 3 }))).toEqual(['Full body A', 'Full body B', 'Full body C']);
  });
  it('Split par muscle sur 5 jours', () => {
    expect(titles(prof({ split: 'split_muscle', days_per_week: 5 }))).toEqual(['Pectoraux', 'Dos', 'Jambes', 'Épaules', 'Bras']);
  });
  it('Split par muscle sur 4 jours regroupe épaules et bras', () => {
    expect(titles(prof({ split: 'split_muscle', days_per_week: 4 }))).toEqual(['Pectoraux', 'Dos', 'Jambes', 'Épaules & bras']);
  });
  it('replie un programme incompatible avec le nombre de jours', () => {
    expect(splitFallback('ppl', 2).split).toBe('upper_lower');
    expect(splitFallback('ppl', 2).message).toMatch(/3 jours/);
    expect(splitFallback('split_muscle', 3).split).toBe('ppl');
    expect(splitFallback('split_muscle', 2).split).toBe('full_body');
    expect(splitFallback('ppl', 3)).toEqual({ split: 'ppl', message: null });
    expect(titles(prof({ split: 'ppl', days_per_week: 2 }))).toEqual(['Haut du corps A', 'Bas du corps A']);
  });
  it('un profil sans split vaut auto', () => {
    const row = trainingProfile.row.shape.split.parse(undefined);
    expect(row).toBe('auto');
  });
});

describe('pas de cardio dans la séance de musculation', () => {
  for (const goal of ['muscle', 'seche', 'force', 'forme'] as const)
    for (const split of ['auto', 'ppl', 'upper_lower', 'full_body', 'split_muscle'] as const)
      it(`${goal} / ${split}`, () => {
        const days = buildProgram({ profile: prof({ goal, split, days_per_week: 5 }), weekStart: WEEK }).days.filter((d) => d.kind === 'strength');
        for (const d of days)
          for (const b of d.blocks) {
            expect(b.type).not.toBe('circuit');
            for (const it of b.items) expect(EXERCISE_BY_ID[it.ex]!.pattern).not.toBe('cardio');
          }
      });

  it("les jours de circuit cardio ne restent qu'en Auto avec l'objectif forme", () => {
    expect(titles(prof({ goal: 'forme', split: 'auto', days_per_week: 4 }))).toContain('Circuit cardio');
    expect(titles(prof({ goal: 'forme', split: 'ppl', days_per_week: 4 }))).not.toContain('Circuit cardio');
  });

  it('le premier exercice principal porte la consigne de séries d’approche', () => {
    const d = sessionsOf(buildProgram({ profile: prof({ split: 'ppl', days_per_week: 3 }), weekStart: WEEK }).days)[0]!;
    expect(d.blocks.find((b) => b.type === 'main')!.items[0]!.note).toMatch(/approche/i);
  });

  it('withFinisher ajoute un circuit de cardio avant le retour au calme', () => {
    const d = sessionsOf(buildProgram({ profile: base, weekStart: WEEK }).days)[0]!;
    const f = withFinisher(d, 'intermediaire');
    const types = f.blocks.map((b) => b.type);
    expect(types).toContain('circuit');
    expect(types.indexOf('circuit')).toBe(types.length - 2);
    expect(f.est_min).toBeGreaterThan(d.est_min);
    expect(withFinisher(f, 'intermediaire').blocks.filter((b) => b.type === 'circuit')).toHaveLength(1);
  });
});

describe('cycle de progression', () => {
  const ctx = (n: number) => ({ profile: base, weekStart: WEEK, history: history(n) });
  it('compte les semaines régulières, deload en semaine 6, puis recommence', () => {
    expect(cycleWeek(ctx(0))).toBe(1);
    expect(cycleWeek(ctx(2))).toBe(3);
    expect(cycleWeek(ctx(5))).toBe(6);
    expect(needsDeload(ctx(5))).toBe(true);
    expect(cycleWeek(ctx(6))).toBe(1);
    expect(needsDeload(ctx(6))).toBe(false);
  });
  it('une semaine manquée remet le cycle à 1', () => {
    const h = [...history(1), ...history(4).filter((s) => s.week_start <= addDays(WEEK, -21))];
    expect(cycleWeek({ profile: base, weekStart: WEEK, history: h })).toBe(2);
  });
  it('ajoute une série aux accessoires à partir de la semaine 3', () => {
    const acc = (n: number) => sessionsOf(buildProgram(ctx(n)).days)[0]!.blocks.find((b) => b.type === 'main')!.items.at(-1)!.sets;
    expect(acc(2)).toBe(acc(0) + 1);
  });
  it('le résumé indique la semaine du cycle', () => {
    expect(buildProgram(ctx(2)).summary).toMatch(/[Ss]emaine 3\/6/);
  });
});

describe('séance ciblée', () => {
  const p = prof({ session_min: 75 });
  const equip = availableEquipment(p);
  const mainItems = (d: ProgramDay) => d.blocks.find((b) => b.type === 'main')!.items;

  it('un muscle : 4 exercices de ce muscle', () => {
    const d = buildTargetedDay(['pecs'], p, '2026-11-18');
    expect(d.day).toBe('2026-11-18');
    expect(d.kind).toBe('strength');
    expect(d.title).toMatch(/Pectoraux/);
    const items = mainItems(d);
    expect(items).toHaveLength(4);
    for (const it of items) expect(muscleOf(EXERCISE_BY_ID[it.ex]!)).toBe('pecs');
  });
  it('plusieurs muscles : gros muscles d’abord, sans doublon', () => {
    const d = buildTargetedDay(['biceps', 'dos'], p, '2026-11-18');
    const items = mainItems(d);
    expect(muscleOf(EXERCISE_BY_ID[items[0]!.ex]!)).toBe('dos');
    expect(new Set(items.map((i) => i.ex)).size).toBe(items.length);
    expect(items.filter((i) => muscleOf(EXERCISE_BY_ID[i.ex]!) === 'biceps').length).toBeGreaterThanOrEqual(2);
  });
  it('respecte le matériel à la maison', () => {
    const home = prof({ location: 'maison', equipment: ['halteres'] });
    const d = buildTargetedDay(['pecs', 'triceps'], home, '2026-11-18');
    for (const it of mainItems(d)) expect(canDo(EXERCISE_BY_ID[it.ex]!, availableEquipment(home))).toBe(true);
    expect(mainItems(d).length).toBeGreaterThan(0);
  });
  it('tient dans la durée demandée', () => {
    const short = prof({ session_min: 30 });
    const d = buildTargetedDay(['pecs', 'dos', 'quadriceps', 'epaules'], short, '2026-11-18');
    expect(d.est_min).toBeLessThanOrEqual(32);
    expect(mainItems(d).length).toBeGreaterThanOrEqual(3);
  });
  it('sans cardio', () => {
    const d = buildTargetedDay(['quadriceps', 'ischios_fessiers', 'mollets'], p, '2026-11-18');
    for (const b of d.blocks) for (const it of b.items) expect(EXERCISE_BY_ID[it.ex]!.pattern).not.toBe('cardio');
    expect(equip.length).toBeGreaterThan(0);
  });
});

describe('volume hebdomadaire par muscle', () => {
  it('compte les séries de travail des blocs principaux', () => {
    const days = buildProgram({ profile: prof({ split: 'upper_lower', days_per_week: 4 }), weekStart: WEEK }).days;
    const v = weeklySetsByMuscle(days);
    expect(v.pecs).toBeGreaterThanOrEqual(6);
    expect(v.quadriceps).toBeGreaterThan(0);
    const total = days.flatMap((d) => d.blocks.filter((b) => b.type === 'main').flatMap((b) => b.items)).reduce((s, i) => s + i.sets, 0);
    expect(Object.values(v).reduce((s, n) => s + n, 0)).toBe(total);
  });
});

describe('séance type choisie pour un jour', () => {
  const mainEx = (d: ProgramDay) => d.blocks.find((b) => b.type === 'main')!.items.map((i) => i.ex);

  it('propose Full body, Haut / Bas, PPL et muscles', () => {
    const labels = SESSION_CHOICES.map((c) => c.label);
    for (const l of ['Full body A', 'Haut du corps A', 'Bas du corps B', 'Poussée', 'Tirage', 'Jambes', 'Pectoraux', 'Dos', 'Épaules & bras']) expect(labels).toContain(l);
  });
  it('construit la séance demandée pour la date donnée, sans cardio', () => {
    for (const c of SESSION_CHOICES) {
      const d = buildTemplateDay(c.key, base, '2026-11-18');
      expect(d.day).toBe('2026-11-18');
      expect(d.kind).toBe('strength');
      expect(d.title).toBe(c.label);
      expect(mainEx(d).length).toBeGreaterThanOrEqual(3);
      for (const b of d.blocks) {
        expect(b.type).not.toBe('circuit');
        for (const it of b.items) expect(EXERCISE_BY_ID[it.ex]!.pattern).not.toBe('cardio');
      }
    }
  });
  it('tient dans la durée du profil', () => {
    expect(buildTemplateDay('LEGS', prof({ session_min: 30 }), '2026-11-18').est_min).toBeLessThanOrEqual(32);
  });
  it('applique la semaine du cycle (+1 série d’accessoire en semaine 3)', () => {
    const last = (h: ReturnType<typeof history>) => buildTemplateDay('PUSH', base, '2026-11-18', { weekStart: WEEK, history: h }).blocks.find((b) => b.type === 'main')!.items.at(-1)!.sets;
    expect(last(history(2))).toBe(last([]) + 1);
  });
  it('varie les exercices si la même séance existe déjà dans la semaine', () => {
    const a = buildTemplateDay('PUSH', base, '2026-11-18');
    const b = buildTemplateDay('PUSH', base, '2026-11-20', { shift: 1 });
    expect(mainEx(b)).not.toEqual(mainEx(a));
  });
  it('clé inconnue : erreur claire', () => {
    expect(() => buildTemplateDay('NOPE', base, '2026-11-18')).toThrow();
  });
});
