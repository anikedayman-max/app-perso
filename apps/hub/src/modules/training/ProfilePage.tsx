import { useState } from 'react';
import { currentWeek, pickProfile, useGenerateProgram, useProfile, useSaveProfile } from './api';
import { ProfileForm } from './ProfileForm';
import { ErrorBanner, card } from './ui';

export function ProfilePage() {
  const profile = useProfile();
  const save = useSaveProfile();
  const generate = useGenerateProgram(currentWeek());
  const [saved, setSaved] = useState(false);
  if (!profile.data) return null;
  return (
    <div className="space-y-4">
      <section className={`${card} p-5`}>
        <ErrorBanner error={save.error ?? generate.error} />
        <ProfileForm
          key={profile.data.updated_at}
          initial={pickProfile(profile.data)}
          withNotes
          submitLabel="Enregistrer et refaire la semaine"
          busy={save.isPending || generate.isPending}
          onSubmit={async (p) => {
            setSaved(false);
            await save.mutateAsync(p);
            await generate.mutateAsync(p);
            setSaved(true);
          }}
        />
        {saved && <p className="mt-3 text-center text-sm text-emerald-600">✓ Profil enregistré, programme de la semaine mis à jour.</p>}
      </section>
      <p className="px-2 text-center text-xs leading-relaxed text-neutral-400">
        Le programme se recalcule avec tes séances passées. Si l’agent hebdomadaire est branché, il remplace celui de la semaine suivante chaque dimanche soir.
      </p>
    </div>
  );
}
