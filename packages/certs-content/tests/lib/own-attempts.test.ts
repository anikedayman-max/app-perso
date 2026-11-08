import { describe, expect, it } from "vitest";
import { ownAttempts } from "../../src/progress.ts";

describe("ownAttempts", () => {
  it("keeps only attempts on the active cert's questions, since skill ids repeat across certs", () => {
    const attempts = [
      { questionId: "sc500-q-0001", skillId: "D1.1.1" },
      { questionId: "ccarf-q-0001", skillId: "D1.1.1" },
    ];
    expect(ownAttempts([{ id: "ccarf-q-0001" }], attempts)).toEqual([attempts[1]]);
  });
});
