import { useState } from 'react';
import { addDays, type netWorthSeries } from '@perso/shared';
import { today } from './api';
import { fmtDay, fmtMoney, fmtPct } from './ui';

const ranges = [[30, '1 mois'], [90, '3 mois'], [365, '1 an'], [0, 'Tout']] as const;

export function HistoryChart({ series, label, currency = 'EUR', title = 'Patrimoine net' }: { currency?: string; title?: string; series: ReturnType<typeof netWorthSeries>; label: string }) {
  const money = (n: number) => fmtMoney(n, currency);
  const [range, setRange] = useState(90);
  const [cursor, setCursor] = useState<number | null>(null);
  const last = series.at(-1);
  const start = range ? addDays(today(), -range) : series[0]?.day ?? today();
  const prior = series.filter((p) => p.day <= start).at(-1);
  const points = series.filter((p) => p.day > start);
  if (prior) points.unshift({ day: start, total: prior.total });
  const first = points[0];
  const delta = last && first ? last.total - first.total : 0;
  const min = Math.min(...points.map((p) => p.total));
  const max = Math.max(...points.map((p) => p.total));
  const selected = points[cursor ?? points.length - 1] ?? last;
  const startMs = Date.parse(first?.day ?? today());
  const span = Math.max(1, Date.parse(today()) - startMs);
  const x = (day: string) => 320 * (Date.parse(day) - startMs) / span;
  const y = (v: number) => min === max ? 58 : 106 - (v - min) * 96 / (max - min);
  const path = points.map((p, i) => i ? `H${x(p.day)}V${y(p.total)}` : `M0 ${y(p.total)}`).join(' ') + ' H320';
  return (
    <section className="rounded-3xl bg-[#142443] p-5 text-white shadow-sm sm:p-6">
      <div className="flex flex-wrap justify-between gap-1 text-xs text-blue-100">
        <h2 className="font-semibold">{title}</h2><span className="break-words min-w-0">{label}</span>
      </div>
      <p className="mt-1 text-[clamp(1.5rem,7.5vw,2.4rem)] font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]">
        {last ? money(last.total) : '—'}
      </p>
      {first && points.length > 1 ? (
        <p className="text-sm">
          <span className={delta < 0 ? 'text-orange-200' : 'text-teal-200'}>
            {delta > 0 ? '+' : ''}{money(delta)}
            {first.total > 0 && ` (${fmtPct(delta / first.total, true)})`}
          </span>
          <span className="text-blue-100"> depuis le {fmtDay(first.day)}</span>
        </p>
      ) : <p className="mt-2 text-sm text-blue-100">{last ? 'Pas de nouveau relevé sur cette période.' : 'En attente du premier relevé.'}</p>}
      {points.length > 1 && selected && (
        <div className="mt-4">
          <svg viewBox="0 0 320 116" className="block h-32 w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
            <defs><linearGradient id="wealth-area" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#88dcff" stopOpacity=".35"/><stop offset="1" stopColor="#88dcff" stopOpacity="0"/>
            </linearGradient></defs>
            <path d="M0 10H320 M0 58H320 M0 106H320" stroke="#384a6b" strokeDasharray="3 5"/>
            <path d={`${path} V116 H0 Z`} fill="url(#wealth-area)"/>
            <path d={path} fill="none" stroke="#98e3ff" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
            <path d={`M${x(selected.day)} 0V116`} stroke="white" opacity=".45"/>
            <circle cx={x(selected.day)} cy={y(selected.total)} r="3.5" fill="white"/>
          </svg>
          <input type="range" min="0" max={points.length - 1} value={cursor ?? points.length - 1}
            onChange={(e) => setCursor(Number(e.target.value))} aria-label={`Parcourir les valeurs · ${label}`}
            aria-valuetext={`${fmtDay(selected.day)} · ${money(selected.total)}`} className="h-6 w-full accent-sky-200"/>
          <div className="flex flex-wrap justify-between gap-1 text-xs text-blue-100">
            <span>{fmtDay(selected.day)}</span><span>{money(selected.total)}</span>
          </div>
        </div>
      )}
      <div className="mt-4 flex gap-1" role="group" aria-label="Période">
        {ranges.map(([n, name]) => (
          <button key={n} aria-pressed={range === n} onClick={() => { setRange(n); setCursor(null); }}
            className="min-h-10 flex-1 rounded-xl bg-white/5 text-xs font-medium aria-pressed:bg-white/20">{name}</button>
        ))}
      </div>
      {last && <p className="mt-3 text-xs text-blue-100">Dernier relevé le {fmtDay(last.day)} · Variations avec apports et retraits</p>}
    </section>
  );
}
