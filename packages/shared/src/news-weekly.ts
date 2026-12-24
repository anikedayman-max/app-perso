import { z } from 'zod';
import { addDays, zonedToday } from './time';

export const weeklySource = z.object({
  title: z.string().min(1).max(300),
  url: z.url().refine((value) => /^https?:\/\//i.test(value)),
  source: z.string().min(1).max(100),
  published_at: z.iso.datetime({ offset: true }),
});

export const weeklyStory = z.object({
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().min(1).max(800),
  impact: z.string().trim().max(400),
  category: z.enum(['Modèles', 'Agents et développement', 'Image, audio et vidéo', 'Recherche', 'Sécurité et réglementation', 'Autres']),
  availability: z.enum(['Disponible', 'Préversion', 'Recherche', 'Non précisée']),
  sources: z.array(weeklySource).min(1).max(6),
});
export const weeklyDigest = z.object({
  id: z.uuid(),
  week_start: z.iso.date(),
  week_end: z.iso.date(),
  summary: z.string(),
  stories: z.array(weeklyStory).max(8),
  model: z.string(),
  article_count: z.number().int().nonnegative(),
  source_count: z.number().int().nonnegative(),
  completed_at: z.iso.datetime({ offset: true }),
});
export type WeeklyStory = z.infer<typeof weeklyStory>;
export type WeeklyDigest = z.infer<typeof weeklyDigest>;

/** Calendar weeks in Paris, including DST and year boundaries. End is inclusive. */
export function lastCompleteNewsWeek(now = new Date(), timeZone = 'Europe/Paris') {
  const day = zonedToday(timeZone, now);
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  const monday = addDays(day, -((weekday + 6) % 7));
  return { start: addDays(monday, -7), end: addDays(monday, -1), until: monday };
}
