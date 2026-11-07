import { EXERCISE_BY_ID, type ProgramBlock, type ProgramDay, type ProgramItem } from '@perso/shared';

/**
 * Une séance = une suite linéaire d'étapes. Le lecteur avance d'étape en
 * étape ; le repos appartient à l'étape qu'il suit.
 */
export interface Step {
  key: string;
  bi: number;
  ii: number;
  ex: string;
  block: ProgramBlock['type'];
  blockTitle: string;
  /** set : série à répétitions (validée à la main) ; timed : effort chronométré (avance seul). */
  mode: 'set' | 'timed';
  set: number;
  sets: number;
  round?: number;
  rounds?: number;
  side?: 'gauche' | 'droit';
  work_s: number | null;
  rest_s: number;
  item: ProgramItem;
  /** Enregistrée dans le journal (pas l'échauffement ni les étirements). */
  logged: boolean;
}

export const slotKey = (bi: number, ii: number) => `${bi}:${ii}`;

export function flatten(day: ProgramDay, swaps: Record<string, string>): Step[] {
  const out: Step[] = [];
  day.blocks.forEach((b, bi) => {
    const logged = b.type === 'main' || b.type === 'circuit';
    const items = b.items.map((it, ii) => ({ ...it, ex: swaps[slotKey(bi, ii)] ?? it.ex }));
    if (b.type === 'circuit') {
      const rounds = b.rounds ?? 1;
      for (let r = 1; r <= rounds; r++)
        items.forEach((it, ii) => {
          const lastOfRound = ii === items.length - 1;
          out.push({
            key: `${bi}:${ii}:${r}`,
            bi, ii, ex: it.ex, block: b.type, blockTitle: b.title,
            mode: 'timed', set: r, sets: rounds, round: r, rounds,
            work_s: it.time_s ?? 30,
            rest_s: lastOfRound ? (r < rounds ? (b.round_rest_s ?? 60) : 0) : it.rest_s,
            item: it, logged,
          });
        });
      return;
    }
    items.forEach((it, ii) => {
      const x = EXERCISE_BY_ID[it.ex];
      const timed = it.time_s != null || x?.mode === 'time';
      // Étirements / mobilité par côté : deux passages chronométrés.
      const sides: (Step['side'] | undefined)[] = timed && x?.perSide && !logged ? ['gauche', 'droit'] : [undefined];
      for (let s = 1; s <= it.sets; s++)
        for (const side of sides)
          out.push({
            key: `${bi}:${ii}:${s}${side ? `:${side}` : ''}`,
            bi, ii, ex: it.ex, block: b.type, blockTitle: b.title,
            mode: timed ? 'timed' : 'set', set: s, sets: it.sets, side,
            work_s: timed ? (it.time_s ?? 30) : null,
            rest_s: side === 'gauche' ? 5 : it.rest_s,
            item: it, logged,
          });
    });
  });
  if (out.length) out[out.length - 1]!.rest_s = 0;
  return out;
}

/** Première étape d'un autre exercice que celui en cours (bouton "Passer"). */
export function nextExerciseIdx(steps: Step[], idx: number): number {
  const cur = steps[idx];
  if (!cur) return steps.length;
  let i = idx + 1;
  while (i < steps.length && steps[i]!.bi === cur.bi && steps[i]!.ii === cur.ii && cur.block !== 'circuit') i++;
  return i;
}
