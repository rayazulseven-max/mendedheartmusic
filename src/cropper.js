/**
 * Exact target physical aspect ratios & output dimensions per upload slot,
 * plus a clean interactive Pan / Zoom / Rotate / Guide-Overlay Cropper.
 */

export const SLOT_SPECS = {
  // trimX / trimY are the exact 5/8" (0.625 in) Mended Heart Music template border+bleed fractions per side
  front:        { w: 1024, h: 1024, guide: 'safe',        trimX: 0.625 / 6.0,   trimY: 0.625 / 6.0 },
  insideFront:  { w: 1024, h: 1024, guide: 'safe',        trimX: 0.625 / 6.0,   trimY: 0.625 / 6.0 },
  bookletBack:  { w: 1024, h: 1024, guide: 'safe',        trimX: 0.625 / 6.0,   trimY: 0.625 / 6.0 },
  insideBack:   { w: 1024, h: 1024, guide: 'safe',        trimX: 0.625 / 6.0,   trimY: 0.625 / 6.0 },
  rollFlapOut:  { w: 1012, h: 1024, guide: 'safe',        trimX: 0.625 / 6.0,   trimY: 0.625 / 6.0 },
  rollFlapIn:   { w: 1012, h: 1024, guide: 'safe',        trimX: 0.625 / 6.0,   trimY: 0.625 / 6.0 },
  trayBack:     { w: 1200, h: 1032, guide: 'tray-back',   trimX: 375 / 4276,    trimY: 375 / 3526 }, // 5/8" on 7.127"x5.877"
  trayInside:   { w: 1200, h: 1032, guide: 'tray-inside', trimX: 375 / 4276,    trimY: 375 / 3526 },
  spineLeft:    { w: 140,  h: 1120, guide: 'safe',        trimX: 0,             trimY: 375 / 3526 },
  spineRight:   { w: 140,  h: 1120, guide: 'safe',        trimX: 0,             trimY: 375 / 3526 },
  discFace:     { w: 1024, h: 1024, guide: 'disc',        trimX: 0,             trimY: 0, skipAutoTrim: true }, // Excluded per Kenny
  usbFace:      { w: 880,  h: 346,  guide: 'safe',        trimX: 0,             trimY: 0, skipAutoTrim: true },
  cardFront:    { w: 800,  h: 1120, guide: 'safe',        trimX: 0.625 / 6.25,  trimY: 0.625 / 8.25 }, // 5x7 + 5/8"
  cardBack:     { w: 800,  h: 1120, guide: 'safe',        trimX: 0.625 / 6.25,  trimY: 0.625 / 8.25 },
  cardInLeft:   { w: 800,  h: 1120, guide: 'safe',        trimX: 0.625 / 6.25,  trimY: 0.625 / 8.25 },
  cardInRight:  { w: 800,  h: 1120, guide: 'card-cd',     trimX: 0.625 / 6.25,  trimY: 0.625 / 8.25 },
  broOutLeft:   { w: 560,  h: 1298, guide: 'safe',        trimX: 0.625 / 4.92,  trimY: 0.625 / 9.75 },
  broOutCenter: { w: 560,  h: 1298, guide: 'safe',        trimX: 0.625 / 4.92,  trimY: 0.625 / 9.75 },
  broOutRight:  { w: 560,  h: 1298, guide: 'safe',        trimX: 0.625 / 4.92,  trimY: 0.625 / 9.75 },
  broInLeft:    { w: 560,  h: 1298, guide: 'safe',        trimX: 0.625 / 4.92,  trimY: 0.625 / 9.75 },
  broInCenter:  { w: 560,  h: 1298, guide: 'safe',        trimX: 0.625 / 4.92,  trimY: 0.625 / 9.75 },
  broInRight:   { w: 560,  h: 1298, guide: 'safe',        trimX: 0.625 / 4.92,  trimY: 0.625 / 9.75 },
  bizFront:     { w: 1050, h: 600,  guide: 'safe',        trimX: 0.625 / 4.75,  trimY: 0.625 / 3.25 }, // 3.5x2 + 5/8"
  bizBack:      { w: 1050, h: 600,  guide: 'safe',        trimX: 0.625 / 4.75,  trimY: 0.625 / 3.25 },
};

// Exact 5/8" (0.625 in) margin fractions for full multi-panel spreads
export const SPREAD_TRIM_FRACTIONS = {
  'jewel-4':       { trimX: 0.625 / 10.75, trimY: 0.625 / 6.0 },   // 9.5"x4.75" + 5/8" each side
  'jewel-6':       { trimX: 375 / 9270,    trimY: 375 / 3600 },    // 14.2"x4.75" + 5/8" each side
  'greeting-card': { trimX: 0.625 / 11.25, trimY: 0.625 / 8.25 },  // 10"x7" + 5/8" each side
  brochure:        { trimX: 0.625 / 12.25, trimY: 0.625 / 9.75 },  // 11"x8.5" + 5/8" each side
  trayFull:        { trimX: 375 / 4276,    trimY: 375 / 3526 },    // 5.877"x4.625" + 5/8" each side
};

/**
 * Return a trimmed Canvas/Image stripping fractional margins (trimX on left/right, trimY on top/bottom).
 */
export function trimImageMargins(img, trimX, trimY) {
  if (!trimX && !trimY) return img;
  const sx = Math.round(img.width * trimX);
  const sy = Math.round(img.height * trimY);
  const sw = Math.max(1, img.width - sx * 2);
  const sh = Math.max(1, img.height - sy * 2);
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

/**
 * Bleed-plate aspect is width/height = trimY/trimX (same 5/8" on every edge).
 * Live-art aspect is that plate after the bleed is already gone.
 * 4-panel: bleed 10.75/6 ≈ 1.792, live 9.5/4.75 = 2.
 * 6-panel: bleed 9270/3600 ≈ 2.575, live 14.2/4.75 ≈ 2.989.
 */
export function spreadSheetAspects(trim) {
  const bleed = trim.trimY / trim.trimX;
  const live = bleed * (1 - 2 * trim.trimX) / (1 - 2 * trim.trimY);
  return { bleed, live };
}

/** 'bleed' = full plate, trim once. 'live' = already trimmed, slice only. null = not this sheet. */
export function classifySpreadSheet(img, trim) {
  if (!img?.width || !img?.height || !trim?.trimX || !trim?.trimY) return null;
  const { bleed, live } = spreadSheetAspects(trim);
  const aspect = img.width / img.height;
  const bleedErr = Math.abs(aspect / bleed - 1);
  const liveErr = Math.abs(aspect / live - 1);
  if (bleedErr <= 0.045 && bleedErr <= liveErr) return 'bleed';
  if (liveErr <= 0.08 || bleedErr <= 0.08) return 'live';
  return null;
}

/** Single-panel trim only when the file itself matches that panel's bleed plate. */
export function matchesBleedPlate(img, trimX, trimY) {
  if (!img?.width || !img?.height || !trimX || !trimY) return false;
  const plate = trimY / trimX;
  return Math.abs(img.width / img.height / plate - 1) <= 0.045;
}

/** One panel from an already-identified spread. trim is applied once, before the slice. */
export function extractSpreadPanel(img, panelIndex, panelCount, trim) {
  const src = trim ? trimImageMargins(img, trim.trimX, trim.trimY) : img;
  const count = Math.max(1, panelCount);
  const pw = src.width / count;
  const ph = src.height;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(pw));
  c.height = Math.max(1, Math.round(ph));
  c.getContext('2d').drawImage(src, panelIndex * pw, 0, pw, ph, 0, 0, c.width, c.height);
  return c;
}

export function defaultCropParams() {
  return { zoom: 1.0, scaleX: 1.0, scaleY: 1.0, panX: 0.0, panY: 0.0, rotate: 0, bg: '#101216' };
}

/**
 * Render a loaded HTMLImageElement into an exact target aspect-ratio canvas
 * using cover scale so zoom 1 fills the panel.
 * panX / panY are normalized relative to output width / height (-1..+1).
 */
export function renderCroppedDataUrl(img, slotKey, params = defaultCropParams()) {
  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024 };
  const c = document.createElement('canvas');
  c.width = spec.w;
  c.height = spec.h;
  const ctx = c.getContext('2d');
  drawTransformedImage(ctx, img, spec.w, spec.h, params);
  const keepAlpha = slotKey === 'discFace';
  return keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
}

export function drawTransformedImage(ctx, img, outW, outH, params) {
  ctx.save();
  ctx.fillStyle = params.bg || '#101216';
  ctx.fillRect(0, 0, outW, outH);

  // zoom 1 covers the panel. Pan, zoom, and scale still move the frame.
  const baseScale = Math.max(outW / img.width, outH / img.height);
  const scale = baseScale * (params.zoom || 1.0);
  const rad = ((params.rotate || 0) * Math.PI) / 180;

  ctx.translate(outW / 2 + (params.panX || 0) * outW, outH / 2 + (params.panY || 0) * outH);
  ctx.rotate(rad);
  ctx.scale(scale * (params.scaleX || 1.0), scale * (params.scaleY || 1.0));
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

/**
 * Draw crisp print-alignment guides on top of the interactive crop preview canvas
 * (NOT baked into the exported texture).
 */
export function drawAlignmentGuides(ctx, outW, outH, guideType) {
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 210, 255, 0.72)';
  ctx.lineWidth = Math.max(1.5, outW * 0.0025);
  ctx.setLineDash([8, 6]);

  if (guideType === 'disc') {
    const cx = outW / 2;
    const cy = outH / 2;
    const rOut = Math.min(outW, outH) / 2 - 2;
    // Outer 120mm trim circle
    ctx.strokeStyle = 'rgba(255, 80, 190, 0.85)';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
    ctx.stroke();

    // Outer text-safe circle (~115mm)
    ctx.strokeStyle = 'rgba(0, 210, 255, 0.75)';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, rOut * (115 / 120), 0, Math.PI * 2);
    ctx.stroke();

    // 22.5mm printable hub ring + 15mm physical center hole
    ctx.strokeStyle = 'rgba(255, 190, 60, 0.9)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, rOut * (22.5 / 120), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 80, 190, 0.95)';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(cx, cy, rOut * (15 / 120), 0, Math.PI * 2);
    ctx.stroke();

    // Center crosshair
    drawCrosshair(ctx, cx, cy, 24, 'rgba(255, 220, 120, 0.95)');
  } else if (guideType === 'tray-inside') {
    // Safe margin
    const m = Math.round(outW * 0.025);
    ctx.strokeRect(m, m, outW - m * 2, outH - m * 2);

    // Visible clear hinge strip on left (~262 / 3227 = 8.12% of width)
    const hingeX = outW * (262 / 3227);
    ctx.strokeStyle = 'rgba(255, 155, 40, 0.9)';
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(hingeX, 0);
    ctx.lineTo(hingeX, outH);
    ctx.stroke();

    // Exact CD hub center: +0.48 units right of tray center on 13.66 wide -> u = 0.5 + 0.48/13.66 = 0.5351
    const hubX = outW * (0.5 + 0.48 / 13.66);
    const hubY = outH * 0.5;
    const discR = outH * (12.0 / 11.75) * 0.5;
    const hubR = discR * (15 / 120);

    // Subtle CD outline
    ctx.strokeStyle = 'rgba(230, 211, 163, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(hubX, hubY, discR * 0.98, 0, Math.PI * 2);
    ctx.stroke();

    // Bright CD Spindle Hub Target Ring & Crosshair
    ctx.strokeStyle = 'rgba(255, 190, 60, 0.95)';
    ctx.lineWidth = Math.max(2, outW * 0.003);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(hubX, hubY, hubR, 0, Math.PI * 2);
    ctx.stroke();
    drawCrosshair(ctx, hubX, hubY, 34, 'rgba(255, 190, 60, 0.98)');

    // Label
    ctx.fillStyle = 'rgba(255, 200, 80, 0.95)';
    ctx.font = `700 ${Math.max(12, Math.round(outW * 0.018))}px system-ui, sans-serif`;
    ctx.fillText('CD HUB TARGET', hubX + hubR + 10, hubY + 5);
  } else if (guideType === 'card-cd') {
    const m = Math.round(outW * 0.04);
    ctx.strokeRect(m, m, outW - m * 2, outH - m * 2);
    const cx = outW * 0.5;
    const cy = outH * 0.52;
    const r = outW * 0.46;
    ctx.strokeStyle = 'rgba(255, 190, 60, 0.85)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    drawCrosshair(ctx, cx, cy, 24, 'rgba(255, 190, 60, 0.95)');
  } else {
    // Standard safe margin + center crosshair
    const mx = Math.round(outW * 0.035);
    const my = Math.round(outH * 0.035);
    ctx.strokeRect(mx, my, outW - mx * 2, outH - my * 2);
    drawCrosshair(ctx, outW / 2, outH / 2, 22, 'rgba(230, 211, 163, 0.65)');
  }

  ctx.restore();
}

function drawCrosshair(ctx, x, y, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.restore();
}

export function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => resolve(r.result);
    r.readAsDataURL(file);
  });
}
