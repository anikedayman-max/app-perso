import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { WEALTH_VIEW_LABELS, latestByAccount, viewParts, wealthView, type WealthCategory, type WealthScanAccount, type WealthView } from '@perso/shared';
import { today, useAccounts, useCreateAccount, useSaveSnapshot, useScanCapture, useSnapshots } from './api';
import { toJpegBase64 } from './image';
import { BASE, ErrorBanner, Skeleton, VIEW_STYLE, card, field, fmtEur, fmtMoney, ghostBtn, parseAmount, parseRate, primaryBtn, round2 } from './ui';

const MA_VIEWS: WealthView[] = ['ma-perso', 'ma-pro'];
const chip = (on: boolean) => `flex-1 rounded-2xl px-3 py-2 text-sm ${on ? 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-indigo-950' : 'bg-neutral-100 dark:bg-neutral-800'}`;

/** Un compte marocain créé depuis une capture : titres -> compte-titres, tout le reste -> compte courant (la catégorie « autre » sortirait le compte des vues). */
const categoryOf = (kind: 'courant' | 'titres'): WealthCategory => (kind === 'titres' ? 'cto' : 'cash');

interface Row {
  key: string;
  name: string;
  kind: 'courant' | 'titres';
  amount: string;
  /** 'new', 'skip' ou l'id d'un compte existant. */
  target: string;
}

/**
 * Soldes marocains lus sur une capture d'écran : le modèle (Workers AI) propose, l'utilisateur
 * rapproche chaque ligne d'un compte, corrige, saisit le taux, puis valide.
 * Rien n'est écrit avant « Enregistrer ».
 */
export function CapturePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requested = wealthView.safeParse(params.get('view'));
  const [view, setView] = useState<WealthView>(requested.success && MA_VIEWS.includes(requested.data) ? requested.data : 'ma-perso');
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const scan = useScanCapture();
  const create = useCreateAccount();
  const save = useSaveSnapshot();
  const [image, setImage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [rate, setRate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());

  const { entity } = viewParts(view);
  const candidates = useMemo(
    () => (accounts.data ?? []).filter((a) => !a.archived && a.source === 'manual' && a.zone === 'ma' && a.entity === entity && a.currency === 'MAD'),
    [accounts.data, entity],
  );
  // Dernier taux utilisé pour un compte en dirhams : 1 EUR = value / value_eur MAD.
  const lastRate = useMemo(() => {
    const mad = new Set((accounts.data ?? []).filter((a) => a.currency === 'MAD').map((a) => a.id));
    const last = [...(snapshots.data ?? [])].filter((s) => mad.has(s.account_id) && s.value !== 0 && s.value_eur !== 0).sort((a, b) => b.as_of.localeCompare(a.as_of))[0];
    return last ? String(Math.round((last.value / last.value_eur) * 10000) / 10000).replace('.', ',') : '';
  }, [accounts.data, snapshots.data]);

  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const rateText = rate ?? lastRate;
  const fx = parseRate(rateText);
  const latest = latestByAccount(snapshots.data);

  async function pick(file: File | undefined) {
    setFileError(null);
    setRows(null);
    if (!file) return;
    try {
      setImage(await toJpegBase64(file));
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(file);
      });
    } catch (err) {
      setImage(null);
      setFileError(err instanceof Error ? err.message : 'Image illisible');
    }
  }

  function read() {
    if (!image) return;
    scan.mutate(
      { image, entity, currency: 'MAD' },
      {
        onSuccess: (r) => {
          setNote(r.note);
          setDone(new Set());
          setRows(
            r.accounts.map((a: WealthScanAccount, i) => {
              const match = candidates.find((c) => c.name.trim().toLowerCase() === a.name.trim().toLowerCase());
              return {
                key: `${i}-${a.name}`,
                name: a.name,
                kind: a.kind === 'titres' ? 'titres' : 'courant',
                amount: a.balance === null ? '' : String(a.balance).replace('.', ','),
                target: match ? match.id : 'new',
              };
            }),
          );
        },
      },
    );
  }

  const patch = (key: string, p: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ...p } : r)) ?? null);
  const kept = (rows ?? []).filter((r) => r.target !== 'skip');
  const amountOf = (r: Row) => (r.amount.trim() === '' ? null : parseAmount(r.amount));
  const incomplete = kept.some((r) => amountOf(r) === null || (r.target === 'new' && r.name.trim() === ''));
  const canSave = kept.length > 0 && !incomplete && fx !== null && !saving;
  const totalEur = fx ? kept.reduce((s, r) => s + (amountOf(r) !== null ? round2(amountOf(r)! / fx) : 0), 0) : null;

  async function submit() {
    if (!canSave || !fx) return;
    setSaving(true);
    setSaveError(null);
    const finished = new Set(done);
    try {
      for (const r of kept) {
        if (finished.has(r.key)) continue; // déjà enregistrée lors d'un essai précédent
        const value = amountOf(r)!;
        const value_eur = round2(value / fx);
        if (r.target === 'new') {
          await create.mutateAsync({ name: r.name.trim(), institution: null, category: categoryOf(r.kind), entity, zone: 'ma', currency: 'MAD', first: { as_of: today(), value, value_eur } });
        } else {
          await save.mutateAsync({ account_id: r.target, as_of: today(), value, value_eur });
        }
        finished.add(r.key);
      }
      navigate(`${BASE}/vue/${view}`, { replace: true });
    } catch (err) {
      setDone(finished);
      setSaveError(err instanceof Error ? err : new Error('Enregistrement impossible'));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link to={`${BASE}/vue/${view}`} className={ghostBtn}>
        ‹ {WEALTH_VIEW_LABELS[view]}
      </Link>
      <section className={`${card} space-y-4 p-5`}>
        <h1 className="text-lg font-semibold">Importer une capture</h1>
        <div className="flex gap-2" role="radiogroup" aria-label="Vue de destination">
          {MA_VIEWS.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} className={chip(view === v)} onClick={() => { setView(v); setRows(null); }}>
              {VIEW_STYLE[v].flag} {VIEW_STYLE[v].short}
            </button>
          ))}
        </div>
        <label className="block space-y-1 text-sm">
          <span className="text-neutral-500">Capture d’écran des soldes (MAD)</span>
          <input type="file" accept="image/*" className={field} onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
        {preview && <img src={preview} alt="Capture sélectionnée" className="max-h-64 w-full rounded-2xl object-contain" />}
        {fileError && <p className="text-sm text-red-600 dark:text-red-400">{fileError}</p>}
        <ErrorBanner error={scan.error} />
        <button type="button" className={`${primaryBtn} w-full`} disabled={!image || scan.isPending} onClick={read}>
          {scan.isPending ? 'Lecture en cours…' : 'Lire la capture'}
        </button>
        <p className="text-xs text-neutral-400">L’image est lue par un modèle gratuit (Cloudflare Workers AI) puis oubliée : rien n’est enregistré avant ta validation.</p>
      </section>

      {rows && rows.length === 0 && (
        <section className={`${card} space-y-2 p-5 text-sm`}>
          <p className="font-medium">Aucun solde détecté.</p>
          {note && <p className="text-neutral-500">{note}</p>}
          <p className="text-neutral-500">Essaie une autre capture, ou ajoute le compte à la main.</p>
          <Link to={`${BASE}/comptes/nouveau?view=${view}`} className={ghostBtn}>
            + Nouveau compte
          </Link>
        </section>
      )}

      {rows && rows.length > 0 && (
        <section className={`${card} space-y-4 p-5`}>
          <h2 className="text-sm font-semibold">Vérifie les soldes</h2>
          {note && <p className="text-xs text-neutral-500">{note}</p>}
          <ul className="space-y-3">
            {rows.map((r) => {
              const v = amountOf(r);
              const skipped = r.target === 'skip';
              return (
                <li key={r.key} className={`space-y-2 rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-800/50 ${skipped ? 'opacity-50' : ''}`}>
                  <select className={field} value={r.target} onChange={(e) => patch(r.key, { target: e.target.value })} aria-label={`Compte pour « ${r.name} »`}>
                    <option value="new">➕ Nouveau compte</option>
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (actuel {latest.get(c.id) ? fmtEur(latest.get(c.id)!.value_eur) : '—'})
                      </option>
                    ))}
                    <option value="skip">Ignorer</option>
                  </select>
                  {r.target === 'new' && (
                    <div className="grid grid-cols-[1fr_8rem] gap-2">
                      <input className={field} value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} maxLength={80} aria-label="Nom du nouveau compte" />
                      <select className={field} value={r.kind} onChange={(e) => patch(r.key, { kind: e.target.value as 'courant' | 'titres' })} aria-label="Type de compte">
                        <option value="courant">Courant</option>
                        <option value="titres">Titres</option>
                      </select>
                    </div>
                  )}
                  {!skipped && (
                    <>
                      <input className={`${field} tabular-nums`} inputMode="decimal" value={r.amount} onChange={(e) => patch(r.key, { amount: e.target.value })} placeholder="Solde MAD" aria-label={`Solde en MAD de « ${r.name} »`} />
                      {v === null && <p className="text-xs text-amber-600 dark:text-amber-400">Montant illisible ou invalide : complète-le ou ignore la ligne.</p>}
                      {v !== null && fx && (
                        <p className="text-xs text-neutral-500">
                          {fmtMoney(v, 'MAD')} soit {fmtEur(round2(v / fx), true)}
                        </p>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <label className="flex items-center gap-2 text-sm">
            <span className="shrink-0 text-neutral-500">1 EUR =</span>
            <input className={`${field} tabular-nums`} inputMode="decimal" value={rateText} onChange={(e) => setRate(e.target.value)} placeholder="taux" aria-label="Taux : nombre de MAD pour 1 euro" />
            <span className="shrink-0 text-neutral-500">MAD</span>
          </label>
          {fx === null && <p className="text-xs text-amber-600 dark:text-amber-400">Saisis le taux EUR/MAD pour convertir.</p>}
          {totalEur !== null && kept.length > 0 && <p className="text-sm font-medium tabular-nums">Total retenu : {fmtEur(totalEur, true)}</p>}
          <ErrorBanner error={saveError} />
          <button type="button" className={`${primaryBtn} w-full`} disabled={!canSave} onClick={() => void submit()}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </section>
      )}
    </div>
  );
}
