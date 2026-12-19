import { createWorker, OEM, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
/** Le modèle, le moteur et le worker sont servis par le hub. Aucune image ne quitte l'appareil. */
export async function readPortfolio(files: File[], progress: (message: string) => void) {
  progress('Chargement de la lecture locale…');
  const worker = await createWorker('fra', OEM.LSTM_ONLY, {
    workerPath, workerBlobURL: false, corePath, langPath: new URL('/ocr', location.origin).href,
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    const text: string[] = [];
    for (const [i,file] of files.entries()) {
      progress(`Lecture locale · ${i+1} / ${files.length}`);
      const result = await worker.recognize(file);
      text.push(result.data.text);
    }
    return text.join('\n');
  } finally {
    await worker.terminate();
  }
}
