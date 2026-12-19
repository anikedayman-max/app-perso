import { useDisplay } from './display';
import { useState, type FormEvent } from 'react';
import {
  WEALTH_CATEGORIES,
  WEALTH_CATEGORY_LABELS,
  WEALTH_ENTITIES,
  WEALTH_ENTITY_LABELS,
  addDays,
  latestByAccount,
  monthsBetween,
  projectWealth,
  requiredMonthly,
  type WealthCategory,
  type WealthEntity,
  type WealthGoal,
} from '@perso/shared';
import { today, useAccounts, useDeleteGoal, useGoals, useSaveGoal, useSnapshots } from './api';
import { ErrorBanner, Skeleton, card, field, fmtDay, fmtMoney, round2, fmtPct, ghostBtn, parseAmount, primaryBtn, useScope } from './ui';

/** Objectifs (montant cible à une date) et simulateur de patrimoine futur. */
export function GoalsPage() {
  const unit = useDisplay();
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const goals = useGoals();
  const { scope: { entity } } = useScope();
  if (accounts.isPending || snapshots.isPending || goals.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;
  if (goals.error) return <ErrorBanner error={goals.error} />;

  if (!unit.rate) return <p>Le taux EUR/MAD est nécessaire pour afficher les objectifs globaux en dirhams.</p>;
  const active = accounts.data.filter((a) => !a.archived);
  const latest = latestByAccount(snapshots.data.filter((s) => active.some((a) => a.id === s.account_id)));
  const valueOf = (category: WealthCategory | null, entity: WealthEntity | null) =>
    active
      .filter((a) => (category === null || ((latest.get(a.id)?.value_eur ?? 0) < 0 ? 'cash' : a.category) === category) && (entity === null || a.entity === entity))
      .reduce((s, a) => s + (latest.get(a.id)?.value_eur ?? 0), 0);
  const visible = goals.data.filter((g) => entity === null || g.entity === entity);

  return (
    <div className="space-y-4">
      {unit.mad && <p className="text-xs">Objectifs globaux convertis en MAD au cours du {unit.date && fmtDay(unit.date)}.</p>}
      {visible.map((g) => (
        <GoalCard key={g.id+unit.code} goal={g} current={valueOf(g.scope, g.entity)} />
      ))}
      <GoalForm key={unit.code+goals.data.length} />
      <Simulator key={unit.code+entity} netWorth={valueOf(null, entity) * unit.rate} />
    </div>
  );
}

function GoalCard({ goal, current }: { goal: WealthGoal; current: number }) {
  const unit = useDisplay();
  const money = (n: number) => unit.money(n * unit.rate!);
  const del = useDeleteGoal();
  const [editing, setEditing] = useState(false);
  if (editing) return <GoalForm goal={goal} onDone={() => setEditing(false)} />;
  const months = monthsBetween(today(), goal.target_date);
  const monthly = requiredMonthly(current, goal.target_eur, goal.expected_return, months);
  const progress = Math.min(1, Math.max(0, current / goal.target_eur));
  return (
    <section className={`${card} space-y-3 p-5`}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{goal.name}</h2>
          <p className="text-xs text-neutral-500">
            {goal.scope ? WEALTH_CATEGORY_LABELS[goal.scope] : 'Patrimoine net'}
            {' · '}{goal.entity ? WEALTH_ENTITY_LABELS[goal.entity] : 'Perso + Pro'} · {money(goal.target_eur)} au {fmtDay(goal.target_date)}
          </p>
        </div>
        <span className="text-lg font-bold tabular-nums">{fmtPct(progress)}</span>
      </header>
      <div className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
        <div className="h-full bg-indigo-500" style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="text-sm">
        {monthly === 0 ? (
          <span className="text-emerald-600 dark:text-emerald-400">Objectif atteint ou atteignable sans épargne supplémentaire.</span>
        ) : monthly === null ? (
          <span className="text-red-600 dark:text-red-400">Échéance passée, objectif non atteint.</span>
        ) : (
          <>
            Il reste {money(goal.target_eur - current)} : <strong className="tabular-nums">{money(monthly)}/mois</strong> pendant {months} mois
            {goal.expected_return !== 0 && ` (rendement supposé ${fmtPct(goal.expected_return)}/an)`}.
          </>
        )}
      </p>
      <div className="flex gap-2">
        <button type="button" className={ghostBtn} onClick={() => setEditing(true)}>
          Modifier
        </button>
        <button type="button" className={ghostBtn} onClick={() => del.mutate(goal.id)} disabled={del.isPending}>
          Supprimer
        </button>
      </div>
      <ErrorBanner error={del.error} />
    </section>
  );
}

function GoalForm({ goal, onDone }: { goal?: WealthGoal; onDone?: () => void }) {
  const unit = useDisplay();
  const { scope: selected } = useScope();
  const save = useSaveGoal();
  const [open, setOpen] = useState(!!goal);
  const [name, setName] = useState(goal?.name ?? '');
  const [amount, setAmount] = useState(goal ? String(round2(goal.target_eur * unit.rate!)) : '');
  const [date, setDate] = useState(goal?.target_date ?? addDays(today(), 365 * 5));
  const [scope, setScope] = useState<WealthCategory | ''>(goal?.scope ?? '');
  const [entity, setEntity] = useState<WealthEntity | ''>(goal?.entity ?? '');
  const [rate, setRate] = useState(goal ? String(goal.expected_return * 100).replace('.', ',') : '0');
  const target = parseAmount(amount);
  const r = parseAmount(rate);
  const valid = name.trim() && target !== null && unit.rate && round2(target / unit.rate) > 0 && date > today() && r !== null && r >= -50 && r <= 50;

  if (!open) {
    return (
      <button type="button" className={`${primaryBtn} w-full`} onClick={() => { setEntity(selected.entity ?? ''); setOpen(true); }}>
        + Nouvel objectif
      </button>
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    save.mutate(
      { id: goal?.id, name: name.trim(), target_eur: round2(target! / unit.rate!), target_date: date, scope: scope || null, entity: entity || null, expected_return: r! / 100 },
      { onSuccess: () => (onDone ? onDone() : setOpen(false)) },
    );
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-3 p-5`}>
      <h2 className="text-sm font-semibold">{goal ? 'Modifier l’objectif' : 'Nouvel objectif'}</h2>
      <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Apport appartement" maxLength={80} aria-label="Nom" />
      <div className="grid grid-cols-[1fr_10rem] gap-2">
        <input className={`${field} tabular-nums`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Montant cible ${unit.code}`} aria-label={`Montant cible en ${unit.code}`} />
        <input type="date" className={field} value={date} min={addDays(today(), 1)} onChange={(e) => setDate(e.target.value)} aria-label="Échéance" />
      </div>
      <select className={field} value={entity} onChange={(e) => setEntity(e.target.value as WealthEntity | '')} aria-label="Perso, pro ou tout">
        <option value="">Perso + pro</option>
        {WEALTH_ENTITIES.map((x) => (
          <option key={x} value={x}>
            {WEALTH_ENTITY_LABELS[x]} seulement
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <select className={`${field} flex-1`} value={scope} onChange={(e) => setScope(e.target.value as WealthCategory | '')} aria-label="Périmètre">
          <option value="">Toutes catégories</option>
          {WEALTH_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {WEALTH_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <label className="relative w-32">
          <input className={`${field} pr-14 tabular-nums`} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} aria-label="Rendement annuel supposé en %" />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-neutral-400">%/an</span>
        </label>
      </div>
      <ErrorBanner error={save.error} />
      <div className="flex gap-2">
        <button type="button" className={ghostBtn} onClick={() => (onDone ? onDone() : setOpen(false))}>
          Annuler
        </button>
        <button type="submit" className={`${primaryBtn} flex-1`} disabled={!valid || save.isPending}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}

const SCENARIOS = [
  { label: 'Prudent', delta: -0.02, stroke: 'stroke-neutral-400' },
  { label: 'Central', delta: 0, stroke: 'stroke-indigo-500' },
  { label: 'Optimiste', delta: 0.02, stroke: 'stroke-emerald-500' },
] as const;

/** Projection du patrimoine : rien n'est enregistré, tout est calculé ici. */
function Simulator({ netWorth }: { netWorth: number }) {
  const { code } = useDisplay();
  const [start, setStart] = useState(String(Math.round(netWorth)));
  const [monthly, setMonthly] = useState('500');
  const [rate, setRate] = useState('5');
  const [years, setYears] = useState(20);
  const pv = parseAmount(start) ?? 0;
  const pmt = parseAmount(monthly) ?? 0;
  const r = (parseAmount(rate) ?? 0) / 100;
  const runs = SCENARIOS.map((s) => ({ ...s, points: projectWealth(pv, pmt, r + s.delta, years) }));
  const invested = pv + pmt * 12 * years;

  const W = 320;
  const H = 140;
  const hi = Math.max(1, ...runs.flatMap((s) => s.points.map((p) => p.value)));
  const lo = Math.min(0, ...runs.flatMap((s) => s.points.map((p) => p.value)));
  const x = (y: number) => (y / Math.max(1, years)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;

  return (
    <section className={`${card} space-y-4 p-5`}>
      <h2 className="text-sm font-semibold">Simulateur de patrimoine</h2>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <label className="space-y-1">
          <span className="text-neutral-500">Départ ({code})</span>
          <input className={`${field} tabular-nums`} inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className="text-neutral-500">Épargne / mois</span>
          <input className={`${field} tabular-nums`} inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className="text-neutral-500">Rendement %/an</span>
          <input className={`${field} tabular-nums`} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
      </div>
      <label className="block space-y-1 text-xs">
        <span className="text-neutral-500">Horizon : {years} ans</span>
        <input type="range" min={1} max={40} value={years} onChange={(e) => setYears(Number(e.target.value))} className="w-full accent-indigo-600" />
      </label>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full overflow-visible" preserveAspectRatio="none" role="img" aria-label="Projection du patrimoine selon trois scénarios">
        <line x1={0} x2={W} y1={y(invested)} y2={y(invested)} className="stroke-neutral-300 dark:stroke-neutral-700" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        {runs.map((s) => (
          <polyline
            key={s.label}
            points={s.points.map((p) => `${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}
            className={`fill-none ${s.stroke}`}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <ul className="space-y-1 text-sm">
        {runs.map((s) => (
          <li key={s.label} className="flex justify-between tabular-nums">
            <span className="text-neutral-500">
              {s.label} ({fmtPct(r + s.delta)})
            </span>
            <span className="font-medium">{fmtMoney(s.points.at(-1)!.value,code)}</span>
          </li>
        ))}
        <li className="flex justify-between border-t border-neutral-100 pt-1 text-xs text-neutral-500 tabular-nums dark:border-neutral-800">
          <span>Total versé (pointillés)</span>
          <span>{fmtMoney(invested,code)}</span>
        </li>
      </ul>
      <p className="text-xs text-neutral-400">Hypothèses constantes, avant impôts et inflation. Une projection, pas une prévision.</p>
    </section>
  );
}
