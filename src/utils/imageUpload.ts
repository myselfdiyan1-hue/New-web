export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxBytes?: number;
}

export interface CompressedImage {
  dataUrl: string;
  sizeKB: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read this image file.'));
    img.src = src;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64Len = dataUrl.length - commaIdx - 1;
  return Math.ceil((b64Len * 3) / 4);
}

export async function compressImageFile(
  file: File,
  opts: CompressOptions = {}
): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const maxWidth = opts.maxWidth ?? 760;
  const maxHeight = opts.maxHeight ?? 460;
  const maxBytes = opts.maxBytes ?? 110_000;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image compression is not supported on this browser.');
    }

    let scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    let width = Math.max(1, Math.round(img.width * scale));
    let height = Math.max(1, Math.round(img.height * scale));

    // Try WebP first (much smaller), fall back to JPEG if browser encodes PNG
    const formats: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];
    let bestUrl = '';
    let bestBytes = Infinity;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const fmt of formats) {
        for (const q of [0.82, 0.68, 0.54, 0.42]) {
          const url = canvas.toDataURL(fmt, q);
          if (!url.startsWith('data:image/')) continue;
          const bytes = estimateBase64Bytes(url);
          if (bytes < bestBytes) {
            bestUrl = url;
            bestBytes = bytes;
          }
          if (bytes <= maxBytes) {
            return { dataUrl: url, sizeKB: Math.max(1, Math.round(bytes / 1024)) };
          }
        }
      }

      // Shrink dimensions and retry if still above target
      width = Math.max(120, Math.round(width * 0.78));
      height = Math.max(90, Math.round(height * 0.78));
    }

    if (bestUrl && bestBytes <= maxBytes * 1.35) {
      return { dataUrl: bestUrl, sizeKB: Math.max(1, Math.round(bestBytes / 1024)) };
    }

    throw new Error('Image is still too large after compression. Try a smaller photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
