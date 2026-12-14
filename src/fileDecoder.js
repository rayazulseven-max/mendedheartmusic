/**
 * Unified browser file decoder supporting:
 * - Standard images (PNG, JPG, WebP, GIF, BMP, SVG, AVIF)
 * - Photoshop (.psd) via ag-psd (lazy-loaded on demand; supports RGB & CMYK)
 * - Adobe PDF (.pdf) via pdfjs-dist (lazy-loaded on demand; renders page 1 crisp)
 *
 * Always resolves to a drawable source (HTMLImageElement or HTMLCanvasElement)
 * with .width and .height properties.
 */

import { loadImageFromUrl, readFileAsDataUrl } from './cropper.js';

export const ACCEPTED_FILES = 'image/*,.psd,.pdf,application/pdf,image/vnd.adobe.photoshop';

function downscaleCanvasIfHuge(canvas, maxDim = 3200) {
  const { width, height } = canvas;
  if (Math.max(width, height) <= maxDim) return canvas;
  const s = maxDim / Math.max(width, height);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(width * s));
  out.height = Math.max(1, Math.round(height * s));
  out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height);
  return out;
}

async function decodePsdFile(file) {
  const { readPsd } = await import('ag-psd');
  const buf = await file.arrayBuffer();

  // Fast path: read Photoshop's saved composite image (works for RGB & CMYK PSDs)
  let psd = readPsd(buf, { skipLayerImageData: true, skipThumbnail: true });
  if (psd && psd.canvas) {
    return downscaleCanvasIfHuge(psd.canvas, 3200);
  }

  // Fallback: composite visible layers if PSD was saved without "Maximize Compatibility"
  psd = readPsd(buf, { skipThumbnail: true });
  if (psd && psd.canvas) {
    return downscaleCanvasIfHuge(psd.canvas, 3200);
  }
  const c = document.createElement('canvas');
  c.width = psd.width || 1200;
  c.height = psd.height || 1200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);

  const drawLayers = (layers) => {
    if (!layers) return;
    for (const layer of layers) {
      if (layer.hidden) continue;
      if (layer.children) {
        drawLayers(layer.children);
      } else if (layer.canvas) {
        ctx.save();
        ctx.globalAlpha = layer.opacity != null ? layer.opacity : 1;
        ctx.drawImage(layer.canvas, layer.left || 0, layer.top || 0);
        ctx.restore();
      }
    }
  };
  drawLayers(psd.children);
  return downscaleCanvasIfHuge(c, 3200);
}

async function decodePdfFile(file) {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const page = await pdf.getPage(1);

  const baseVp = page.getViewport({ scale: 1.0 });
  const targetMax = 2600;
  const scale = Math.min(4.0, targetMax / Math.max(baseVp.width, baseVp.height));
  const viewport = page.getViewport({ scale });

  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(viewport.width));
  c.height = Math.max(1, Math.round(viewport.height));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);

  await page.render({ canvasContext: ctx, viewport }).promise;
  return c;
}

export async function decodeUploadedFile(file, onStatus) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.psd') || file.type === 'image/vnd.adobe.photoshop') {
    if (onStatus) onStatus(`Decoding PSD: ${file.name}...`);
    return decodePsdFile(file);
  }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    if (onStatus) onStatus(`Rendering PDF: ${file.name}...`);
    return decodePdfFile(file);
  }
  const url = await readFileAsDataUrl(file);
  return loadImageFromUrl(url);
}
