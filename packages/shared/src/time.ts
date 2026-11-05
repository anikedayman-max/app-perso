/**
 * Utilitaires de date dans un fuseau donné, sans dépendance (Intl suffit,
 * disponible dans les Workers et le navigateur). Un "jour" est une chaîne
 * 'YYYY-MM-DD' interprétée dans le fuseau, jamais un Date UTC.
 */

/** Décalage du fuseau par rapport à UTC à cet instant, en ms (Paris : +1h ou +2h). */
export function tzOffsetMs(date: Date, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const p of new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Instant UTC correspondant à 'YYYY-MM-DD' à HH:MM dans le fuseau. */
export function zonedTimeToUtc(day: string, hhmm: string, timeZone: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const [hh, mm] = hhmm.split(':').map(Number) as [number, number];
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - tzOffsetMs(new Date(guess), timeZone);
  // Second passage pour les jours de changement d'heure.
  return new Date(guess - tzOffsetMs(new Date(first), timeZone));
}

/** Le jour courant ('YYYY-MM-DD') dans le fuseau. */
export function zonedToday(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** 'HH:MM' de l'instant dans le fuseau. */
export function zonedHHMM(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** [début, fin[ du jour dans le fuseau, en instants UTC. */
export function zonedDayBounds(day: string, timeZone: string): [Date, Date] {
  return [zonedTimeToUtc(day, '00:00', timeZone), zonedTimeToUtc(addDays(day, 1), '00:00', timeZone)];
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

export function minutesToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
