import { describe, expect, it } from 'vitest';
import { EXERCISE_BY_ID, buildProgram, focusOfDay, programOutput, rebuildDay, type PlannerProfile } from '../src';

const gym: PlannerProfile = { goal: 'muscle', level: 'intermediaire', days_per_week: 6, session_min: 75, location: 'salle', equipment: [], preferred_days: [], split: 'ppl' };
const home: PlannerProfile = { ...gym, location: 'maison', equipment: ['halteres'], days_per_week: 3 };
const WEEK = '2026-11-16';

const mainIds = (d: { blocks: { type: string; items: { ex: string }[] }[] }) => d.blocks.find((b) => b.type === 'main')!.items.map((i) => i.ex);

describe('split PPL', () => {
  it('6 séances : Push A, Pull A, Legs A, Push B, Pull B, Legs B', () => {
    const p = buildProgram({ profile: gym, weekStart: WEEK });
    expect(programOutput.safeParse(p).success).toBe(true);
    expect(p.days.filter((d) => d.kind === 'strength').map((d) => d.title)).toEqual(['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B']);
  });

  it('Push et Pull A/B ne commencent pas par le même exercice', () => {
    const p = buildProgram({ profile: gym, weekStart: WEEK });
    const s = p.days.filter((d) => d.kind === 'strength');
    expect(mainIds(s[0]!)[0]).not.toBe(mainIds(s[3]!)[0]);
    expect(mainIds(s[1]!)[0]).not.toBe(mainIds(s[4]!)[0]);
  });

  it('2 séances en PPL : repli haut / bas', () => {
    const p = buildProgram({ profile: { ...gym, days_per_week: 2 }, weekStart: WEEK });
    expect(p.days.filter((d) => d.kind === 'strength').map((d) => focusOfDay(d))).toEqual(['upper', 'lower']);
  });

  it('split absent = comportement historique', () => {
    const p = buildProgram({ profile: { ...gym, split: undefined, days_per_week: 4 }, weekStart: WEEK });
    expect(p.days.filter((d) => d.kind === 'strength').map((d) => d.title)).toEqual(['Haut du corps A', 'Bas du corps A', 'Haut du corps B', 'Bas du corps B']);
  });
});

describe('rebuildDay', () => {
  const program = buildProgram({ profile: gym, weekStart: WEEK });

  it('change un jour de repos en Legs, avec la variante suivante', () => {
    const restIdx = program.days.findIndex((d) => d.kind === 'rest');
    const d = rebuildDay(program, restIdx, { focus: 'legs' }, gym);
    expect(d.day).toBe(program.days[restIdx]!.day);
    expect(d.kind).toBe('strength');
    expect(d.title).toBe('Legs B'); // Legs A est déjà plus tôt dans la semaine
    expect(d.est_min).toBeGreaterThan(0);
  });

  it('muscles ciblés : uniquement des exercices des groupes demandés', () => {
    const d = rebuildDay(program, 0, { focus: 'custom', muscles: ['biceps', 'triceps'] }, gym);
    const patterns = mainIds(d).map((id) => EXERCISE_BY_ID[id]!.pattern);
    expect(patterns.every((p) => p === 'biceps' || p === 'triceps' || p === 'push_h')).toBe(true);
    expect(d.title).toBe('Biceps · Triceps');
  });

  it('muscles ciblés : pas de doublon, au plus 7 exercices, matériel respecté', () => {
    const d = rebuildDay(program, 0, { focus: 'custom', muscles: ['pecs', 'dos', 'epaules', 'quadriceps', 'abdos'] }, home);
    const ids = mainIds(d);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(7);
    expect(ids.every((id) => EXERCISE_BY_ID[id]!.needs.every((n) => n === 'halteres'))).toBe(true);
  });

  it('muscles ciblés sans muscle : erreur explicite', () => {
    expect(() => rebuildDay(program, 0, { focus: 'custom', muscles: [] }, gym)).toThrow();
  });

  it('le jour recomposé reste valide pour le schéma du programme', () => {
    for (const focus of ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'circuit', 'mobility', 'rest'] as const) {
      const days = program.days.map((d, i) => (i === 2 ? rebuildDay(program, 2, { focus }, gym) : d));
      expect(programOutput.safeParse({ ...program, days }).success).toBe(true);
    }
  });
});
