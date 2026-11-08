import path from "node:path";
import { computeCoverage, THRESHOLDS } from "../src/content/coverage.ts";
import { createContentStore } from "../src/content/store.ts";

const strict = process.argv.includes("--strict");
const store = createContentStore(path.join(process.cwd(), "content"), { cache: true });

let complete = true;
for (const certContent of store.get().certs) {
  const report = computeCoverage(certContent);
  complete &&= report.complete;
  const { cert } = certContent;

  console.log(
    `\n${cert.code} — skill × {lessons, flashcards, questions}` +
      ` (targets: ≥${THRESHOLDS.lessonsPerSkill} lesson, ≥${THRESHOLDS.flashcardsPerLesson} cards/lesson, ≥${THRESHOLDS.questionsPerSkill} questions)\n`,
  );
  console.log("  skill      lessons  cards  questions  status");
  for (const s of report.skills) {
    console.log(
      `  ${s.skillId.padEnd(9)}  ${String(s.lessons).padStart(7)}  ${String(s.flashcards).padStart(5)}  ${String(s.questions).padStart(9)}  ${s.ok ? "✓" : "✗"}`,
    );
  }
  const thin = report.lessons.filter((l) => !l.ok);
  if (thin.length > 0) {
    console.log(`\n  Lessons under ${THRESHOLDS.flashcardsPerLesson} flashcards:`);
    for (const l of thin) console.log(`    ${l.lessonId}: ${l.flashcards}`);
  }

  for (const domain of cert.domains) {
    const rows = report.skills.filter((s) => s.domainId === domain.id);
    console.log(`  ${domain.id}: ${rows.filter((s) => s.ok).length}/${rows.length} skills covered`);
  }
  const covered = report.skills.filter((s) => s.ok).length;
  console.log(`\n  Total: ${covered}/${report.skills.length} skills covered`);
}

if (strict && !complete) {
  console.error("\n✗ Coverage below target (--strict).");
  process.exit(1);
}
