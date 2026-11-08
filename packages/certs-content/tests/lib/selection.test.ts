import { describe, expect, it } from "vitest";
import { createRng, weightedSample } from "../../src/selection.ts";

describe("createRng", () => {
  it("is reproducible for a given seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(createRng(43)()).not.toBe(createRng(42)());
  });
});

describe("weightedSample", () => {
  const items = [
    { id: "strong", weight: 0 },
    { id: "weak", weight: 3 },
    { id: "weaker", weight: 9 },
  ];

  it("never picks an item with zero weight while others remain", () => {
    for (let seed = 0; seed < 50; seed++) {
      const picked = weightedSample(items, 2, createRng(seed)).map((i) => i.id);
      expect(picked).not.toContain("strong");
      expect(new Set(picked).size).toBe(2);
    }
  });

  it("favours heavier items", () => {
    const counts = { weak: 0, weaker: 0 };
    for (let seed = 0; seed < 400; seed++) {
      const [first] = weightedSample(items, 1, createRng(seed));
      counts[first.id as "weak" | "weaker"]++;
    }
    expect(counts.weaker).toBeGreaterThan(counts.weak * 2);
  });

  it("falls back to a uniform draw when every weight is zero, and never exceeds the pool", () => {
    const zero = items.map((i) => ({ ...i, weight: 0 }));
    expect(weightedSample(zero, 2, createRng(1))).toHaveLength(2);
    expect(weightedSample(zero, 10, createRng(1))).toHaveLength(3);
  });
});
