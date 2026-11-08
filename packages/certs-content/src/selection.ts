export type Rng = () => number;

/** mulberry32: small, seedable, good enough to make sessions reproducible in tests. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws without replacement, proportionally to weight; a pool of zero weights is drawn uniformly. */
export function weightedSample<T extends { weight: number }>(
  items: T[],
  count: number,
  rng: Rng,
): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((sum, item) => sum + item.weight, 0);
    let index: number;
    if (total <= 0) {
      index = Math.floor(rng() * pool.length);
    } else {
      let r = rng() * total;
      index = pool.findIndex((item) => (r -= item.weight) < 0 && item.weight > 0);
      if (index === -1) index = pool.findIndex((item) => item.weight > 0);
    }
    picked.push(...pool.splice(index, 1));
  }
  return picked;
}
