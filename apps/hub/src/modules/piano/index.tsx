import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { DEFAULT_PROFILE, currentWeek, useGeneratePlan, useProfile, useSaveProfile } from './api';
import { AtelierDetail, AtelierList } from './AtelierPage';
import { CoachPage } from './CoachPage';
import { EchoList, EchoPlayer } from './EchoPage';
import { JamList, JamPlayer } from './JamPage';
import { ProfileForm, ProfilePage } from './ProfilePage';
import { BASE, ErrorBanner, card } from './ui';

// Chemins absolus : sous "piano/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Coach', icon: '🎯', end: true },
  { to: `${BASE}/echo`, label: 'Écho', icon: '👂' },
  { to: `${BASE}/jam`, label: 'Jam', icon: '🥁' },
  { to: `${BASE}/atelier`, label: 'Atelier', icon: '🛠️' },
];

function Welcome() {
  const save = useSaveProfile();
  const generate = useGeneratePlan(currentWeek());
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-6 text-white shadow-sm">
        <p className="text-3xl">🎹</p>
        <h2 className="mt-3 text-xl font-bold">Ton coach de piano, à l’oreille</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/90">
          Pas de partition, pas de théorie obligatoire. Des phrases orientales et flamencas à écouter puis rejouer, des fonds rythmiques pour improviser sans fausse note, et des idées pour tes morceaux.
        </p>
        <ul className="mt-3 space-y-1 text-sm text-white/90">
          <li>👂 Écho : la phrase est jouée, tu la rejoues, l’app t’écoute.</li>
          <li>🥁 Jam : darbouka, palmas, bourdon, et seules les bonnes touches allumées.</li>
          <li>🛠️ Atelier : ornements, quarts de ton, Lamma Bada, Mariage d’amour.</li>
          <li>🎯 Coach : un mode par semaine, une séance par jour.</li>
        </ul>
      </div>
      <section className={`${card} p-5`}>
        <ErrorBanner error={save.error ?? generate.error} />
        <ProfileForm
          initial={DEFAULT_PROFILE}
          submitLabel="✨ Créer mon programme"
          busy={save.isPending || generate.isPending}
          onSubmit={async (p) => {
            await save.mutateAsync(p);
            generate.mutate(p);
          }}
        />
      </section>
    </div>
  );
}

export default function PianoModule() {
  const profile = useProfile();
  const { pathname } = useLocation();
  const needsOnboarding = !profile.isPending && !profile.data;
  // Écrans d'exercice : pas d'onglets, toute la place pour le clavier.
  const inDetail = /^\/piano\/(echo|jam|atelier)\/.+/.test(pathname) || pathname.startsWith(`${BASE}/profil`);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!needsOnboarding && !inDetail && (
        <nav className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
          <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) => `flex flex-1 items-center justify-center gap-1 rounded-xl py-2 transition ${isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`}
              >
                <span>{t.icon}</span>
                {t.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      <ErrorBanner error={profile.error} />

      {profile.isPending ? (
        <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />
      ) : needsOnboarding ? (
        <Welcome />
      ) : (
        <Routes>
          <Route index element={<CoachPage />} />
          <Route path="echo" element={<EchoList />} />
          <Route path="echo/:id" element={<EchoPlayer />} />
          <Route path="jam" element={<JamList />} />
          <Route path="jam/:id" element={<JamPlayer />} />
          <Route path="atelier" element={<AtelierList />} />
          <Route path="atelier/:id" element={<AtelierDetail />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to={BASE} replace />} />
        </Routes>
      )}
    </div>
  );
}
