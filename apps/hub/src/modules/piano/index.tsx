import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { PATH } from '@perso/shared';
import { DEFAULT_PROFILE, useProfile, useSaveProfile } from './api';
import { AtelierDetail, AtelierList } from './AtelierPage';
import { EchoList, EchoPlayer } from './EchoPage';
import { JamList, JamPlayer } from './JamPage';
import { MorceauDetail, MorceauxList } from './MorceauxPage';
import { ParcoursPage } from './ParcoursPage';
import { ProfileForm, ProfilePage } from './ProfilePage';
import { BASE, ErrorBanner, card } from './ui';

// Chemins absolus : sous "piano/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Parcours', icon: '🎯', end: true },
  { to: `${BASE}/echo`, label: 'Écho', icon: '👂' },
  { to: `${BASE}/jam`, label: 'Jam', icon: '🥁' },
  { to: `${BASE}/atelier`, label: 'Atelier', icon: '🛠️' },
  { to: `${BASE}/morceaux`, label: 'Morceaux', icon: '🎼' },
];

function Welcome() {
  const save = useSaveProfile();
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-6 text-white shadow-sm">
        <p className="text-3xl">🎹</p>
        <h2 className="mt-3 text-xl font-bold">Ton coach de piano, à l’oreille</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/90">
          Pas de partition, pas de théorie obligatoire. {PATH.length} niveaux à gravir à ton rythme : tu montes quand tu as réussi, peu importe le jour où tu t’assois au piano.
        </p>
        <ul className="mt-3 space-y-1 text-sm text-white/90">
          <li>🎯 Parcours : ta séance du moment et les objectifs du niveau.</li>
          <li>👂 Écho : la phrase est jouée, tu la rejoues, l’app t’écoute.</li>
          <li>🥁 Jam : darbouka, palmas, bourdon, et seules les bonnes touches allumées.</li>
          <li>🛠️ Atelier : ornements, quarts de ton, rasgueado, arpèges.</li>
          <li>🎼 Morceaux : Einaudi, Tiersen, Paco de Lucía, Oum Kalthoum, Fairuz…</li>
        </ul>
      </div>
      <section className={`${card} p-5`}>
        <ErrorBanner error={save.error} />
        <ProfileForm initial={DEFAULT_PROFILE} submitLabel="✨ Commencer le parcours" busy={save.isPending} onSubmit={(p) => save.mutate(p)} />
      </section>
    </div>
  );
}

export default function PianoModule() {
  const profile = useProfile();
  const { pathname } = useLocation();
  const needsOnboarding = !profile.isPending && !profile.data;
  // Écrans d'exercice : pas d'onglets, toute la place pour le clavier.
  const inDetail = /^\/piano\/(echo|jam|atelier|morceaux)\/.+/.test(pathname) || pathname.startsWith(`${BASE}/profil`);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!needsOnboarding && !inDetail && (
        <nav className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
          <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-xs dark:bg-neutral-800/60">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) => `flex min-w-0 flex-1 flex-col items-center rounded-xl py-1.5 transition ${isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`}
              >
                <span className="text-base leading-none">{t.icon}</span>
                <span className="mt-0.5 w-full truncate text-center">{t.label}</span>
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
          <Route index element={<ParcoursPage />} />
          <Route path="echo" element={<EchoList />} />
          <Route path="echo/:id" element={<EchoPlayer />} />
          <Route path="jam" element={<JamList />} />
          <Route path="jam/:id" element={<JamPlayer />} />
          <Route path="atelier" element={<AtelierList />} />
          <Route path="atelier/:id" element={<AtelierDetail />} />
          <Route path="morceaux" element={<MorceauxList />} />
          <Route path="morceaux/:id" element={<MorceauDetail />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to={BASE} replace />} />
        </Routes>
      )}
    </div>
  );
}
