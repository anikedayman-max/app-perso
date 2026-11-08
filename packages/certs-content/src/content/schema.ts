import { z } from "zod";

type Ctx = z.RefinementCtx;
type Path = (string | number)[];

const text = z.string().trim().min(1);
export const localized = z.object({ fr: text, en: text });
/** Official product names stay untranslated: a plain string is shown as-is in every language. */
export const label = z.union([text, localized]);

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a lowercase slug");
const shortId = z.string().regex(/^[a-z0-9]+$/, "must be lowercase alphanumeric");
const nodeId = z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/, "must be a Mermaid-safe identifier");
export const domainId = z.string().regex(/^D\d+$/, "must look like D1");
export const sectionId = z.string().regex(/^D\d+\.\d+$/, "must look like D1.1");
export const skillId = z.string().regex(/^D\d+\.\d+\.\d+$/, "must look like D1.1.1");

/** Which hosts count as an official source depends on the cert; the loader checks that. */
const httpsUrl = z.url().refine((u) => new URL(u).protocol === "https:", "must be an https URL");
const hostname = z.string().regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/, "must be a bare host name");

function localizedList(max: number) {
  return z
    .object({ fr: z.array(text).min(1).max(max), en: z.array(text).min(1).max(max) })
    .refine((v) => v.fr.length === v.en.length, "fr and en must have the same number of items");
}

function issue(ctx: Ctx, path: Path, message: string) {
  ctx.addIssue({ code: "custom", path, message });
}

function checkUnique(ctx: Ctx, ids: string[], path: Path, what: string) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) issue(ctx, path, `duplicate ${what} id "${id}"`);
    seen.add(id);
  }
}

const reviewFields = {
  status: z.enum(["draft", "verified"]),
  verifiedAt: z.iso.date().optional(),
  needsHumanReview: z.boolean().default(false),
  previewFeature: z.boolean().default(false),
};

function checkReview(v: { status: string; verifiedAt?: string }, ctx: Ctx) {
  if (v.status === "verified" && !v.verifiedAt) {
    issue(ctx, ["verifiedAt"], "required when status is verified");
  }
}

const tableShape = {
  columns: z.array(label).min(2).max(6),
  rows: z
    .array(z.object({ label, cells: z.array(label) }))
    .min(1)
    .max(12),
};

function checkTable(t: { columns: unknown[]; rows: { cells: unknown[] }[] }, ctx: Ctx, path: Path) {
  t.rows.forEach((row, i) => {
    if (row.cells.length !== t.columns.length) {
      issue(
        ctx,
        [...path, "rows", i, "cells"],
        `expected ${t.columns.length} cells, got ${row.cells.length}`,
      );
    }
  });
}

// ---------- Visuals ----------

const graphVisual = z
  .object({
    kind: z.enum(["flow", "architecture", "decision"]),
    direction: z.enum(["LR", "TB"]).default("LR"),
    caption: localized,
    recall: z.boolean().default(true),
    groups: z.array(z.object({ id: nodeId, label })).default([]),
    recap: z
      .array(z.object({ title: localized, nodeIds: z.array(nodeId).min(1) }))
      .min(2)
      .max(5)
      .optional(),
    nodes: z
      .array(
        z.object({
          id: nodeId,
          label,
          detail: localized,
          shape: z.enum(["box", "round", "decision", "database", "stadium"]).default("box"),
          group: nodeId.optional(),
        }),
      )
      .min(2)
      .max(12),
    edges: z.array(z.object({ from: nodeId, to: nodeId, label: label.optional() })),
  })
  .superRefine((v, ctx) => {
    const ids = v.nodes.map((n) => n.id);
    checkUnique(ctx, ids, ["nodes"], "node");
    const known = new Set(ids);
    if (v.recap) {
      const covered = v.recap.flatMap((group) => group.nodeIds);
      checkUnique(ctx, covered, ["recap"], "recap node");
      for (const id of covered) {
        if (!known.has(id)) issue(ctx, ["recap"], `unknown node "${id}"`);
      }
      for (const id of ids) {
        if (!covered.includes(id)) issue(ctx, ["recap"], `node "${id}" missing from recap`);
      }
    }
    const groups = new Set(v.groups.map((g) => g.id));
    v.edges.forEach((e, i) => {
      if (!known.has(e.from)) issue(ctx, ["edges", i, "from"], `unknown node "${e.from}"`);
      if (!known.has(e.to)) issue(ctx, ["edges", i, "to"], `unknown node "${e.to}"`);
    });
    v.nodes.forEach((n, i) => {
      if (n.group && !groups.has(n.group))
        issue(ctx, ["nodes", i, "group"], `unknown group "${n.group}"`);
    });
  });

const matrixVisual = z
  .object({
    kind: z.literal("matrix"),
    caption: localized,
    recall: z.boolean().default(true),
    ...tableShape,
  })
  .superRefine((v, ctx) => checkTable(v, ctx, []));

const componentVisual = z.object({
  kind: z.literal("component"),
  component: z.string().regex(/^[A-Z][A-Za-z0-9]*$/, "must be a React component name"),
  caption: localized,
});

export const visualSchema = z.discriminatedUnion("kind", [
  graphVisual,
  matrixVisual,
  componentVisual,
]);

// ---------- Lessons ----------

const keyPoint = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  fr: text,
  en: text,
  examWeight: z.enum(["high", "medium", "low"]),
});

export const lessonSchema = z
  .object({
    id: slug,
    certId: slug,
    kind: z.enum(["skill", "foundation"]).default("skill"),
    skillIds: z.array(skillId).max(3).default([]),
    sectionIds: z.array(sectionId).max(3).default([]),
    estMinutes: z.number().int().min(5).max(20),
    level: z.enum(["core", "advanced"]),
    title: localized,
    tldr: localizedList(5),
    visual: visualSchema,
    concepts: z.array(localized).min(3).max(5),
    keyPoints: z.array(keyPoint).min(1),
    comparison: z.object({ title: localized.optional(), ...tableShape }).optional(),
    decisionRules: z.array(localized).default([]),
    examTraps: z.array(localized).default([]),
    miniLab: z
      .object({
        goal: localized,
        language: z.enum([
          "azcli",
          "powershell",
          "bicep",
          "terraform",
          "kql",
          "json",
          "python",
          "typescript",
          "bash",
          "markdown",
        ]),
        code: text,
        notes: localized.optional(),
      })
      .optional(),
    prerequisites: z.array(slug).default([]),
    sources: z.array(httpsUrl).min(1),
    ...reviewFields,
  })
  .superRefine((l, ctx) => {
    checkReview(l, ctx);
    if (l.kind === "skill" && l.skillIds.length === 0)
      issue(ctx, ["skillIds"], "a skill lesson needs 1 to 3 skillIds");
    if (l.kind === "foundation" && l.sectionIds.length === 0) {
      issue(ctx, ["sectionIds"], "a foundation lesson needs 1 to 3 sectionIds");
    }
    checkUnique(
      ctx,
      l.keyPoints.map((k) => k.id),
      ["keyPoints"],
      "keyPoint",
    );
    if (l.comparison) checkTable(l.comparison, ctx, ["comparison"]);
  });

// ---------- Questions ----------

const why = localized;
const choiceOption = z.object({ id: shortId, fr: text, en: text, correct: z.boolean(), why });

const questionBase = {
  id: slug,
  certId: slug,
  skillIds: z.array(skillId).min(1).max(3),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  stem: localized,
  explanation: localized,
  lessonId: slug,
  caseStudyId: slug.optional(),
  sources: z.array(httpsUrl).min(1),
  tags: z.array(slug).default([]),
  ...reviewFields,
};

function checkCorrectCount(
  ctx: Ctx,
  options: { correct: boolean }[],
  path: Path,
  rule: "one" | "several",
) {
  const n = options.filter((o) => o.correct).length;
  if (rule === "one" && n !== 1) issue(ctx, path, `expected exactly 1 correct option, got ${n}`);
  if (rule === "several" && (n < 2 || n === options.length)) {
    issue(ctx, path, `expected at least 2 correct options and at least 1 wrong one, got ${n}`);
  }
}

const singleQuestion = z
  .object({
    ...questionBase,
    type: z.literal("single"),
    options: z.array(choiceOption).min(2).max(8),
  })
  .superRefine((q, ctx) => {
    checkReview(q, ctx);
    checkUnique(
      ctx,
      q.options.map((o) => o.id),
      ["options"],
      "option",
    );
    checkCorrectCount(ctx, q.options, ["options"], "one");
  });

const multiQuestion = z
  .object({
    ...questionBase,
    type: z.literal("multi"),
    options: z.array(choiceOption).min(3).max(8),
  })
  .superRefine((q, ctx) => {
    checkReview(q, ctx);
    checkUnique(
      ctx,
      q.options.map((o) => o.id),
      ["options"],
      "option",
    );
    checkCorrectCount(ctx, q.options, ["options"], "several");
  });

const yesNoQuestion = z
  .object({
    ...questionBase,
    type: z.literal("yesno-series"),
    statements: z
      .array(z.object({ id: shortId, text: localized, answer: z.enum(["yes", "no"]), why }))
      .min(2)
      .max(5),
  })
  .superRefine((q, ctx) => {
    checkReview(q, ctx);
    checkUnique(
      ctx,
      q.statements.map((s) => s.id),
      ["statements"],
      "statement",
    );
  });

const orderingQuestion = z
  .object({
    ...questionBase,
    type: z.literal("ordering"),
    items: z
      .array(z.object({ id: shortId, text: label, why }))
      .min(3)
      .max(8),
    correctOrder: z.array(shortId).min(2),
  })
  .superRefine((q, ctx) => {
    checkReview(q, ctx);
    const ids = q.items.map((i) => i.id);
    checkUnique(ctx, ids, ["items"], "item");
    checkUnique(ctx, q.correctOrder, ["correctOrder"], "ordered");
    q.correctOrder.forEach((id, i) => {
      if (!ids.includes(id)) issue(ctx, ["correctOrder", i], `unknown item "${id}"`);
    });
  });

const matchingQuestion = z
  .object({
    ...questionBase,
    type: z.literal("matching"),
    targets: z
      .array(z.object({ id: shortId, text: label }))
      .min(2)
      .max(6),
    choices: z
      .array(z.object({ id: shortId, text: label }))
      .min(2)
      .max(8),
    pairs: z.array(z.object({ targetId: shortId, choiceId: shortId, why })),
  })
  .superRefine((q, ctx) => {
    checkReview(q, ctx);
    const targets = q.targets.map((t) => t.id);
    const choices = new Set(q.choices.map((c) => c.id));
    checkUnique(ctx, targets, ["targets"], "target");
    checkUnique(
      ctx,
      q.choices.map((c) => c.id),
      ["choices"],
      "choice",
    );
    checkUnique(
      ctx,
      q.pairs.map((p) => p.targetId),
      ["pairs"],
      "paired target",
    );
    q.pairs.forEach((p, i) => {
      if (!targets.includes(p.targetId))
        issue(ctx, ["pairs", i, "targetId"], `unknown target "${p.targetId}"`);
      if (!choices.has(p.choiceId))
        issue(ctx, ["pairs", i, "choiceId"], `unknown choice "${p.choiceId}"`);
    });
    const paired = new Set(q.pairs.map((p) => p.targetId));
    for (const id of targets)
      if (!paired.has(id)) issue(ctx, ["pairs"], `target "${id}" has no answer`);
  });

const PLACEHOLDER = /\{\{([a-z0-9]+)\}\}/g;

const dropdownQuestion = z
  .object({
    ...questionBase,
    type: z.literal("dropdown-completion"),
    template: label,
    blanks: z
      .array(
        z.object({
          id: shortId,
          options: z
            .array(z.object({ id: shortId, text: label, correct: z.boolean(), why }))
            .min(2)
            .max(6),
        }),
      )
      .min(1)
      .max(6),
  })
  .superRefine((q, ctx) => {
    checkReview(q, ctx);
    const blankIds = q.blanks.map((b) => b.id);
    checkUnique(ctx, blankIds, ["blanks"], "blank");
    q.blanks.forEach((b, i) => {
      checkUnique(
        ctx,
        b.options.map((o) => o.id),
        ["blanks", i, "options"],
        "option",
      );
      checkCorrectCount(ctx, b.options, ["blanks", i, "options"], "one");
    });
    const templates =
      typeof q.template === "string" ? [q.template] : [q.template.fr, q.template.en];
    for (const template of templates) {
      const used = [...template.matchAll(PLACEHOLDER)].map((m) => m[1] ?? "");
      for (const id of used)
        if (!blankIds.includes(id)) issue(ctx, ["template"], `placeholder "${id}" has no blank`);
      for (const id of blankIds)
        if (!used.includes(id)) issue(ctx, ["template"], `blank "${id}" is not in the template`);
    }
  });

export const questionSchema = z.discriminatedUnion("type", [
  singleQuestion,
  multiQuestion,
  yesNoQuestion,
  orderingQuestion,
  matchingQuestion,
  dropdownQuestion,
]);

// ---------- Flashcards ----------

export const flashcardSchema = z.object({
  id: slug,
  kind: z.enum(["definition", "fact", "trap", "comparison"]),
  front: localized,
  back: localized,
  sources: z.array(httpsUrl).default([]),
});

export const flashcardFileSchema = z
  .object({ lessonId: slug, cards: z.array(flashcardSchema).min(1) })
  .superRefine((f, ctx) =>
    checkUnique(
      ctx,
      f.cards.map((c) => c.id),
      ["cards"],
      "card",
    ),
  );

// ---------- Glossary ----------

export const glossaryEntrySchema = z.object({
  id: slug,
  term: text,
  expansion: text.optional(),
  aliases: z.array(text).default([]),
  definition: localized,
  sources: z.array(httpsUrl).min(1),
});

export const glossaryFileSchema = z
  .object({ entries: z.array(glossaryEntrySchema) })
  .superRefine((g, ctx) =>
    checkUnique(
      ctx,
      g.entries.map((e) => e.id),
      ["entries"],
      "glossary",
    ),
  );

// ---------- Certification blueprint ----------

const examParam = z.object({
  value: z.number().int().positive(),
  confirmed: z.boolean(),
  source: httpsUrl.optional(),
});

export const certSchema = z
  .object({
    id: slug,
    code: z.string().regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, "must look like SC-500 or CCAR-F"),
    title: localized,
    /** Hosts accepted as teaching sources for this cert's lessons, questions and cards. */
    sourceHosts: z.array(hostname).min(1),
    studyGuideUrl: httpsUrl,
    blueprintVerifiedAt: z.iso.date(),
    passingScore: z.number().int().min(1).max(1000),
    exam: z.object({ questionCount: examParam, durationMinutes: examParam }),
    officialResources: z
      .array(
        z.object({
          kind: z.enum([
            "study-guide",
            "exam-page",
            "certification-page",
            "training",
            "practice-assessment",
            "exam-sandbox",
          ]),
          label: localized,
          /** Omitted while the resource is not published yet. */
          url: httpsUrl.optional(),
        }),
      )
      .default([]),
    domains: z
      .array(
        z.object({
          id: domainId,
          title: localized,
          weight: z
            .object({
              min: z.number().int().min(0).max(100),
              max: z.number().int().min(0).max(100),
            })
            .refine((w) => w.min <= w.max, "min must not exceed max"),
          sections: z
            .array(
              z.object({
                id: sectionId,
                title: localized,
                tags: z.array(z.enum(["ai"])).default([]),
                skills: z
                  .array(
                    z.object({
                      id: skillId,
                      /** Numbering used by the official guide when it differs from the id. */
                      ref: z.string().optional(),
                      title: localized,
                    }),
                  )
                  .min(1),
              }),
            )
            .min(1),
        }),
      )
      .min(1),
  })
  .superRefine((cert, ctx) => {
    const ids: string[] = [];
    cert.domains.forEach((d, di) => {
      ids.push(d.id);
      d.sections.forEach((s, si) => {
        ids.push(s.id);
        if (!s.id.startsWith(`${d.id}.`))
          issue(ctx, ["domains", di, "sections", si, "id"], `not under ${d.id}`);
        s.skills.forEach((k, ki) => {
          ids.push(k.id);
          if (!k.id.startsWith(`${s.id}.`)) {
            issue(ctx, ["domains", di, "sections", si, "skills", ki, "id"], `not under ${s.id}`);
          }
        });
      });
    });
    checkUnique(ctx, ids, ["domains"], "blueprint");
  });

export type Localized = z.infer<typeof localized>;
export type Label = z.infer<typeof label>;
export type Visual = z.infer<typeof visualSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Flashcard = z.infer<typeof flashcardSchema>;
export type FlashcardFile = z.infer<typeof flashcardFileSchema>;
export type GlossaryEntry = z.infer<typeof glossaryEntrySchema>;
export type Cert = z.infer<typeof certSchema>;
