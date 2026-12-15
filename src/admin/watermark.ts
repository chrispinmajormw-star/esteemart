// Creates a protected preview of an image in the browser.
// The ORIGINAL file never leaves your computer — only this smaller, watermarked copy is uploaded.

export interface PreviewResult {
  blob: Blob;
  width: number;
  height: number;
}

export const PREVIEW_SIZES = {
  small: 1200,
  medium: 1600,
  large: 2000,
} as const;

export async function makeWatermarkedPreview(
  file: File,
  watermark: string,
  maxSide: number = PREVIEW_SIZES.medium
): Promise<PreviewResult> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error(`${file.name}: please upload PNG, JPG or WebP images (export PDFs/SVGs as images first).`);
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error(`${file.name}: could not read this image.`);

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // White behind transparent logos, then the artwork
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);

  // ---- Repeating diagonal watermark across the whole image
  const text = watermark.trim() || 'PREVIEW';
  const fontSize = Math.max(14, Math.round(Math.min(w, h) / 22));
  ctx.save();
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Inter", Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  const textW = ctx.measureText(text).width;
  const stepX = textW + fontSize * 3;
  const stepY = fontSize * 4.2;
  const diag = Math.hypot(w, h);
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 7);
  let row = 0;
  for (let y = -diag; y < diag; y += stepY, row++) {
    const offset = row % 2 ? stepX / 2 : 0;
    for (let x = -diag - offset; x < diag; x += stepX) {
      // dark outline + light fill = visible on both light and dark artwork
      ctx.lineWidth = Math.max(1, fontSize / 14);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();

  // ---- Centre stamp
  ctx.save();
  const stamp = 'PREVIEW';
  const stampSize = Math.round(Math.min(w, h) / 7);
  ctx.font = `800 ${stampSize}px "Plus Jakarta Sans", "Inter", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.lineWidth = Math.max(2, stampSize / 30);
  ctx.strokeStyle = 'rgba(7, 28, 65, 0.22)';
  ctx.strokeText(stamp, 0, 0);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillText(stamp, 0, 0);
  ctx.restore();

  // ---- Bottom notice bar
  const barH = Math.max(22, Math.round(h * 0.045));
  ctx.fillStyle = 'rgba(7, 28, 65, 0.78)';
  ctx.fillRect(0, h - barH, w, barH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${Math.round(barH * 0.42)}px "Inter", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`PREVIEW ONLY — NOT FOR USE — ${text}`, w / 2, h - barH / 2, w - 20);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.8));
  if (!blob) throw new Error('Could not create the preview image.');
  return { blob, width: w, height: h };
}
