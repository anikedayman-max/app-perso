/**
 * Authentification des agents planifiés (CLAUDE.md §2) : jeton Bearer `agt_…`
 * dont le worker ne connaît que le SHA-256 (valeur publique, wrangler.jsonc).
 * Rotation : nouveau jeton, nouveau hash, redéploiement.
 */

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Comparaison à temps constant. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isAgentRequest(request: Request, tokenSha256: string | undefined): Promise<boolean> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!tokenSha256 || !token.startsWith('agt_')) return false;
  return safeEqual(await sha256Hex(token), tokenSha256.toLowerCase());
}
