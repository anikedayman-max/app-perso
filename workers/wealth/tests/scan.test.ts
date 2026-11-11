import { describe, expect, it, vi } from 'vitest';
import { extractJson, parseScanAmount, readCapture, sanitizeScan } from '../src/scan';

describe('parseScanAmount', () => {
  it.each([
    ['12 345,67', 12345.67],
    ['12,345.67', 12345.67],
    ['1 234', 1234],
    ['1.234,5', 1234.5],
    ['1 234,50', 1234.5],
    ['-250,00', -250],
  ])('lit %s', (input, expected) => {
    expect(parseScanAmount(input)).toBe(expected);
  });
  it('arrondit un nombre à 2 décimales', () => {
    expect(parseScanAmount(42.456)).toBe(42.46);
  });
  it.each(['abc', '', null, undefined, NaN, '12 abc'])('refuse %s', (input) => {
    expect(parseScanAmount(input)).toBeNull();
  });
});

describe('extractJson', () => {
  it('tolère un bloc ```json autour', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it('lève sans accolades', () => {
    expect(() => extractJson('aucun json ici')).toThrow();
  });
});

describe('sanitizeScan', () => {
  it('écarte un compte sans nom et convertit les soldes', () => {
    const r = sanitizeScan({
      accounts: [
        { name: 'Courant', kind: 'courant', balance: '1 000,50', currency: 'MAD' },
        { name: '', kind: 'courant', balance: '5', currency: 'MAD' },
        { name: 'Titres', kind: 'titres', balance: 'illisible', currency: 'mad' },
      ],
      note: null,
    });
    expect(r.accounts).toEqual([
      { name: 'Courant', kind: 'courant', balance: 1000.5, currency: 'MAD' },
      { name: 'Titres', kind: 'titres', balance: null, currency: 'MAD' },
    ]);
  });
  it("remplace un type inconnu par 'autre' et ignore les champs en trop", () => {
    const r = sanitizeScan({ accounts: [{ name: 'X', kind: 'bizarre', balance: 1, currency: null, extra: 1 }], note: 'ok' });
    expect(r.accounts[0]).toEqual({ name: 'X', kind: 'autre', balance: 1, currency: null });
    expect(r.note).toBe('ok');
  });
  it('plafonne à 20 comptes et tronque le nom à 80 caractères', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ name: `C${i}`.padEnd(100, 'x'), kind: 'courant', balance: i, currency: 'MAD' }));
    const r = sanitizeScan({ accounts: many, note: null });
    expect(r.accounts).toHaveLength(20);
    expect(r.accounts[0]!.name).toHaveLength(80);
  });
  it('tolère une entrée absurde', () => {
    expect(sanitizeScan(null)).toEqual({ accounts: [], note: null });
    expect(sanitizeScan({ accounts: 'x' })).toEqual({ accounts: [], note: null });
  });
});

describe('readCapture', () => {
  const env = { ANTHROPIC_API_KEY: 'sk-ant-secret', CLAUDE_MODEL: undefined };
  const reply = (text: string) =>
    new Response(JSON.stringify({ content: [{ type: 'text', text }], usage: { input_tokens: 10, output_tokens: 5 } }), { status: 200 });

  it('renvoie les comptes nettoyés et envoie la clé et l’image', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reply('{"accounts":[{"name":"Courant","kind":"courant","balance":"1 200","currency":"MAD"}],"note":null}'));
    const r = await readCapture(env, 'QUJD', ['Mon compte'], fetchImpl as unknown as typeof fetch);
    expect(r.accounts).toEqual([{ name: 'Courant', kind: 'courant', balance: 1200, currency: 'MAD' }]);
    expect(r.inputTokens).toBe(10);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect((init as RequestInit).headers).toMatchObject({ 'x-api-key': 'sk-ant-secret' });
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body.messages[0].content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } });
    expect(JSON.stringify(body)).toContain('Mon compte');
  });

  it('lève une erreur Anthropic sans divulguer la clé', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('invalid x-api-key', { status: 401 }));
    const err = await readCapture(env, 'QUJD', [], fetchImpl as unknown as typeof fetch).catch((e: Error) => e);
    expect(String(err)).toMatch(/Anthropic 401/);
    expect(String(err)).not.toContain('sk-ant-secret');
  });
});
