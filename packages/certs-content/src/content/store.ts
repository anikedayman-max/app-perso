import { loadContent, type CertContent, type ContentBundle, type ContentIssue } from "./load.ts";

export function formatIssue(issue: ContentIssue): string {
  return `${issue.file}${issue.path ? ` › ${issue.path}` : ""}: ${issue.message}`;
}

export class ContentError extends Error {
  readonly issues: ContentIssue[];
  constructor(issues: ContentIssue[]) {
    super(`Invalid content (${issues.length} issue(s)):\n${issues.map(formatIssue).join("\n")}`);
    this.issues = issues;
    this.name = "ContentError";
  }
}

export function createContentStore(root: string, { cache }: { cache: boolean }) {
  let cached: ContentBundle | undefined;

  function get(): ContentBundle {
    if (cached) return cached;
    const { content, issues } = loadContent(root);
    if (issues.length > 0) throw new ContentError(issues);
    if (cache) cached = content;
    return content;
  }

  return {
    get,
    cert(certId: string): CertContent | undefined {
      return get().certs.find((c) => c.cert.id === certId);
    },
  };
}
