import type { ContentBundle } from "./load.ts";

/** Every URL referenced by the content, mapped to where it is used. */
export function collectUrls(bundle: ContentBundle): Map<string, string[]> {
  const urls = new Map<string, string[]>();
  const add = (url: string, ref: string) => {
    const refs = urls.get(url) ?? [];
    if (!refs.includes(ref)) refs.push(ref);
    urls.set(url, refs);
  };

  for (const { cert, lessons, questions, flashcardFiles } of bundle.certs) {
    add(cert.studyGuideUrl, `${cert.id} study guide`);
    for (const param of [cert.exam.questionCount, cert.exam.durationMinutes]) {
      if (param.source) add(param.source, `${cert.id} exam parameters`);
    }
    for (const r of cert.officialResources) {
      if (r.url) add(r.url, `${cert.id} official resource ${r.kind}`);
    }
    for (const l of lessons) for (const url of l.sources) add(url, `${cert.id} lesson ${l.id}`);
    for (const q of questions) for (const url of q.sources) add(url, `${cert.id} question ${q.id}`);
    for (const f of flashcardFiles) {
      for (const card of f.cards)
        for (const url of card.sources) add(url, `${cert.id} flashcards ${f.lessonId}`);
    }
  }
  for (const entry of bundle.glossary)
    for (const url of entry.sources) add(url, `glossary ${entry.id}`);

  return urls;
}
