export function isMorningReady(timeZone: string, now = new Date()): boolean {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(now)) >= 7;
}
