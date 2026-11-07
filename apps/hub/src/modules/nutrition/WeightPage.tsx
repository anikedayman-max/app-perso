import { useState, type FormEvent } from 'react';
import type { NutritionWeight } from '@perso/shared';
import { addDays, today, useDeleteWeight, useSaveWeight, useWeights } from './api';
import { fmt, movingAverage, parseDecimal, referenceWeight, roundG } from './calc';
import { EmptyState, ErrorBanner, Skeleton, card, field, ghostBtn, primaryBtn } from './ui';

const shortFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const asDate = (d: string) => new Date(`${d}T12:00:00Z`);

/** Pesée du jour, tendance (moyenne mobile 7 jours) et historique. */
export function WeightPage() {
  const weights = useWeights();
  if (weights.isPending) return <Skeleton className="h-96" />;
  if (weights.error) return <ErrorBanner error={weights.error} />;
  const now = today();
  const todays = weights.data.find((w) => w.day === now);
  return (
    <div className="space-y-4">
      <WeighIn key={todays?.updated_at ?? 'none'} day={now} current={todays?.weight_kg ?? null} />
      {weights.data.length === 0 ? (
        <EmptyState icon="⚖️" title="Aucune pesée pour l’instant">
          Pèse-toi le matin, au réveil : la courbe suit la moyenne sur 7 jours, les variations d’un jour sur l’autre (eau, sel) comptent peu.
        </EmptyState>
      ) : (
        <>
          <Trend weights={weights.data} now={now} />
          <History weights={weights.data} />
        </>
      )}
    </div>
  );
}

function WeighIn({ day, current }: { day: string; current: number | null }) {
  const save = useSaveWeight();
  const [v, setV] = useState(current === null ? '' : fmt(current));
  const n = parseDecimal(v);
  const valid = n !== null && n >= 25 && n <= 350;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid) save.mutate({ day, weight_kg: roundG(n) });
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-3 p-4`}>
      <h2 className="text-sm font-semibold">{current === null ? 'Pesée du jour' : 'Pesée du jour (enregistrée)'}</h2>
      <div className="flex gap-2">
        <span className="relative flex-1">
          <input className={`${field} pr-12 text-lg`} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="78,5" aria-label="Poids en kg" />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-neutral-400">kg</span>
        </span>
        <button type="submit" className={primaryBtn} disabled={!valid || save.isPending || (current !== null && roundG(n!) === current)}>
          {current === null ? 'Enregistrer' : 'Corriger'}
        </button>
      </div>
      {v && !valid && <p className="text-xs text-red-600 dark:text-red-400">Entre 25 et 350 kg</p>}
      <ErrorBanner error={save.error} />
    </form>
  );
}

/** Courbe 90 jours : pesées en points, moyenne mobile 7 jours en ligne. */
function Trend({ weights, now }: { weights: NutritionWeight[]; now: string }) {
  const from = addDays(now, -89);
  const ma = movingAverage(weights);
  const shown = weights.filter((w) => w.day >= from);
  const maShown = ma.filter((x) => x.day >= from);
  const ref = referenceWeight(weights);

  // Variation de la moyenne mobile sur 7 et 30 jours (dernier point disponible avant la date).
  const avgAt = (d: string) => [...ma].reverse().find((x) => x.day <= d)?.avg ?? null;
  const last = ma.at(-1)?.avg ?? null;
  const change = (days: number) => {
    const before = avgAt(addDays(ma.at(-1)!.day, -days));
    return last === null || before === null ? null : roundG(last - before);
  };

  if (shown.length === 0) {
    return <p className={`${card} p-4 text-sm text-neutral-500`}>Aucune pesée ces 90 derniers jours.</p>;
  }

  const W = 340;
  const H = 170;
  const pad = { l: 34, r: 8, t: 10, b: 22 };
  const vals = [...shown.map((w) => w.weight_kg), ...maShown.map((x) => x.avg)];
  const lo = Math.floor(Math.min(...vals) - 0.5);
  const hi = Math.ceil(Math.max(...vals) + 0.5);
  const t0 = Date.parse(`${from}T00:00:00Z`);
  const span = Date.parse(`${now}T00:00:00Z`) - t0;
  const X = (d: string) => pad.l + ((Date.parse(`${d}T00:00:00Z`) - t0) / span) * (W - pad.l - pad.r);
  const Y = (kg: number) => pad.t + ((hi - kg) / (hi - lo)) * (H - pad.t - pad.b);
  const step = Math.max(1, Math.ceil((hi - lo) / 4));
  const ticks = Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const xTicks = [from, addDays(now, -59), addDays(now, -29), now];
  const path = maShown.map((x, i) => `${i ? 'L' : 'M'}${X(x.day).toFixed(1)} ${Y(x.avg).toFixed(1)}`).join('');

  return (
    <section className={`${card} p-4`}>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-neutral-500">Moyenne 7 dernières pesées</p>
          <p className="text-3xl font-bold tabular-nums">
            {fmt(ref)}
            <span className="ml-1 text-base font-normal text-neutral-500">kg</span>
          </p>
        </div>
        <div className="flex gap-4 text-right text-xs">
          {[7, 30].map((d) => {
            const c = change(d);
            return (
              <div key={d}>
                <p className="text-neutral-500">{d} jours</p>
                <p className="text-sm font-semibold tabular-nums">{c === null ? '–' : `${c > 0 ? '+' : c < 0 ? '−' : ''}${fmt(Math.abs(c))} kg`}</p>
              </div>
            );
          })}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label="Évolution du poids sur 90 jours">
        {ticks.map((k) => (
          <g key={k}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(k)} y2={Y(k)} className="stroke-neutral-200 dark:stroke-neutral-800" strokeWidth="1" />
            <text x={pad.l - 6} y={Y(k) + 3.5} textAnchor="end" className="fill-neutral-400 text-[10px] tabular-nums">
              {k}
            </text>
          </g>
        ))}
        {xTicks.map((d) => (
          <text key={d} x={X(d)} y={H - 6} textAnchor={d === from ? 'start' : d === now ? 'end' : 'middle'} className="fill-neutral-400 text-[10px]">
            {shortFmt.format(asDate(d))}
          </text>
        ))}
        {shown.map((w) => (
          <circle key={w.id} cx={X(w.day)} cy={Y(w.weight_kg)} r="2.5" className="fill-neutral-300 dark:fill-neutral-600" />
        ))}
        <path d={path} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="stroke-orange-500" />
      </svg>
      <p className="mt-1 flex gap-4 text-xs text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-orange-500" /> moyenne 7 jours
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-neutral-300 dark:bg-neutral-600" /> pesées
        </span>
      </p>
    </section>
  );
}

function History({ weights }: { weights: NutritionWeight[] }) {
  const del = useDeleteWeight();
  const [all, setAll] = useState(false);
  const rows = [...weights].reverse();
  const shown = all ? rows : rows.slice(0, 10);
  return (
    <section className={`${card} p-4`}>
      <h2 className="mb-1 text-sm font-semibold">Historique</h2>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {shown.map((w) => (
          <li key={w.id} className="flex items-center justify-between py-2 text-sm">
            <span className="text-neutral-500">{longFmt.format(asDate(w.day))}</span>
            <span className="flex items-center gap-3">
              <span className="font-semibold tabular-nums">{fmt(w.weight_kg)} kg</span>
              <button className="text-neutral-300 active:text-red-600 dark:text-neutral-600" onClick={() => del.mutate(w.id)} aria-label={`Supprimer la pesée du ${longFmt.format(asDate(w.day))}`}>
                ×
              </button>
            </span>
          </li>
        ))}
      </ul>
      {rows.length > 10 && (
        <button className={`${ghostBtn} mt-1 w-full`} onClick={() => setAll((a) => !a)}>
          {all ? 'Réduire' : `Tout afficher (${rows.length})`}
        </button>
      )}
    </section>
  );
}
