import { describe, expect, it } from "vitest";
import { PLAN_ASSUMPTIONS, phases, recommend, remainingSkills } from "../../src/planner.ts";

describe("recommend", () => {
  const input = { skillsRemaining: 10, examMinutes: 100 };

  it("sums lessons, drills and two mock exams with their review", () => {
    const { lessonMinutes, drillMinutes, mockExams, skillsPerLesson } = PLAN_ASSUMPTIONS;
    const lessons = Math.ceil(10 / skillsPerLesson);
    const expected = lessons * (lessonMinutes + drillMinutes) + mockExams * 100 * 2;
    expect(recommend({ ...input, minutesPerDay: 60 }).workloadMinutes).toBe(expected);
  });

  it("recommends the number of days needed at the chosen daily time", () => {
    const { workloadMinutes, recommendedDays } = recommend({ ...input, minutesPerDay: 60 });
    expect(recommendedDays).toBe(Math.ceil(workloadMinutes / 60));
  });

  it("never recommends fewer days than the exam schedule needs", () => {
    expect(
      recommend({ skillsRemaining: 0, examMinutes: 10, minutesPerDay: 600 }).recommendedDays,
    ).toBe(PLAN_ASSUMPTIONS.minDays);
  });

  it("tells whether the chosen period is long enough", () => {
    const { workloadMinutes } = recommend({ ...input, minutesPerDay: 60 });
    const short = recommend({ ...input, minutesPerDay: 60, days: 3 });
    expect(short.fits).toBe(false);
    expect(short.requiredMinutesPerDay).toBe(Math.ceil(workloadMinutes / 3));
    expect(recommend({ ...input, minutesPerDay: 60, days: 60 }).fits).toBe(true);
  });
});

describe("a full blueprint fits the 2 to 4 week goal", () => {
  it("needs about a month at one hour a day, not three months", () => {
    const { recommendedDays } = recommend({
      skillsRemaining: 87,
      examMinutes: 100,
      minutesPerDay: 60,
    });
    expect(recommendedDays).toBeGreaterThanOrEqual(21);
    expect(recommendedDays).toBeLessThanOrEqual(35);
  });
});

describe("phases", () => {
  it("ends with two mock exam days and splits the rest into learning and catch-up", () => {
    expect(phases(28)).toEqual({ learn: 21, catchUp: 5, exams: 2 });
  });

  it("always covers every day of the period", () => {
    for (const days of [7, 14, 21, 28, 35]) {
      const p = phases(days);
      expect(p.learn + p.catchUp + p.exams).toBe(days);
    }
  });
});

describe("remainingSkills", () => {
  it("adds up the mastery deficit of every skill, rounded up", () => {
    expect(remainingSkills([0, 0, 0])).toBe(3);
    expect(remainingSkills([100, 100])).toBe(0);
    expect(remainingSkills([50, 50, 50])).toBe(2);
    expect(remainingSkills([90, 90, 90])).toBe(1);
  });
});
