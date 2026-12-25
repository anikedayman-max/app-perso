import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const supabaseUrl = env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('VITE_SUPABASE_URL manquante (voir apps/hub/.env.example)');
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // Nouveau service worker activé dès qu'il est téléchargé : pas de
        // bannière "mise à jour dispo", acceptable pour une app en lecture.
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        // coach/*.mp3 : voix du coach (~1,2 Mo), précachée pour marcher hors
        // ligne dès la première séance (salle en sous-sol).
        includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'coach/*.mp3'],
        manifest: {
          name: 'Hub',
          short_name: 'Hub',
          lang: 'fr',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#0a0a0a',
          theme_color: '#0a0a0a',
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Coquille de l'app servie hors ligne.
          navigateFallback: '/index.html',
          // Pages statiques hors SPA : confidentialité (exigée par l'écran de
          // consentement Google) et lecteur OBD de la voiture.
          navigateFallbackDenylist: [/^\/confidentialite/, /^\/voiture(\/|$)/],
          cleanupOutdatedCaches: true,
          // Module Certifs : leçons, cartes et questions sont des chunks JS
          // précachés (hors ligne dès la 1re visite). Au-delà de cette taille,
          // Workbox écarte un fichier SANS erreur : marge pour la croissance
          // des banques de questions.
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          // Mermaid (schéma détaillé des leçons, chargé à la demande) n'utilise
          // que le rendu flowchart : ses autres diagrammes et moteurs de
          // layout (~3 Mo) ne sont pas précachés. Le lecteur voiture non plus :
          // il s'ouvre dans Bluefy, pas dans la PWA.
          globIgnores: ['voiture/**', '**/elk-*.js', '**/cytoscape*.js', '**/cose-bilkent-*.js', '**/katex-*.js', '**/!(flow)Diagram-*.js'],
          // Données : dernière réponse PostgREST gardée en cache. En ligne,
          // le réseau gagne ; hors ligne (ou réseau > 4 s), on sert le cache.
          // Purgé à la déconnexion (src/lib/auth.ts).
          runtimeCaching: [
            {
              urlPattern: new RegExp(`^${escapeRegExp(supabaseUrl)}/rest/v1/`),
              method: 'GET',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'supabase-rest',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 200, maxAgeSeconds: 14 * 24 * 3600 },
                cacheableResponse: { statuses: [200] },
              },
            },
          ],
        },
      }),
    ],
  };
});
