/**
 * Réduit une capture avant envoi : 1280 px de côté max, JPEG 80 %, qualité
 * abaissée par paliers si le résultat dépasse `maxChars` caractères base64.
 * Le worker n'a que 10 ms de CPU par appel (CLAUDE.md §8) : un corps léger
 * à parser compte autant que le coût en jetons. 1280 px garde le texte d'une
 * capture d'iPhone lisible. Copie adaptée de modules/nutrition/PhotoPage.tsx
 * (un module ne dépend pas d'un autre, CLAUDE.md §10.5).
 */
export async function toJpegBase64(file: File, maxSide = 1280, quality = 0.8, maxChars = 1_300_000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (let q = quality; q >= 0.3; q -= 0.1) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      if (base64.length <= maxChars) return base64;
    }
    throw new Error('Capture trop lourde, même réduite.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
