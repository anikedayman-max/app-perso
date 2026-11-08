import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { VISUAL_COMPONENTS } from "../visuals/components.ts";
import { z } from "zod";
import {
  certSchema,
  flashcardFileSchema,
  glossaryFileSchema,
  lessonSchema,
  questionSchema,
  type Cert,
  type FlashcardFile,
  type GlossaryEntry,
  type Lesson,
  type Question,
} from "./schema.ts";

export type ContentIssue = { file: string; path?: string; message: string };
export type CertContent = {
  cert: Cert;
  lessons: Lesson[];
  questions: Question[];
  flashcardFiles: FlashcardFile[];
};
export type ContentBundle = { certs: CertContent[]; glossary: GlossaryEntry[] };

const questionFileSchema = z.object({ questions: z.array(questionSchema) });

class Reader {
  readonly issues: ContentIssue[] = [];
  private readonly root: string;
  constructor(root: string) {
    this.root = root;
  }

  add(file: string, message: string, issuePath?: string) {
    this.issues.push({ file, message, ...(issuePath ? { path: issuePath } : {}) });
  }

  list(rel: string): string[] {
    const dir = path.join(this.root, rel);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((name) => /\.ya?ml$/.test(name))
      .sort()
      .map((name) => `${rel}/${name}`);
  }

  read<T>(rel: string, schema: z.ZodType<T>): T | undefined {
    let data: unknown;
    try {
      data = parse(readFileSync(path.join(this.root, rel), "utf8"));
    } catch (error) {
      this.add(rel, `invalid YAML: ${(error as Error).message}`);
      return undefined;
    }
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) this.add(rel, issue.message, issue.path.join("."));
    return undefined;
  }
}

const hostOf = (url: string) => new URL(url).hostname;

function checkSources(
  reader: Reader,
  file: string,
  sources: string[],
  hosts: Set<string>,
  at: string,
) {
  sources.forEach((url, i) => {
    if (!hosts.has(hostOf(url)))
      reader.add(file, `source host "${hostOf(url)}" is not declared in sourceHosts`, `${at}${i}`);
  });
}

const baseName = (rel: string) => path.basename(rel).replace(/\.ya?ml$/, "");

type LoadedCert = {
  content: CertContent;
  files: { lessons: Map<string, string>; questions: Map<string, string> };
};

function loadCert(reader: Reader, folder: string): LoadedCert | undefined {
  const dir = `certs/${folder}`;
  const certFile = `${dir}/cert.yaml`;
  const cert = reader.read(certFile, certSchema);
  if (!cert) return undefined;
  if (cert.id !== folder) {
    reader.add(certFile, `cert id "${cert.id}" does not match its folder "${folder}"`, "id");
    return undefined;
  }

  const sectionIds = new Set(cert.domains.flatMap((d) => d.sections.map((s) => s.id)));
  const skillIds = new Set(
    cert.domains.flatMap((d) => d.sections.flatMap((s) => s.skills.map((k) => k.id))),
  );
  const hosts = new Set(cert.sourceHosts);
  const checkCertId = (file: string, certId: string, at: string) => {
    if (certId !== cert.id) reader.add(file, `certId "${certId}" does not match "${cert.id}"`, at);
  };

  const lessons: { file: string; lesson: Lesson }[] = [];
  for (const file of reader.list(`${dir}/lessons`)) {
    const lesson = reader.read(file, lessonSchema);
    if (!lesson) continue;
    if (lesson.id !== baseName(file))
      reader.add(file, `lesson id "${lesson.id}" must match its file name`, "id");
    checkCertId(file, lesson.certId, "certId");
    checkSources(reader, file, lesson.sources, hosts, "sources.");
    lesson.skillIds.forEach((id, i) => {
      if (!skillIds.has(id)) reader.add(file, `unknown skill "${id}"`, `skillIds.${i}`);
    });
    lesson.sectionIds.forEach((id, i) => {
      if (!sectionIds.has(id)) reader.add(file, `unknown section "${id}"`, `sectionIds.${i}`);
    });
    if (
      lesson.visual.kind === "component" &&
      !VISUAL_COMPONENTS.includes(lesson.visual.component)
    ) {
      reader.add(file, `no bespoke visual named "${lesson.visual.component}"`, "visual.component");
    }
    lessons.push({ file, lesson });
  }
  const lessonIds = new Set<string>();
  for (const { file, lesson } of lessons) {
    if (lessonIds.has(lesson.id)) reader.add(file, `duplicate lesson id "${lesson.id}"`, "id");
    lessonIds.add(lesson.id);
  }
  for (const { file, lesson } of lessons) {
    lesson.prerequisites.forEach((id, i) => {
      if (!lessonIds.has(id))
        reader.add(file, `unknown prerequisite lesson "${id}"`, `prerequisites.${i}`);
    });
  }

  const questions: Question[] = [];
  const questionIds = new Set<string>();
  const questionFiles = new Map<string, string>();
  for (const file of reader.list(`${dir}/questions`)) {
    const skill = baseName(file);
    if (!skillIds.has(skill)) {
      reader.add(file, `question files must be named after a blueprint skill id, not "${skill}"`);
      continue;
    }
    const parsed = reader.read(file, questionFileSchema);
    if (!parsed) continue;
    parsed.questions.forEach((q, i) => {
      const at = `questions.${i}`;
      checkCertId(file, q.certId, `${at}.certId`);
      checkSources(reader, file, q.sources, hosts, `${at}.sources.`);
      if (questionIds.has(q.id)) reader.add(file, `duplicate question id "${q.id}"`, `${at}.id`);
      questionIds.add(q.id);
      questionFiles.set(q.id, file);
      if (!q.skillIds.includes(skill)) {
        reader.add(
          file,
          `question ${q.id} must list ${skill} in skillIds to live in ${skill}.yaml`,
          `${at}.skillIds`,
        );
      }
      q.skillIds.forEach((id, j) => {
        if (!skillIds.has(id)) reader.add(file, `unknown skill "${id}"`, `${at}.skillIds.${j}`);
      });
      if (!lessonIds.has(q.lessonId))
        reader.add(file, `unknown lesson "${q.lessonId}"`, `${at}.lessonId`);
      questions.push(q);
    });
  }

  const flashcardFiles: FlashcardFile[] = [];
  for (const file of reader.list(`${dir}/flashcards`)) {
    const parsed = reader.read(file, flashcardFileSchema);
    if (!parsed) continue;
    if (!lessonIds.has(parsed.lessonId))
      reader.add(file, `unknown lesson "${parsed.lessonId}"`, "lessonId");
    parsed.cards.forEach((c, i) =>
      checkSources(reader, file, c.sources, hosts, `cards.${i}.sources.`),
    );
    flashcardFiles.push(parsed);
  }

  return {
    content: { cert, lessons: lessons.map((l) => l.lesson), questions, flashcardFiles },
    files: {
      lessons: new Map(lessons.map((l) => [l.lesson.id, l.file])),
      questions: questionFiles,
    },
  };
}

/** Progress rows are keyed by lesson and question id alone, so ids must not repeat across certs. */
function checkGlobalIds(reader: Reader, loaded: LoadedCert[]) {
  const owners = { lesson: new Map<string, string>(), question: new Map<string, string>() };
  for (const { content, files } of loaded) {
    const certId = content.cert.id;
    for (const lesson of content.lessons) {
      const owner = owners.lesson.get(lesson.id);
      if (owner && owner !== certId)
        reader.add(
          files.lessons.get(lesson.id)!,
          `lesson id "${lesson.id}" already used by cert ${owner}`,
          "id",
        );
      else owners.lesson.set(lesson.id, certId);
    }
    for (const q of content.questions) {
      const owner = owners.question.get(q.id);
      if (owner && owner !== certId)
        reader.add(
          files.questions.get(q.id)!,
          `question id "${q.id}" already used by cert ${owner}`,
        );
      else owners.question.set(q.id, certId);
    }
  }
}

export function loadContent(root: string): { content: ContentBundle; issues: ContentIssue[] } {
  const reader = new Reader(root);
  const certsDir = path.join(root, "certs");
  const folders = existsSync(certsDir)
    ? readdirSync(certsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
    : [];

  const loaded = folders.flatMap((folder) => loadCert(reader, folder) ?? []);
  checkGlobalIds(reader, loaded);
  const certs = loaded.map((l) => l.content);
  const glossary = existsSync(path.join(root, "glossary.yaml"))
    ? (reader.read("glossary.yaml", glossaryFileSchema)?.entries ?? [])
    : [];
  const allHosts = new Set(certs.flatMap((c) => c.cert.sourceHosts));
  glossary.forEach((entry, i) =>
    checkSources(reader, "glossary.yaml", entry.sources, allHosts, `entries.${i}.sources.`),
  );

  return { content: { certs, glossary }, issues: reader.issues };
}
