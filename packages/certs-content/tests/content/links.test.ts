import { describe, expect, it } from "vitest";
import { collectUrls } from "../../src/content/links.ts";
import type { ContentBundle } from "../../src/content/load.ts";
import {
  certSchema,
  glossaryEntrySchema,
  lessonSchema,
  questionSchema,
} from "../../src/content/schema.ts";
import { t, validCert, validLesson, validSingleQuestion } from "./builders.ts";

const LESSON_SOURCE =
  "https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure";

function bundle(): ContentBundle {
  return {
    certs: [
      {
        cert: certSchema.parse(validCert()),
        lessons: [lessonSchema.parse(validLesson())],
        questions: [questionSchema.parse(validSingleQuestion())],
        flashcardFiles: [],
      },
    ],
    glossary: [
      glossaryEntrySchema.parse({
        id: "pim",
        term: "PIM",
        definition: t("Déf", "Def"),
        sources: [
          "https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/",
        ],
      }),
    ],
  };
}

describe("collectUrls", () => {
  it("gathers every URL once, with where it is used", () => {
    const urls = collectUrls(bundle());
    expect(urls.get(LESSON_SOURCE)).toEqual([
      "sc-500 lesson sc500-d1-pim",
      "sc-500 question sc500-q-0001",
    ]);
    expect(urls.get("https://aka.ms/examdemo")).toEqual(["sc-500 official resource exam-sandbox"]);
    expect(
      urls.has(
        "https://learn.microsoft.com/en-us/credentials/support/exam-duration-exam-experience",
      ),
    ).toBe(true);
    expect(
      urls.has(
        "https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/",
      ),
    ).toBe(true);
  });

  it("skips official resources that have no URL yet", () => {
    const refs = [...collectUrls(bundle()).values()].flat();
    expect(refs.some((r) => r.includes("practice-assessment"))).toBe(false);
  });
});
