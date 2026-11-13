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
  const reply = (content: string | null) => ({
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 669, completion_tokens: 446, total_tokens: 1115 },
  });
  const fakeAi = (out: unknown) => ({ run: vi.fn().mockResolvedValue(out) });

  it('appelle Workers AI avec le modèle configuré, l’image en data URL et les comptes connus', async () => {
    const AI = fakeAi(reply('```json\n{"accounts":[{"name":"Courant","kind":"courant","balance":"1 200","currency":"MAD"}],"note":null}\n```'));
    const r = await readCapture({ AI, CAPTURE_MODEL: '@cf/test/model' }, 'QUJD', ['Mon compte']);
    expect(r.accounts).toEqual([{ name: 'Courant', kind: 'courant', balance: 1200, currency: 'MAD' }]);
    expect(r.model).toBe('@cf/test/model');
    expect(r.inputTokens).toBe(669);
    const [model, input] = AI.run.mock.calls[0]!;
    expect(model).toBe('@cf/test/model');
    const user = (input as { messages: { role: string; content: unknown }[] }).messages.find((m) => m.role === 'user')!;
    expect(user.content).toContainEqual({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,QUJD' } });
    expect(JSON.stringify(user.content)).toContain('Mon compte');
  });

  it('utilise Gemma 4 par défaut', async () => {
    const AI = fakeAi(reply('{"accounts":[],"note":"rien"}'));
    const r = await readCapture({ AI }, 'QUJD', []);
    expect(AI.run.mock.calls[0]![0]).toBe('@cf/google/gemma-4-26b-a4b-it');
    expect(r).toMatchObject({ accounts: [], note: 'rien' });
  });

  it('lit aussi une réponse au format { response }', async () => {
    const AI = fakeAi({ response: '{"accounts":[{"name":"X","kind":"titres","balance":5,"currency":null}],"note":null}' });
    const r = await readCapture({ AI }, 'QUJD', []);
    expect(r.accounts).toEqual([{ name: 'X', kind: 'titres', balance: 5, currency: null }]);
  });

  it('lève une erreur si le modèle ne renvoie aucun texte', async () => {
    await expect(readCapture({ AI: fakeAi(reply(null)) }, 'QUJD', [])).rejects.toThrow();
  });
});
