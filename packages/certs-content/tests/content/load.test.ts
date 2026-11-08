import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { stringify } from "yaml";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load.ts";
import { t, validCert, validLesson, validSingleQuestion } from "./builders.ts";

function writeTree(files: Record<string, unknown>): string {
  const root = mkdtempSync(path.join(tmpdir(), "certsprint-content-"));
  for (const [rel, value] of Object.entries(files)) {
    const file = path.join(root, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, typeof value === "string" ? value : stringify(value));
  }
  return root;
}

function validTree(): Record<string, unknown> {
  return {
    "certs/sc-500/cert.yaml": validCert(),
    "certs/sc-500/lessons/sc500-d1-pim.yaml": validLesson(),
    "certs/sc-500/questions/D1.1.1.yaml": { questions: [validSingleQuestion()] },
    "certs/sc-500/flashcards/sc500-d1-pim.yaml": {
      lessonId: "sc500-d1-pim",
      cards: [
        {
          id: "pim-def",
          kind: "definition",
          front: t("PIM ?", "PIM?"),
          back: t("Réponse", "Answer"),
        },
      ],
    },
    "glossary.yaml": {
      entries: [
        {
          id: "pim",
          term: "PIM",
          expansion: "Privileged Identity Management",
          definition: t("Accès privilégié juste-à-temps", "Just-in-time privileged access"),
          sources: [
            "https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure",
          ],
        },
      ],
    },
  };
}

const CLAUDE_DOC = "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview";

function claudeCert(): Record<string, unknown> {
  const cert = validCert();
  return {
    "certs/ccar-f/cert.yaml": {
      ...cert,
      id: "ccar-f",
      code: "CCAR-F",
      sourceHosts: ["platform.claude.com"],
      studyGuideUrl: "https://example.org/exam-guide.pdf",
      officialResources: [],
    },
    "certs/ccar-f/lessons/ccarf-d1-loop.yaml": {
      ...validLesson(),
      id: "ccarf-d1-loop",
      certId: "ccar-f",
      sources: [CLAUDE_DOC],
    },
    "certs/ccar-f/questions/D1.1.1.yaml": {
      questions: [
        {
          ...validSingleQuestion(),
          id: "ccarf-q-0001",
          certId: "ccar-f",
          lessonId: "ccarf-d1-loop",
          sources: [CLAUDE_DOC],
        },
      ],
    },
  };
}

function messages(files: Record<string, unknown>): string[] {
  return loadContent(writeTree(files)).issues.map((i) => `${i.file} ${i.path ?? ""} ${i.message}`);
}

describe("loadContent", () => {
  it("loads a consistent content tree without issues", () => {
    const { content, issues } = loadContent(writeTree(validTree()));
    expect(issues).toEqual([]);
    expect(content.certs).toHaveLength(1);
    const sc500 = content.certs[0];
    expect(sc500.cert.id).toBe("sc-500");
    expect(sc500.lessons.map((l) => l.id)).toEqual(["sc500-d1-pim"]);
    expect(sc500.questions.map((q) => q.id)).toEqual(["sc500-q-0001"]);
    expect(sc500.flashcardFiles[0].cards).toHaveLength(1);
    expect(content.glossary.map((g) => g.id)).toEqual(["pim"]);
  });

  it("reports schema errors with the file they come from instead of throwing", () => {
    const tree = validTree();
    const lesson = validLesson();
    lesson.sources = [];
    tree["certs/sc-500/lessons/sc500-d1-pim.yaml"] = lesson;
    const found = messages(tree);
    expect(found.some((m) => m.startsWith("certs/sc-500/lessons/sc500-d1-pim.yaml sources"))).toBe(
      true,
    );
  });

  it("reports YAML syntax errors", () => {
    const tree = validTree();
    tree["certs/sc-500/lessons/broken.yaml"] = "id: [unclosed";
    expect(messages(tree).some((m) => m.startsWith("certs/sc-500/lessons/broken.yaml"))).toBe(true);
  });

  it("reports a cert whose id does not match its folder", () => {
    const tree = validTree();
    tree["certs/az-700/cert.yaml"] = validCert();
    expect(
      messages(tree).some((m) => m.startsWith("certs/az-700/cert.yaml") && m.includes("folder")),
    ).toBe(true);
  });

  it("reports lessons that reference unknown skills, sections or prerequisites", () => {
    const tree = validTree();
    const lesson = validLesson();
    lesson.skillIds = ["D9.9.9"];
    lesson.prerequisites = ["sc500-missing"];
    tree["certs/sc-500/lessons/sc500-d1-pim.yaml"] = lesson;
    const found = messages(tree);
    expect(found.some((m) => m.includes("D9.9.9"))).toBe(true);
    expect(found.some((m) => m.includes("sc500-missing"))).toBe(true);
  });

  it("reports a lesson whose id does not match its file name", () => {
    const tree = validTree();
    tree["certs/sc-500/lessons/other-name.yaml"] = tree["certs/sc-500/lessons/sc500-d1-pim.yaml"];
    delete tree["certs/sc-500/lessons/sc500-d1-pim.yaml"];
    expect(
      messages(tree).some(
        (m) => m.startsWith("certs/sc-500/lessons/other-name.yaml") && m.includes("file name"),
      ),
    ).toBe(true);
  });

  it("reports questions with an unknown lesson, a skill outside their file, or a duplicate id", () => {
    const tree = validTree();
    const orphan = { ...validSingleQuestion(), id: "sc500-q-0002", lessonId: "sc500-nope" };
    const misplaced = { ...validSingleQuestion(), id: "sc500-q-0003", skillIds: ["D1.1.2"] };
    tree["certs/sc-500/questions/D1.1.1.yaml"] = {
      questions: [validSingleQuestion(), orphan, misplaced],
    };
    tree["certs/sc-500/questions/D1.1.2.yaml"] = {
      questions: [{ ...validSingleQuestion(), skillIds: ["D1.1.2"] }],
    };
    const found = messages(tree);
    expect(found.some((m) => m.includes("sc500-nope"))).toBe(true);
    expect(found.some((m) => m.includes("sc500-q-0003") && m.includes("D1.1.1"))).toBe(true);
    expect(found.some((m) => m.includes("duplicate") && m.includes("sc500-q-0001"))).toBe(true);
  });

  it("reports a question file not named after a skill of the blueprint", () => {
    const tree = validTree();
    tree["certs/sc-500/questions/misc.yaml"] = { questions: [] };
    expect(messages(tree).some((m) => m.startsWith("certs/sc-500/questions/misc.yaml"))).toBe(true);
  });

  it("reports flashcards attached to an unknown lesson", () => {
    const tree = validTree();
    tree["certs/sc-500/flashcards/sc500-ghost.yaml"] = {
      lessonId: "sc500-ghost",
      cards: [{ id: "c1", kind: "fact", front: t("Q"), back: t("R") }],
    };
    expect(messages(tree).some((m) => m.includes("sc500-ghost"))).toBe(true);
  });

  it("reports a bespoke visual component that does not exist", () => {
    const tree = validTree();
    const lesson = validLesson();
    lesson.visual = { kind: "component", component: "NoSuchVisual", caption: t("Flux", "Flow") };
    tree["certs/sc-500/lessons/sc500-d1-pim.yaml"] = lesson;
    expect(messages(tree).some((m) => m.includes("NoSuchVisual"))).toBe(true);
  });

  it("reports teaching sources outside the hosts declared by the cert", () => {
    const tree = validTree();
    tree["certs/sc-500/lessons/sc500-d1-pim.yaml"] = {
      ...validLesson(),
      sources: ["https://www.examtopics.com/discussions/microsoft/view/1"],
    };
    tree["certs/sc-500/questions/D1.1.1.yaml"] = {
      questions: [{ ...validSingleQuestion(), sources: ["https://example.com/a"] }],
    };
    const found = messages(tree);
    expect(found.some((m) => m.includes("lessons/sc500-d1-pim.yaml sources.0"))).toBe(true);
    expect(found.some((m) => m.includes("questions/D1.1.1.yaml questions.0.sources.0"))).toBe(true);
  });

  it("accepts sources from another cert's own hosts and checks the glossary against all certs", () => {
    const tree = { ...validTree(), ...claudeCert() };
    expect(messages(tree)).toEqual([]);
    (tree["glossary.yaml"] as { entries: { sources: string[] }[] }).entries[0].sources = [
      "https://example.com/pim",
    ];
    expect(messages(tree).some((m) => m.includes("glossary.yaml entries.0.sources.0"))).toBe(true);
  });

  it("reports lesson or question ids reused by another cert", () => {
    const other = claudeCert();
    const lesson = other["certs/ccar-f/lessons/ccarf-d1-loop.yaml"] as Record<string, unknown>;
    delete other["certs/ccar-f/lessons/ccarf-d1-loop.yaml"];
    other["certs/ccar-f/lessons/sc500-d1-pim.yaml"] = { ...lesson, id: "sc500-d1-pim" };
    const questions = other["certs/ccar-f/questions/D1.1.1.yaml"] as {
      questions: Record<string, unknown>[];
    };
    questions.questions[0] = {
      ...questions.questions[0],
      id: "sc500-q-0001",
      lessonId: "sc500-d1-pim",
    };
    const found = messages({ ...validTree(), ...other });
    expect(
      found.filter((m) => /(lesson|question) id "sc500-.*" already used by cert/.test(m)),
    ).toHaveLength(2);
  });

  it("loads the real content folder without issues", () => {
    const { issues, content } = loadContent(path.join(process.cwd(), "content"));
    expect(issues).toEqual([]);
    expect(content.certs.map((c) => c.cert.id)).toContain("sc-500");
  });
});
