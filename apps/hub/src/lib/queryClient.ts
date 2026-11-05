import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Par défaut TanStack Query met les requêtes en pause quand le
      // navigateur se dit hors ligne : elles n'atteindraient jamais le
      // service worker, donc jamais le cache. 'offlineFirst' lance la
      // requête quand même, et le SW répond depuis son cache.
      networkMode: 'offlineFirst',
      // Un digest change une fois par jour : inutile de refetch à chaque
      // montage. Le retour au premier plan (focus) déclenche quand même
      // une revalidation.
      staleTime: 5 * 60 * 1000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});
