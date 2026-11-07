// Détection de code-barres dans le flux caméra.
// - API BarcodeDetector native quand le navigateur l'a (Chrome Android, macOS) ;
// - sinon (Safari iOS) le ponyfill barcode-detector (ZXing en WebAssembly),
//   chargé à la demande et servi par NOTRE origine : le .wasm est importé
//   comme asset Vite, jamais téléchargé depuis un CDN (CLAUDE.md §2).

export const RETAIL_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

export interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string; format: string }[]>;
}

interface NativeDetectorCtor {
  new (opts: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
}

export async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetectorCtor }).BarcodeDetector;
  if (Native) {
    try {
      const formats = (await Native.getSupportedFormats()).filter((f) => RETAIL_FORMATS.includes(f));
      if (formats.length > 0) return new Native({ formats });
    } catch {
      // API présente mais inutilisable : on bascule sur ZXing.
    }
  }
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ]);
  await prepareZXingModule({
    overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
    fireImmediately: true,
  });
  return new BarcodeDetector({ formats: RETAIL_FORMATS as ('ean_13' | 'ean_8' | 'upc_a' | 'upc_e')[] }) as unknown as Detector;
}

/** EAN-8, UPC-A, EAN-13, GTIN-14 (même règle que nutritionEan côté shared). */
export const isEan = (s: string) => /^\d{8}$|^\d{12,14}$/.test(s);

/** Clé de contrôle GS1 : écarte les lectures partielles ou fausses de la caméra. */
export function validCheckDigit(code: string): boolean {
  if (!isEan(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
