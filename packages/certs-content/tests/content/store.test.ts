import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ContentError, createContentStore } from "../../src/content/store.ts";

function copyOfRealContent(): string {
  const root = mkdtempSync(path.join(tmpdir(), "certsprint-store-"));
  cpSync(path.join(process.cwd(), "content"), root, { recursive: true });
  return root;
}

describe("createContentStore", () => {
  it("returns a certification by id", () => {
    const store = createContentStore(copyOfRealContent(), { cache: false });
    expect(store.cert("sc-500")?.cert.code).toBe("SC-500");
    expect(store.cert("nope")).toBeUndefined();
  });

  it("throws a ContentError that lists every issue when content is invalid", () => {
    const root = copyOfRealContent();
    rmSync(path.join(root, "certs/sc-500/cert.yaml"));
    const store = createContentStore(root, { cache: false });
    expect(() => store.get()).toThrow(ContentError);
    expect(() => store.get()).toThrow(/certs\/sc-500\/cert\.yaml/);
  });

  it("keeps serving the first load when caching", () => {
    const root = copyOfRealContent();
    const store = createContentStore(root, { cache: true });
    const before = store.get().certs.length;
    rmSync(path.join(root, "certs/sc-500"), { recursive: true });
    expect(store.get().certs).toHaveLength(before);
  });

  it("reloads from disk on every call when not caching", () => {
    const root = copyOfRealContent();
    const store = createContentStore(root, { cache: false });
    const before = store.get().certs.length;
    rmSync(path.join(root, "certs/sc-500"), { recursive: true });
    rmSync(path.join(root, "glossary.yaml"));
    expect(store.get().certs).toHaveLength(before - 1);
  });
});
