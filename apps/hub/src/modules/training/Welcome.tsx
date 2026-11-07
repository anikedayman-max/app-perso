import { currentWeek, useGenerateProgram, useSaveProfile } from './api';
import { DEFAULT_PROFILE, ProfileForm } from './ProfileForm';
import { ErrorBanner, card } from './ui';

/** Premier lancement : profil, puis programme de la semaine en cours. */
export function Welcome() {
  const save = useSaveProfile();
  const generate = useGenerateProgram(currentWeek());
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-white shadow-sm">
        <p className="text-3xl">🏋️</p>
        <h2 className="mt-3 text-xl font-bold">Ton coach dans la poche</h2>
        <p className="mt-2 text-sm text-white/85">
          Un programme adapté à ton objectif et ton matériel, des charges recommandées à chaque série, les chronos d’effort et de repos, et ta progression séance après séance.
        </p>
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
