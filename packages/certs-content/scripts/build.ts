// Valide content/ puis l'écrit en JSON pour le hub.
// Usage : node --experimental-strip-types scripts/build.ts <dossier de sortie>
// Le dossier est vidé à chaque build : il ne contient que du généré (gitignoré).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bundleFiles } from "../src/bundle.ts";
import { loadContent } from "../src/content/load.ts";
import { formatIssue } from "../src/content/store.ts";

const out = process.argv[2];
if (!out) {
  console.error("Usage : build.ts <dossier de sortie>");
  process.exit(2);
}

const root = path.join(import.meta.dirname, "..", "content");
const { content, issues } = loadContent(root);
if (issues.length > 0) {
  console.error(`✗ ${issues.length} problème(s) dans le contenu :`);
  for (const issue of issues) console.error(`  ${formatIssue(issue)}`);
  process.exit(1);
}

const target = path.resolve(out);
rmSync(target, { recursive: true, force: true });
let bytes = 0;
for (const [rel, data] of bundleFiles(content)) {
  const file = path.join(target, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  const json = JSON.stringify(data);
  bytes += json.length;
  writeFileSync(file, json);
}

const summary = content.certs
  .map((c) => `${c.cert.code} ${c.lessons.length} leçons / ${c.questions.length} questions`)
  .join(", ");
console.log(`✓ contenu certifs : ${summary} -> ${path.relative(process.cwd(), target)} (${Math.round(bytes / 1024)} Ko)`);
