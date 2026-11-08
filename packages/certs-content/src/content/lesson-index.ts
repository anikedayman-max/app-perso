import type { Lesson } from "./schema.ts";

/** Where each lesson appears in the skills tree: skill lessons per skill, foundations per section. */
export function indexLessons(lessons: Lesson[]) {
  const bySkill = new Map<string, Lesson[]>();
  const bySection = new Map<string, Lesson[]>();
  const add = (map: Map<string, Lesson[]>, key: string, lesson: Lesson) =>
    map.set(key, [...(map.get(key) ?? []), lesson]);

  for (const lesson of lessons) {
    if (lesson.kind === "foundation") {
      for (const id of lesson.sectionIds) add(bySection, id, lesson);
    } else {
      for (const id of lesson.skillIds) add(bySkill, id, lesson);
    }
  }
  const ids = new Map(lessons.map((l) => [l.id, l]));

  return {
    forSkill: (skillId: string) => bySkill.get(skillId) ?? [],
    foundationsFor: (sectionId: string) => bySection.get(sectionId) ?? [],
    byId: (id: string) => ids.get(id),
  };
}
