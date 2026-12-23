/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  /** URL publique du worker day (https://day.<compte>.workers.dev). Optionnelle. */
  readonly VITE_DAY_WORKER_URL?: string;
  /** URL publique du worker grocery (https://grocery.<compte>.workers.dev). Optionnelle. */
  readonly VITE_GROCERY_WORKER_URL?: string;
  /** URL publique du worker nutrition (https://nutrition.<compte>.workers.dev). Optionnelle. */
  readonly VITE_NUTRITION_WORKER_URL?: string;
  readonly VITE_WEALTH_WORKER_URL?: string;
  readonly VITE_NEWS_WORKER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
