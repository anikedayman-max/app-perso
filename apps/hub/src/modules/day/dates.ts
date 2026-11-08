// Le front travaille dans le fuseau de l'appareil (Europe/Paris en pratique).
// Un "jour" = 'YYYY-MM-DD' local.

export function toDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function today(): string {
  return toDay(new Date());
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return toDay(new Date(y, m - 1, d + n));
}

/** Instant local du jour à HH:MM. */
export function at(day: string, hhmm: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const [hh, mm] = hhmm.split(':').map(Number) as [number, number];
  return new Date(y, m - 1, d, hh, mm);
}

export function dayBounds(day: string): [Date, Date] {
  return [at(day, '00:00'), at(addDays(day, 1), '00:00')];
}

export function hhmm(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Minutes depuis minuit (heure locale). */
export function minutesOfDay(d: Date | string): number {
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.getHours() * 60 + date.getMinutes();
}

const LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export function dayLabel(day: string): string {
  const t = today();
  if (day === t) return "Aujourd'hui";
  if (day === addDays(t, 1)) return 'Demain';
  if (day === addDays(t, -1)) return 'Hier';
  const s = LABEL.format(at(day, '12:00'));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Lundi de la semaine qui contient `day`. */
export function mondayOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // lundi = 0
  return addDays(day, -dow);
}

const SHORT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' });

export function shortDayLabel(day: string): string {
  return SHORT.format(at(day, '12:00'));
}
