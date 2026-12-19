// Le chargeur Tesseract attend un nom de fichier fixe. Servir le modèle depuis le hub.
import { copyFileSync, mkdirSync } from 'node:fs';
const hub = new URL('../apps/hub/', import.meta.url);
mkdirSync(new URL('public/ocr/', hub), { recursive: true });
copyFileSync(new URL('node_modules/@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz', hub),
  new URL('public/ocr/fra.traineddata.gz', hub));
