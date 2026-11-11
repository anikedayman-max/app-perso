import { beforeEach, describe, expect, it, vi } from 'vitest';

const OWNER = 'owner-uuid';
const { getUser, readCapture } = vi.hoisted(() => ({ getUser: vi.fn(), readCapture: vi.fn() }));

vi.mock('@perso/workers-shared', () => ({
  assertEnv: (env: Record<string, unknown>, keys: string[]) => {
    const missing = keys.filter((k) => !env[k]);
    if (missing.length) throw new Error(`Variables manquantes : ${missing.join(', ')}`);
  },
  isAgentRequest: async () => false,
  createAdminClient: () => ({
    auth: { getUser },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              eq: async () => ({ data: [{ name: 'Courant Attijari' }], error: null }),
            }),
          }),
        }),
      }),
    }),
  }),
}));
vi.mock('../src/scan', async (orig) => ({ ...(await orig<typeof import('../src/scan')>()), readCapture }));

import worker from '../src/index';

const env = {
  SUPABASE_URL: 'https://x.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_x',
  OWNER_USER_ID: OWNER,
  TIMEZONE: 'Europe/Paris',
  ALLOWED_ORIGINS: 'https://hub.example,http://localhost:5173',
  ANTHROPIC_API_KEY: 'sk-ant-x',
} as never;

const image = 'A'.repeat(200);
const call = (init: RequestInit & { origin?: string } = {}, path = '/scan', e: unknown = env) =>
  worker.fetch!(
    new Request(`https://wealth.example${path}`, {
      method: 'POST',
      ...init,
      headers: { 'content-type': 'application/json', ...(init.origin ? { origin: init.origin } : {}), ...(init.headers as Record<string, string>) },
    }) as never,
    e as never,
    {} as never,
  );
const valid = () => JSON.stringify({ image, entity: 'perso', currency: 'MAD' });
const asOwner = () => getUser.mockResolvedValue({ data: { user: { id: OWNER } }, error: null });

beforeEach(() => {
  getUser.mockReset();
  readCapture.mockReset();
});

describe('POST /scan', () => {
  it('refuse sans jeton', async () => {
    expect((await call({ body: valid() })).status).toBe(401);
  });
  it("refuse le jeton d'un autre utilisateur", async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'someone-else' } }, error: null });
    expect((await call({ body: valid(), headers: { authorization: 'Bearer t' } })).status).toBe(401);
    expect(readCapture).not.toHaveBeenCalled();
  });
  it('refuse un corps invalide', async () => {
    asOwner();
    expect((await call({ body: '{}', headers: { authorization: 'Bearer t' } })).status).toBe(400);
    expect((await call({ body: JSON.stringify({ image: 'AAA', entity: 'perso', currency: 'MAD' }), headers: { authorization: 'Bearer t' } })).status).toBe(400);
  });
  it('lit la capture avec les noms des comptes connus', async () => {
    asOwner();
    readCapture.mockResolvedValue({ accounts: [{ name: 'Courant Attijari', kind: 'courant', balance: 100, currency: 'MAD' }], note: null, model: 'm', inputTokens: 1, outputTokens: 1 });
    const res = await call({ body: valid(), headers: { authorization: 'Bearer t' }, origin: 'https://hub.example' });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://hub.example');
    expect(await res.json()).toEqual({ accounts: [{ name: 'Courant Attijari', kind: 'courant', balance: 100, currency: 'MAD' }], note: null });
    expect(readCapture.mock.calls[0]![2]).toEqual(['Courant Attijari']);
  });
  it.each([
    ['Anthropic 401: invalid', 'anthropic_key'],
    ['Anthropic 400: credit balance is too low', 'anthropic_credit'],
    ['boum', 'scan_failed'],
  ])('traduit %s en %s', async (message, code) => {
    asOwner();
    readCapture.mockRejectedValue(new Error(message));
    const res = await call({ body: valid(), headers: { authorization: 'Bearer t' } });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: code });
  });
});

describe('POST /scan sans clé Anthropic', () => {
  it('répond 502 anthropic_key avec les en-têtes CORS, sans appeler Claude', async () => {
    asOwner();
    const res = await call({ body: valid(), headers: { authorization: 'Bearer t' }, origin: 'https://hub.example' }, '/scan', { ...(env as object), ANTHROPIC_API_KEY: '' });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'anthropic_key' });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://hub.example');
    expect(readCapture).not.toHaveBeenCalled();
  });
});

describe('CORS', () => {
  it('répond au préflight pour une origine autorisée', async () => {
    const res = await call({ method: 'OPTIONS', origin: 'https://hub.example' });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://hub.example');
  });
  it("n'ajoute aucun en-tête CORS pour une origine inconnue", async () => {
    const res = await call({ method: 'OPTIONS', origin: 'https://evil.example' });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('routes agent', () => {
  it('/agent/context reste refusé sans jeton agent', async () => {
    const res = await call({ method: 'GET' }, '/agent/context');
    expect(res.status).toBe(401);
  });
});
