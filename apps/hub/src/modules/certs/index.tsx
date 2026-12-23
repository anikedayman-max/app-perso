import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { pick, type ContentMode } from '@perso/certs-content';
import { saveSettings } from './api';
import { CERTS } from './content';
import { DrillPage } from './DrillPage';
import { ExamPage, ExamReportPage, ExamRunPage } from './ExamPages';
import { FlashcardsPage } from './FlashcardsPage';
import { LearnPage } from './LearnPage';
import { LessonPage } from './LessonPage';
import { failedOps, usePendingOps, useOutboxSync } from './outbox';
import { DashboardPage, GlossaryPage, PlanPage } from './ProgressPages';
import { useStudy, type Study } from './study';
import { BASE, card, link, Loading, muted, Notice, PageTitle, primaryBtn, Segmented } from './ui';
import { TodayPage } from './TodayPage';

// Chemins absolus : sous "certifs/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: `${BASE}/lecons`, label: 'Leçons', icon: '📖' },
  { to: `${BASE}/cartes`, label: 'Cartes', icon: '🃏' },
  { to: `${BASE}/entrainement`, label: 'Quiz', icon: '🎯' },
];

export default function CertsModule() {
  useOutboxSync();
  const study = useStudy();
  const pending = usePendingOps();
  const { pathname } = useLocation();
  const inExam = pathname.startsWith(`${BASE}/examen/en-cours`);

  if (CERTS.length === 0) return <Notice tone="error">Contenu absent du build : lancer `pnpm content` dans apps/hub.</Notice>;
  if (!study.index) return study.error ? <Notice tone="error">Lecture impossible : {String(study.error)}</Notice> : <Loading />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!inExam && (
        <header className="flex flex-wrap items-center justify-between gap-2">
          <Link to={`${BASE}/plus`} className="flex min-h-11 flex-col justify-center">
            <span className="font-bold">{study.index.cert.code} <span aria-hidden>⌄</span></span>
            <span className={`text-xs ${link}`}>Parcours et réglages</span>
          </Link>
          <NavLink to={`${BASE}/examen`} className={primaryBtn}>Examen blanc</NavLink>
        </header>
      )}
      {!inExam && (
        <nav aria-label="Étudier" className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
          <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                className={({ isActive }) =>
                  `flex flex-1 items-center justify-center gap-1 rounded-xl py-2 transition ${isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`
                }
              >
                <span className="hidden sm:inline">{t.icon}</span>
                {t.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
      {pending.length > 0 && (
        <p className={`text-center text-xs ${muted}`} role="status">
          ⇅ {pending.length} modification(s) en attente d'envoi, envoyée(s) au retour du réseau
        </p>
      )}
      <Routes>
        <Route index element={<Navigate to={`${BASE}/lecons`} replace />} />
        <Route path="jour" element={<TodayPage study={study} />} />
        <Route path="lecons" element={<LearnPage study={study} />} />
        <Route path="lecons/:lessonId" element={<LessonPage study={study} />} />
        <Route path="cartes" element={<FlashcardsPage study={study} />} />
        <Route path="entrainement" element={<DrillPage study={study} />} />
        <Route path="examen" element={<ExamPage study={study} />} />
        <Route path="examen/en-cours" element={<ExamRunPage study={study} />} />
        <Route path="examen/:examId" element={<ExamReportPage study={study} />} />
        <Route path="progres" element={<DashboardPage study={study} />} />
        <Route path="plan" element={<PlanPage study={study} />} />
        <Route path="glossaire" element={<GlossaryPage study={study} />} />
        <Route path="plus" element={<MorePage study={study} />} />
        <Route path="*" element={<Navigate to={`${BASE}/lecons`} replace />} />
      </Routes>
    </div>
  );
}

function MorePage({ study }: { study: Study }) {
  const { settings } = study;
  const failed = failedOps();
  const links = [
    { to: `${BASE}/jour`, icon: '☀️', label: 'Aujourd’hui', hint: 'Leçon conseillée et révisions du jour' },
    { to: `${BASE}/progres`, icon: '📈', label: 'Progrès', hint: 'Maîtrise par domaine et compétence' },
    { to: `${BASE}/plan`, icon: '🗓️', label: 'Plan', hint: "Charge restante jusqu'à l'examen" },
    { to: `${BASE}/glossaire`, icon: '🔤', label: 'Glossaire', hint: 'Sigles et termes' },
  ];
  return (
    <div className="space-y-5">
      <PageTitle title="Parcours et réglages" />
      <ul className={`${card} divide-y divide-neutral-100 dark:divide-neutral-800`}>
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="flex items-center gap-3 px-4 py-3">
              <span className="text-xl">{l.icon}</span>
              <span className="flex-1">
                <span className="block font-medium">{l.label}</span>
                <span className={`block text-xs ${muted}`}>{l.hint}</span>
              </span>
              <span className={muted}>›</span>
            </Link>
          </li>
        ))}
      </ul>

      {CERTS.length > 1 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Certification préparée</h3>
          <div className="space-y-2">
            {CERTS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === settings.activeCertId}
                onClick={() => saveSettings(settings, { activeCertId: c.id })}
                className={`${card} flex w-full items-center justify-between p-4 text-left ${c.id === settings.activeCertId ? 'ring-2 ring-violet-500' : ''}`}
              >
                <span>
                  <span className="block font-semibold">{c.code}</span>
                  <span className={`block text-sm ${muted}`}>{pick(c.title, 'fr')}</span>
                </span>
                {c.id === settings.activeCertId && <span className="text-violet-600">✓</span>}
              </button>
            ))}
          </div>
          <p className={`text-xs ${muted}`}>Progression séparée par certification.</p>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="font-semibold">Langue du contenu</h3>
        <Segmented<ContentMode>
          label="Langue du contenu"
          value={settings.contentMode}
          onChange={(m) => saveSettings(settings, { contentMode: m })}
          options={[
            { value: 'fr', label: 'Français' },
            { value: 'en', label: 'English' },
            { value: 'bilingual', label: 'FR + EN' },
          ]}
        />
        <p className={`text-xs ${muted}`}>Les questions restent en anglais, comme à l'examen.</p>
      </section>

      {failed.length > 0 && (
        <Notice tone="error">
          {failed.length} écriture(s) refusée(s) par la base et écartée(s). Détail dans la console (clé localStorage certs:outbox:failed).
        </Notice>
      )}
    </div>
  );
}
