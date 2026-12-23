import { expect, it } from 'vitest';
import { isMorningReady } from '../src/schedule';

it('attend 7 h à Paris en hiver et en été, indépendamment du fuseau du serveur', () => {
  expect(isMorningReady('Europe/Paris', new Date('2026-11-11T05:59:00Z'))).toBe(false);
  expect(isMorningReady('Europe/Paris', new Date('2026-11-11T06:00:00Z'))).toBe(true);
  expect(isMorningReady('Europe/Paris', new Date('2026-07-11T04:59:00Z'))).toBe(false);
  expect(isMorningReady('Europe/Paris', new Date('2026-07-11T05:00:00Z'))).toBe(true);
});
