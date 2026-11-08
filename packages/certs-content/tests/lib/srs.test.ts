import { describe, expect, it } from "vitest";
import { dueAt, isDue, sm2 } from "../../src/srs.ts";

describe("SM-2", () => {
  it("increases interval and ease on Good", () => {
    const { ease: e0, interval: i0 } = sm2({ ease: 2.5, interval: 1, reps: 2 }, "good");
    expect(e0).toBeCloseTo(2.5, 1);
    expect(i0).toBeGreaterThan(1);
  });

  it("resets interval and reps on Again, keeps ease ≥ 1.3", () => {
    const { ease: e1, interval: i1, reps: r1 } = sm2({ ease: 2.5, interval: 10, reps: 5 }, "again");
    expect(i1).toBe(1);
    expect(r1).toBe(1);
    expect(e1).toBeGreaterThanOrEqual(1.3);
  });

  it("Easy multiplies interval by ease, Hard by ease-0.5", () => {
    const s = { ease: 2.0, interval: 5, reps: 3 };
    const easy = sm2(s, "easy");
    const hard = sm2(s, "hard");
    expect(easy.interval).toBe(11);
    expect(hard.interval).toBe(10);
  });

  it("clips ease to [1.3, 2.5]", () => {
    const low = sm2({ ease: 1.3, interval: 1, reps: 1 }, "again");
    const high = sm2({ ease: 2.5, interval: 1, reps: 1 }, "easy");
    expect(low.ease).toBeGreaterThanOrEqual(1.3);
    expect(high.ease).toBeLessThanOrEqual(2.5);
  });
});

describe("due dates", () => {
  const DAY = 86_400_000;

  it("schedules the next review interval days after the review", () => {
    expect(dueAt({ ease: 2.5, interval: 3, reps: 2 }, 1000)).toBe(1000 + 3 * DAY);
  });

  it("is due from the stored due date onwards, not before", () => {
    const due = 5 * DAY;
    expect(isDue(due, due - 1)).toBe(false);
    expect(isDue(due, due)).toBe(true);
    expect(isDue(due, due + DAY)).toBe(true);
  });
});
