import { describe, expect, it } from 'vitest';
import {
  EXERCISE_BY_ID,
  MUSCLES,
  addDays,
  buildProgram,
  cycleWeek,
  muscleGroupOf,
  needsDeload,
  rebuildDay,
  trainingProfile,
  weeklySetsByMuscle,
  withFinisher,
  type PlannerProfile,
  type ProgramDay,
  type TrainingSession,
} from '../src';

const WEEK = '2026-11-16';
const base: PlannerProfile = { goal: 'muscle', level: 'intermediaire', days_per_week: 4, session_min: 75, location: 'salle', equipment: [], preferred_days: [], split: 'auto' };
const prof = (p: Partial<PlannerProfile>): PlannerProfile => ({ ...base, ...p });
const lifts = (days: ProgramDay[]) => days.filter((d) => d.kind === 'strength');
const titles = (p: PlannerProfile) => lifts(buildProgram({ profile: p, weekStart: WEEK }).days).map((d) => d.title);
const mainItems = (d: ProgramDay) => d.blocks.find((b) => b.type === 'main')!.items;

function history(n: number, perWeek = 4): Pick<TrainingSession, 'week_start' | 'finished_at'>[] {
  const out: Pick<TrainingSession, 'week_start' | 'finished_at'>[] = [];
  for (let w = 1; w <= n; w++) for (let i = 0; i < perWeek; i++) out.push({ week_start: addDays(WEEK, -7 * w), finished_at: '2026-01-01T10:00:00Z' });
  return out;
}

describe('split par muscle', () => {
  it('5 séances : un muscle par jour', () => {
    expect(titles(prof({ split: 'split_muscle', days_per_week: 5 }))).toEqual(['Pectoraux', 'Dos', 'Jambes', 'Épaules', 'Bras']);
  });
  it('4 séances : épaules et bras regroupés', () => {
    expect(titles(prof({ split: 'split_muscle', days_per_week: 4 }))).toEqual(['Pectoraux', 'Dos', 'Jambes', 'Épaules & bras']);
  });
  it('3 séances : repli en PPL, 2 séances : full body', () => {
    expect(titles(prof({ split: 'split_muscle', days_per_week: 3 }))).toEqual(['Push A', 'Pull A', 'Legs A']);
    expect(titles(prof({ split: 'split_muscle', days_per_week: 2 }))).toEqual(['Full body A', 'Full body B']);
  });
  it('le profil accepte split_muscle', () => {
    expect(trainingProfile.row.shape.split.parse('split_muscle')).toBe('split_muscle');
  });
});

describe('pas de cardio dans la séance de musculation', () => {
  for (const goal of ['muscle', 'seche', 'force', 'forme'] as const)
    for (const split of ['auto', 'full', 'upper_lower', 'ppl', 'split_muscle'] as const)
      it(`${goal} / ${split}`, () => {
        for (const d of lifts(buildProgram({ profile: prof({ goal, split, days_per_week: 5 }), weekStart: WEEK }).days))
          for (const b of d.blocks) {
            expect(b.type).not.toBe('circuit');
            for (const it of b.items) expect(EXERCISE_BY_ID[it.ex]!.pattern).not.toBe('cardio');
          }
      });

  it('le circuit cardio ne reste qu’en Auto avec l’objectif forme', () => {
    const kinds = (p: PlannerProfile) => buildProgram({ profile: p, weekStart: WEEK }).days.map((d) => d.kind);
    expect(kinds(prof({ goal: 'forme', split: 'auto' }))).toContain('circuit');
    expect(kinds(prof({ goal: 'forme', split: 'ppl' }))).not.toContain('circuit');
  });

  it('le premier exercice chargé porte la consigne de séries d’approche', () => {
    const d = lifts(buildProgram({ profile: prof({ split: 'ppl', days_per_week: 3 }), weekStart: WEEK }).days)[0]!;
    expect(mainItems(d).find((i) => i.note)!.note).toMatch(/approche/i);
  });

  it('withFinisher ajoute un circuit avant le retour au calme, une seule fois', () => {
    const d = lifts(buildProgram({ profile: base, weekStart: WEEK }).days)[0]!;
    const f = withFinisher(d, 'intermediaire');
    const types = f.blocks.map((b) => b.type);
    expect(types.indexOf('circuit')).toBe(types.length - 2);
    expect(f.est_min).toBeGreaterThan(d.est_min);
    expect(withFinisher(f, 'intermediaire').blocks.filter((b) => b.type === 'circuit')).toHaveLength(1);
  });
});

describe('cycle de progression sur 6 semaines', () => {
  const ctx = (n: number) => ({ profile: base, weekStart: WEEK, history: history(n) });
  it('compte les semaines régulières, allégée en semaine 6, puis recommence', () => {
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
  it('ajoute une série aux accessoires dès la semaine 3', () => {
    const acc = (n: number) => mainItems(lifts(buildProgram(ctx(n)).days)[0]!).at(-1)!.sets;
    expect(acc(2)).toBe(acc(0) + 1);
  });
  it('indique la semaine du cycle dans le résumé', () => {
    expect(buildProgram(ctx(2)).summary).toMatch(/Semaine 3\/6/);
    expect(buildProgram(ctx(5)).deload).toBe(true);
  });
  it('rebuildDay suit la semaine du cycle (allégée en 6, +1 série en 3)', () => {
    const p = buildProgram(ctx(0));
    const idx = p.days.findIndex((d) => d.kind === 'strength');
    const sets = (w: number) => mainItems(rebuildDay(p, idx, { focus: 'push' }, base, w)).reduce((s, i) => s + i.sets, 0);
    expect(sets(6)).toBeLessThan(sets(1));
    expect(sets(3)).toBeGreaterThan(sets(1));
  });
});

describe('volume hebdomadaire par muscle', () => {
  it('range chaque exercice dans un groupe musculaire', () => {
    expect(muscleGroupOf(EXERCISE_BY_ID.developpe_couche!)).toBe('pecs');
    expect(muscleGroupOf(EXERCISE_BY_ID.leg_curl!)).toBe('ischios');
    expect(muscleGroupOf(EXERCISE_BY_ID.jumping_jacks!)).toBeNull();
  });
  it('compte les séries de travail des blocs principaux', () => {
    const days = buildProgram({ profile: prof({ split: 'upper_lower' }), weekStart: WEEK }).days;
    const v = weeklySetsByMuscle(days);
    const total = days.flatMap((d) => d.blocks.filter((b) => b.type === 'main').flatMap((b) => b.items)).reduce((s, i) => s + i.sets, 0);
    expect(MUSCLES.reduce((s, mu) => s + v[mu], 0)).toBeLessThanOrEqual(total);
    expect(v.pecs).toBeGreaterThanOrEqual(6);
    expect(v.quadriceps).toBeGreaterThan(0);
  });
});
