import path from "node:path";
import { loadContent } from "../src/content/load.ts";
import { formatIssue } from "../src/content/store.ts";

const { content, issues } = loadContent(path.join(process.cwd(), "content"));

if (issues.length > 0) {
  console.error(`✗ ${issues.length} content issue(s):`);
  for (const issue of issues) console.error(`  ${formatIssue(issue)}`);
  process.exit(1);
}

for (const { cert, lessons, questions, flashcardFiles } of content.certs) {
  const cards = flashcardFiles.reduce((n, f) => n + f.cards.length, 0);
  console.log(
    `✓ ${cert.code}: ${lessons.length} lesson(s), ${questions.length} question(s), ${cards} dedicated flashcard(s)`,
  );
}
console.log(
  `✓ glossary: ${content.glossary.length} entr${content.glossary.length === 1 ? "y" : "ies"}`,
);
