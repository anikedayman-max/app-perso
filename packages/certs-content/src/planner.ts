/** Every constant here is an estimate shown to the learner as an assumption, not a measured value. */
export const PLAN_ASSUMPTIONS = {
  lessonMinutes: 15,
  drillMinutes: 10,
  /** The blueprint has 87 skills for about 50 planned lessons of 1 to 2 skills each. */
  skillsPerLesson: 1.75,
  mockExams: 2,
  minDays: 7,
} as const;

export type Recommendation = {
  workloadMinutes: number;
  recommendedDays: number;
  requiredMinutesPerDay?: number;
  fits?: boolean;
};

export function recommend(input: {
  skillsRemaining: number;
  examMinutes: number;
  minutesPerDay: number;
  days?: number;
}): Recommendation {
  const { lessonMinutes, drillMinutes, mockExams, minDays, skillsPerLesson } = PLAN_ASSUMPTIONS;
  const lessonsRemaining = Math.ceil(input.skillsRemaining / skillsPerLesson);
  // Each mock exam is followed by a review of the same length.
  const workloadMinutes =
    lessonsRemaining * (lessonMinutes + drillMinutes) + mockExams * input.examMinutes * 2;
  const recommendedDays = Math.max(minDays, Math.ceil(workloadMinutes / input.minutesPerDay));
  if (input.days === undefined) return { workloadMinutes, recommendedDays };
  const requiredMinutesPerDay = Math.ceil(workloadMinutes / input.days);
  return {
    workloadMinutes,
    recommendedDays,
    requiredMinutesPerDay,
    fits: requiredMinutesPerDay <= input.minutesPerDay,
  };
}

/** Last two days are the mock exams; about 85% of the rest is learning, 15% catch-up. */
export function phases(days: number): { learn: number; catchUp: number; exams: number } {
  const exams = PLAN_ASSUMPTIONS.mockExams;
  const rest = Math.max(0, days - exams);
  const learn = Math.round(rest * 0.82);
  return { learn, catchUp: rest - learn, exams: days - rest };
}

/** Workload left, in "whole skills": each skill counts for what it still lacks to reach mastery 100. */
export function remainingSkills(masteries: number[]): number {
  const deficit = masteries.reduce((sum, m) => sum + (100 - m) / 100, 0);
  return Math.max(0, Math.ceil(deficit - 1e-9));
}
