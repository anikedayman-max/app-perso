/** Supermemo-2 spaced repetition state. */
export interface SM2State {
  ease: number; // [1.3, 2.5]
  interval: number; // days
  reps: number; // consecutive correct
}

type Response = "again" | "hard" | "good" | "easy";

/**
 * SM-2 update: given a response (1-4), compute next ease, interval, and repetitions.
 * Response 0=again (fail), 1=hard, 2=good, 3=easy.
 */
export function sm2(state: SM2State, response: Response): SM2State {
  const q = { again: 0, hard: 1, good: 2, easy: 3 }[response];
  const EF = Math.max(1.3, Math.min(2.5, state.ease + 0.1 * (q - 2)));

  if (q === 0) {
    return { ease: EF, interval: 1, reps: 1 };
  }
  const newReps = state.reps + 1;
  let newInterval: number;
  if (newReps === 1) {
    newInterval = 1;
  } else if (newReps === 2) {
    newInterval = 3;
  } else {
    newInterval = Math.round(state.interval * EF);
  }
  return { ease: EF, interval: newInterval, reps: newReps };
}

/** Due date for a card given its state (today as epoch ms). */
export function dueAt(state: SM2State, now: number = Date.now()): number {
  return now + state.interval * 86400000;
}

/** A card is due once its stored due date (epoch ms) has been reached. */
export function isDue(due: number, now: number = Date.now()): boolean {
  return now >= due;
}
