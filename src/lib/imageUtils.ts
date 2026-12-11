export interface EncodedFile {
  base64: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
}

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB upload limit
export const FIRESTORE_IMAGE_MAX_BYTES = 290 * 1024; // < 300 KB for Firestore fallback

/** Reads a File into base64 and data URL, enforcing the upload size cap. */
export function readFileAsEncoded(file: File, maxBytes: number = MAX_UPLOAD_BYTES): Promise<EncodedFile> {
  if (file.size > maxBytes) {
    return Promise.reject(
      new Error(`File is too large (${Math.round(file.size / 1024)} KB). Max allowed is ${Math.round(maxBytes / 1024)} KB.`),
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      resolve({
        base64,
        mimeType: file.type || 'application/octet-stream',
        dataUrl,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an image File client-side on an offscreen canvas until its byte size
 * is under `targetMaxBytes` (default 290 KB, safely under 300 KB for Firestore storage).
 */
export async function compressImageUnderLimit(
  file: File,
  targetMaxBytes: number = FIRESTORE_IMAGE_MAX_BYTES,
): Promise<EncodedFile> {
  const initial = await readFileAsEncoded(file, 10 * 1024 * 1024);
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files can be compressed.');
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = initial.dataUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return initial;
  }

  let maxDim = 1280;
  let quality = 0.82;
  let bestDataUrl = initial.dataUrl;

  for (let attempt = 0; attempt < 7; attempt++) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const candidate = canvas.toDataURL('image/jpeg', quality);
    const base64 = candidate.slice(candidate.indexOf(',') + 1);
    const approxBytes = Math.ceil((base64.length * 3) / 4);
    bestDataUrl = candidate;

    if (approxBytes <= targetMaxBytes) {
      return {
        base64,
        mimeType: 'image/jpeg',
        dataUrl: candidate,
        sizeBytes: approxBytes,
      };
    }

    quality = Math.max(0.35, quality - 0.12);
    maxDim = Math.max(480, Math.round(maxDim * 0.8));
  }

  const base64 = bestDataUrl.slice(bestDataUrl.indexOf(',') + 1);
  return {
    base64,
    mimeType: 'image/jpeg',
    dataUrl: bestDataUrl,
    sizeBytes: Math.ceil((base64.length * 3) / 4),
  };
}
