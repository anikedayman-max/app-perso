import { describe, expect, it } from "vitest";
import { labelText, pick } from "../src/i18n.ts";

describe("pick", () => {
  it("returns the text in the requested language", () => {
    expect(pick({ fr: "Pare-feu", en: "Firewall" }, "fr")).toBe("Pare-feu");
    expect(pick({ fr: "Pare-feu", en: "Firewall" }, "en")).toBe("Firewall");
  });

  it("returns untranslated names unchanged in every language", () => {
    expect(pick("Azure Firewall", "fr")).toBe("Azure Firewall");
    expect(pick("Azure Firewall", "en")).toBe("Azure Firewall");
  });
});

describe("labelText", () => {
  const label = { fr: "Pare-feu", en: "Firewall" };

  it("follows the content mode", () => {
    expect(labelText(label, "fr")).toBe("Pare-feu");
    expect(labelText(label, "en")).toBe("Firewall");
  });

  it("joins both languages in bilingual mode, once when they are identical", () => {
    expect(labelText(label, "bilingual")).toBe("Pare-feu / Firewall");
    expect(labelText({ fr: "PIM", en: "PIM" }, "bilingual")).toBe("PIM");
    expect(labelText("Azure Firewall", "bilingual")).toBe("Azure Firewall");
  });
});
