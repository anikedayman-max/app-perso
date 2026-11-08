import path from "node:path";
import { collectUrls } from "../src/content/links.ts";
import { createContentStore } from "../src/content/store.ts";

const CONCURRENCY = 6;
const TIMEOUT_MS = 15_000;

async function check(url: string): Promise<string | undefined> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // Some servers reject HEAD; GET tells whether the page really exists.
      if (res.status === 405 || res.status === 403) {
        res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
      }
      if (res.ok) return undefined;
      if (res.status < 500) return `HTTP ${res.status}`;
      if (attempt === 1) return `HTTP ${res.status}`;
    } catch (error) {
      if (attempt === 1) return (error as Error).message;
    }
  }
  return undefined;
}

const store = createContentStore(path.join(process.cwd(), "content"), { cache: true });
const urls = [...collectUrls(store.get()).entries()];
console.log(`Checking ${urls.length} URL(s)…`);

const broken: { url: string; reason: string; refs: string[] }[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < urls.length) {
      const [url, refs] = urls[next++]!;
      const reason = await check(url);
      if (reason) broken.push({ url, reason, refs });
    }
  }),
);

if (broken.length > 0) {
  console.error(`✗ ${broken.length} broken URL(s):`);
  for (const b of broken)
    console.error(`  ${b.url} — ${b.reason}\n    used by: ${b.refs.join(", ")}`);
  process.exit(1);
}
console.log(`✓ all ${urls.length} URL(s) respond`);
