import { useSourceStatus } from './api';
import { card, ErrorBanner } from './ui';

const date = (value: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
const labels = { ok: 'Flux accessible', unsupported: 'Page sans flux RSS/Atom', error: 'Collecte en échec' };

export function SourceHealth() {
  const status = useSourceStatus();
  return <details className={`${card} p-5 text-sm`}>
    <summary className="cursor-pointer font-semibold">État des sources collectées</summary>
    <p className="mt-3 text-xs leading-relaxed text-neutral-500">Dernier contrôle quotidien des dix premières sources configurées. Un flux accessible ne garantit pas une couverture complète des annonces.</p>
    <ErrorBanner error={status.error} />
    {status.isPending ? <p role="status" className="mt-3 text-neutral-500">Chargement…</p> : status.data?.length ? <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
      {status.data.map((source, index) => <li key={`${source.source}:${index}`} className="space-y-1 py-3">
        <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{source.source}</span><span className={source.status === 'ok' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>{labels[source.status]}</span></div>
        <p className="text-xs text-neutral-500">Contrôle : {date(source.checked_at)} · {source.item_count} entrées dans le flux</p>
        <p className="text-xs text-neutral-500">{source.last_success_at ? `Dernier succès : ${date(source.last_success_at)}` : 'Aucune collecte réussie enregistrée.'}</p>
      </li>)}
    </ul> : !status.error && <p className="mt-3 text-neutral-500">Le premier contrôle apparaîtra après la prochaine collecte quotidienne.</p>}
  </details>;
}
