/**
 * Procedural studio placeholder textures so every configuration
 * (2-panel, 4-panel, 6-panel Jewel Case & USB Case) looks sharp out of the box
 * before the user uploads custom client artwork.
 */

export function makePanelPlaceholder({
  label = 'PANEL',
  subtitle = 'Upload Artwork',
  bg1 = '#17171a',
  bg2 = '#0c0c0e',
  accent = '#f1f1ee',
  width = 800,
  height = 800,
  brand = 'RAY AZUL × MENDED HEART MUSIC',
  isSpine = false,
  spineDir = 'ccw', // 'ccw' | 'cw'
  isDisc = false,
  isUsb = false,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (isDisc) {
    // Subtle concentric vinyl/CD rings
    const cx = width / 2;
    const cy = height / 2;
    const rMax = Math.min(width, height) * 0.48;
    ctx.strokeStyle = 'rgba(241,241,238,0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rMax, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(241,241,238,0.09)';
    ctx.lineWidth = 1.5;
    for (let r = rMax * 0.34; r < rMax * 0.92; r += 36) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center hub ring
    ctx.fillStyle = '#0a0a0c';
    ctx.beginPath();
    ctx.arc(cx, cy, rMax * 0.21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.font = '700 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, cx, cy - rMax * 0.48);
    ctx.fillStyle = 'rgba(241,241,238,0.62)';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, cx, cy + rMax * 0.56);
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fillText(brand, cx, cy + rMax * 0.68);
    return c.toDataURL('image/png');
  }

  if (isUsb) {
    ctx.strokeStyle = 'rgba(241,241,238,0.24)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, width - 36, height - 36);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 42px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, width / 2, height * 0.44);
    ctx.fillStyle = 'rgba(241,241,238,0.62)';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.62);
    return c.toDataURL('image/jpeg', 0.9);
  }

  if (isSpine) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(spineDir === 'ccw' ? -Math.PI / 2 : Math.PI / 2);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, 0, 0);
    ctx.restore();
    return c.toDataURL('image/jpeg', 0.9);
  }

  // Subtle decorative architectural frame
  ctx.strokeStyle = 'rgba(241,241,238,0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Crisp monochrome corner registration marks
  const m = 28;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (const [x, y, dx, dy] of [
    [m, m, 24, 24],
    [width - m, m, -24, 24],
    [m, height - m, 24, -24],
    [width - m, height - m, -24, -24],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy);
    ctx.stroke();
  }

  // Label & subtitle
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(label, width / 2, height * 0.45);

  ctx.fillStyle = 'rgba(241,241,238,0.64)';
  ctx.font = '500 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, width / 2, height * 0.54);

  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(brand, width / 2, height - 84);

  return c.toDataURL('image/jpeg', 0.88);
}

/**
 * Stamp Kenny's logo on the default back tray.
 * Drawn on the image's bottom-left, which is the bottom-left of the back tray.
 */
export function withTrayBrandMark(dataUrl, logoUrl = '/mhm-logo.png') {
  return new Promise((resolve) => {
    const base = new Image();
    const logo = new Image();
    let ready = 0;
    const finish = () => {
      if (++ready < 2) return;
      const canvas = document.createElement('canvas');
      canvas.width = base.naturalWidth || base.width;
      canvas.height = base.naturalHeight || base.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(base, 0, 0, canvas.width, canvas.height);

      const scratch = document.createElement('canvas');
      scratch.width = logo.naturalWidth || logo.width;
      scratch.height = logo.naturalHeight || logo.height;
      const sctx = scratch.getContext('2d');
      sctx.drawImage(logo, 0, 0);
      const pixels = sctx.getImageData(0, 0, scratch.width, scratch.height);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 22 && data[i + 1] < 22 && data[i + 2] < 22) data[i + 3] = 0;
      }
      sctx.putImageData(pixels, 0, 0);

      const markH = canvas.height * 0.092;
      const markW = markH * (scratch.width / scratch.height);
      const marginX = canvas.width * 0.012;
      const marginY = canvas.height * 0.012;
      ctx.drawImage(
        scratch,
        marginX,
        canvas.height - marginY - markH,
        markW,
        markH,
      );
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    const giveUp = () => resolve(dataUrl);
    base.onload = finish;
    logo.onload = finish;
    base.onerror = giveUp;
    logo.onerror = giveUp;
    base.src = dataUrl;
    logo.src = logoUrl;
  });
}

export function buildDefaultTextures(brand = 'MENDED HEART MUSIC') {
  return {
    front: makePanelPlaceholder({
      label: 'FRONT COVER',
      subtitle: 'Drop cover artwork here',
      bg1: '#1d2738',
      bg2: '#0f141e',
      brand,
    }),
    insideFront: makePanelPlaceholder({
      label: 'INSIDE FRONT',
      subtitle: 'Panel I1 / Back of Cover',
      bg1: '#1b1d24',
      bg2: '#111318',
      brand,
    }),
    bookletBack: makePanelPlaceholder({
      label: 'BOOKLET BACK',
      subtitle: 'Outside Back of Insert',
      bg1: '#1e1b18',
      bg2: '#12100e',
      brand,
    }),
    insideBack: makePanelPlaceholder({
      label: 'INSIDE RIGHT',
      subtitle: 'Panel I2 / Lyrics & Credits',
      bg1: '#1a1e24',
      bg2: '#101318',
      brand,
    }),
    rollFlapOut: makePanelPlaceholder({
      label: 'ROLL-IN FLAP (F1)',
      subtitle: '6-Panel Outside Left',
      bg1: '#191817',
      bg2: '#100f0e',
      brand,
    }),
    rollFlapIn: makePanelPlaceholder({
      label: 'ROLL-IN FLAP (I3)',
      subtitle: '6-Panel Inside Right',
      bg1: '#191817',
      bg2: '#100f0e',
      brand,
    }),
    trayBack: makePanelPlaceholder({
      label: 'BACK TRAY CARD',
      subtitle: 'Tracklist & Barcode',
      bg1: '#18202c',
      bg2: '#0f131a',
      width: 960,
      height: 820,
      brand,
    }),
    trayInside: makePanelPlaceholder({
      label: 'UNDER-TRAY ART',
      subtitle: 'Visible through Clear Tray',
      bg1: '#1b222c',
      bg2: '#10141b',
      width: 960,
      height: 820,
      brand,
    }),
    spineLeft: makePanelPlaceholder({
      label: 'ARTIST  —  ALBUM TITLE',
      bg1: '#12161e',
      bg2: '#0d1016',
      width: 120,
      height: 960,
      isSpine: true,
      spineDir: 'ccw',
    }),
    spineRight: makePanelPlaceholder({
      label: 'ARTIST  —  ALBUM TITLE',
      bg1: '#12161e',
      bg2: '#0d1016',
      width: 120,
      height: 960,
      isSpine: true,
      spineDir: 'cw',
    }),
    discFace: makePanelPlaceholder({
      label: 'DISC FACE',
      subtitle: '120mm CD Print Area',
      bg1: '#1c2432',
      bg2: '#0f141c',
      width: 900,
      height: 900,
      isDisc: true,
      brand,
    }),
    usbFace: makePanelPlaceholder({
      label: 'USB DRIVE',
      subtitle: 'Custom Imprint',
      bg1: '#1c2432',
      bg2: '#111620',
      width: 640,
      height: 300,
      isUsb: true,
    }),
    // 5" x 7" Greeting Card panels (portrait 5:7)
    cardFront: makePanelPlaceholder({
      label: '5" × 7" FRONT',
      subtitle: 'Greeting Card Cover',
      bg1: '#23293a',
      bg2: '#121622',
      width: 750,
      height: 1050,
      brand,
    }),
    cardBack: makePanelPlaceholder({
      label: '5" × 7" BACK',
      subtitle: 'Outside Back Panel',
      bg1: '#1c1f28',
      bg2: '#101218',
      width: 750,
      height: 1050,
      brand,
    }),
    cardInLeft: makePanelPlaceholder({
      label: 'INSIDE LEFT',
      subtitle: 'Message / Artwork',
      bg1: '#22201d',
      bg2: '#151311',
      width: 750,
      height: 1050,
      brand,
    }),
    cardInRight: makePanelPlaceholder({
      label: 'INSIDE RIGHT',
      subtitle: 'Greeting / Optional CD Hub',
      bg1: '#22201d',
      bg2: '#151311',
      width: 750,
      height: 1050,
      brand,
    }),
    // 8.5" x 11" Tri-Fold Brochure panels (tall portrait 3.67:8.5)
    broOutLeft: makePanelPlaceholder({
      label: 'INSIDE FLAP',
      subtitle: 'Outside Left Panel',
      bg1: '#1a202c',
      bg2: '#10141c',
      width: 550,
      height: 1275,
      brand,
    }),
    broOutCenter: makePanelPlaceholder({
      label: 'BACK PANEL',
      subtitle: 'Outside Center Panel',
      bg1: '#1d2432',
      bg2: '#111620',
      width: 550,
      height: 1275,
      brand,
    }),
    broOutRight: makePanelPlaceholder({
      label: 'FRONT COVER',
      subtitle: 'Outside Right Panel',
      bg1: '#222d42',
      bg2: '#121826',
      width: 550,
      height: 1275,
      brand,
    }),
    broInLeft: makePanelPlaceholder({
      label: 'INSIDE LEFT',
      subtitle: 'Panel 1',
      bg1: '#1d2026',
      bg2: '#121418',
      width: 550,
      height: 1275,
      brand,
    }),
    broInCenter: makePanelPlaceholder({
      label: 'INSIDE CENTER',
      subtitle: 'Panel 2',
      bg1: '#1f232b',
      bg2: '#12151a',
      width: 550,
      height: 1275,
      brand,
    }),
    broInRight: makePanelPlaceholder({
      label: 'INSIDE RIGHT',
      subtitle: 'Panel 3',
      bg1: '#1d2026',
      bg2: '#121418',
      width: 550,
      height: 1275,
      brand,
    }),
    // 2" x 3.5" Business Card (horizontal 3.5:2)
    bizFront: makePanelPlaceholder({
      label: 'BUSINESS CARD',
      subtitle: '3.5" × 2" Front',
      bg1: '#1d2738',
      bg2: '#0f141e',
      width: 1050,
      height: 600,
      brand,
    }),
    bizBack: makePanelPlaceholder({
      label: 'CARD BACK',
      subtitle: '3.5" × 2" Contact Info',
      bg1: '#181a20',
      bg2: '#0e1014',
      width: 1050,
      height: 600,
      brand,
    }),
  };
}
