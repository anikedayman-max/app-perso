const LEARN =
  "https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure";

export const t = (fr: string, en: string = fr) => ({ fr, en });

export function validLesson(): Record<string, unknown> {
  return {
    id: "sc500-d1-pim",
    certId: "sc-500",
    kind: "skill",
    skillIds: ["D1.1.1"],
    estMinutes: 12,
    level: "core",
    title: t("Privileged Identity Management", "Privileged Identity Management"),
    tldr: { fr: ["Accès juste-à-temps"], en: ["Just-in-time access"] },
    visual: {
      kind: "flow",
      direction: "LR",
      caption: t("Cycle d'activation", "Activation cycle"),
      recall: true,
      nodes: [
        {
          id: "eligible",
          label: t("Éligible", "Eligible"),
          detail: t("Rôle attribuable", "Assignable role"),
        },
        { id: "active", label: "Active", detail: t("Rôle actif", "Active role") },
      ],
      edges: [{ from: "eligible", to: "active", label: t("activation", "activation") }],
    },
    concepts: [t("Concept 1"), t("Concept 2"), t("Concept 3")],
    keyPoints: [{ id: "kp1", fr: "Point", en: "Point", examWeight: "high" }],
    decisionRules: [t("Si A alors B", "If A then B")],
    examTraps: [t("Piège", "Trap")],
    sources: [LEARN],
    status: "draft",
  };
}

export function option(id: string, correct: boolean) {
  return { id, fr: `Option ${id}`, en: `Option ${id}`, correct, why: t("Parce que", "Because") };
}

export function validSingleQuestion(): Record<string, unknown> {
  return {
    id: "sc500-q-0001",
    certId: "sc-500",
    skillIds: ["D1.1.1"],
    type: "single",
    difficulty: 2,
    stem: t("Énoncé", "Stem"),
    options: [option("a", true), option("b", false), option("c", false)],
    explanation: t("Explication", "Explanation"),
    lessonId: "sc500-d1-pim",
    sources: [LEARN],
    tags: [],
    status: "draft",
  };
}

export function validCert(): Record<string, unknown> {
  return {
    id: "sc-500",
    code: "SC-500",
    title: t("Titre", "Title"),
    sourceHosts: ["learn.microsoft.com"],
    studyGuideUrl:
      "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-500",
    blueprintVerifiedAt: "2026-09-26",
    passingScore: 700,
    exam: {
      questionCount: { value: 50, confirmed: false },
      durationMinutes: {
        value: 100,
        confirmed: false,
        source:
          "https://learn.microsoft.com/en-us/credentials/support/exam-duration-exam-experience",
      },
    },
    officialResources: [
      {
        kind: "study-guide",
        label: t("Guide d'étude", "Study guide"),
        url: "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-500",
      },
      {
        kind: "exam-sandbox",
        label: t("Bac à sable", "Exam sandbox"),
        url: "https://aka.ms/examdemo",
      },
      { kind: "practice-assessment", label: t("Évaluation officielle", "Practice assessment") },
    ],
    domains: [
      {
        id: "D1",
        title: t("Identité", "Identity"),
        weight: { min: 20, max: 25 },
        sections: [
          {
            id: "D1.1",
            title: t("Entra ID", "Entra ID"),
            tags: ["ai"],
            skills: [
              {
                id: "D1.1.1",
                title: t("PIM", "Implement and configure Privileged Identity Management (PIM)"),
              },
              {
                id: "D1.1.2",
                title: t("Accès conditionnel", "Implement conditional access policies"),
              },
            ],
          },
        ],
      },
    ],
  };
}
