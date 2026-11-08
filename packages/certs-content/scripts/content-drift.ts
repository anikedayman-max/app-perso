import path from "node:path";
import { compareBlueprint, parseStudyGuide } from "../src/content/drift.ts";
import { createContentStore } from "../src/content/store.ts";

const store = createContentStore(path.join(process.cwd(), "content"), { cache: true });
let failed = false;

for (const { cert } of store.get().certs) {
  if (new URL(cert.studyGuideUrl).hostname !== "learn.microsoft.com") {
    console.log(`– ${cert.code}: no automatic check, the exam guide is not a Microsoft Learn page`);
    continue;
  }
  const res = await fetch(cert.studyGuideUrl, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) {
    console.error(
      `✗ ${cert.code}: study guide returned HTTP ${res.status} (${cert.studyGuideUrl})`,
    );
    failed = true;
    continue;
  }
  const guide = parseStudyGuide(await res.text());
  if (guide.domains.length === 0) {
    console.error(
      `✗ ${cert.code}: no "Skills measured" outline found — the page layout may have changed.`,
    );
    failed = true;
    continue;
  }

  const drift = compareBlueprint(cert, guide);
  if (drift.length === 0) {
    console.log(
      `✓ ${cert.code}: 0 differences with the online study guide (blueprint checked ${cert.blueprintVerifiedAt})`,
    );
    continue;
  }
  failed = true;
  console.error(`✗ ${cert.code}: ${drift.length} difference(s) with the online study guide:`);
  for (const d of drift) {
    console.error(
      `  ${d.kind.padEnd(7)} ${d.level.padEnd(7)} ${d.id ? `${d.id} ` : ""}${d.title}${d.detail ? ` — ${d.detail}` : ""}`,
    );
  }
}

if (failed) process.exit(1);
