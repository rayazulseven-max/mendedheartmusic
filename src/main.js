import './style.css';
import { ProofStudioScene } from './scene.js';
import { buildDefaultTextures } from './placeholders.js';
import { generateClientProofHtml, downloadTextFile, downloadDataUrl } from './exporter.js';

const CONFIG_LABELS = {
  'jewel-2': '2-Panel CD Jewel Case',
  'jewel-4': '4-Panel CD Jewel Case',
  'jewel-6': '6-Panel Roll-Fold CD Jewel Case',
  'usb-case': 'USB Presentation Case',
};

// Slot definitions per packaging configuration
const SLOTS_BY_CONFIG = {
  'jewel-2': [
    { key: 'front', name: 'Front Cover', hint: 'Square 120×120mm' },
    { key: 'insideFront', name: 'Back of Front Insert', hint: 'Square 120×120mm' },
    { key: 'discFace', name: 'CD Disc Face', hint: 'Square 120mm circular' },
    { key: 'trayBack', name: 'Back Tray Card', hint: 'Outside back tracklist' },
    { key: 'trayInside', name: 'Inside Tray Card', hint: 'Visible under Clear Tray' },
    { key: 'spineLeft', name: 'Left Spine', hint: 'Vertical strip (bottom-to-top)' },
    { key: 'spineRight', name: 'Right Spine', hint: 'Vertical strip (top-to-bottom)' },
  ],
  'jewel-4': [
    { key: 'front', name: 'Front Cover (F2)', hint: 'Right half of Outside spread' },
    { key: 'bookletBack', name: 'Booklet Back (F1)', hint: 'Left half of Outside spread' },
    { key: 'insideFront', name: 'Inside Left (I1)', hint: 'Behind Front Cover' },
    { key: 'insideBack', name: 'Inside Right (I2)', hint: 'Behind Booklet Back' },
    { key: 'discFace', name: 'CD Disc Face', hint: 'Square 120mm circular' },
    { key: 'trayBack', name: 'Back Tray Card', hint: 'Outside back tracklist' },
    { key: 'trayInside', name: 'Inside Tray Card', hint: 'Visible under Clear Tray' },
    { key: 'spineLeft', name: 'Left Spine', hint: 'Vertical strip (bottom-to-top)' },
    { key: 'spineRight', name: 'Right Spine', hint: 'Vertical strip (top-to-bottom)' },
  ],
  'jewel-6': [
    { key: 'front', name: 'Front Cover (F3)', hint: 'Right panel of Outside spread' },
    { key: 'bookletBack', name: 'Booklet Back (F2)', hint: 'Center panel of Outside spread' },
    { key: 'rollFlapOut', name: 'Roll-In Flap (F1)', hint: 'Left panel of Outside spread' },
    { key: 'insideFront', name: 'Inside Left (I1)', hint: 'Behind Front Cover (F3)' },
    { key: 'insideBack', name: 'Inside Center (I2)', hint: 'Behind Booklet Back (F2)' },
    { key: 'rollFlapIn', name: 'Inside Right (I3)', hint: 'Behind Roll-In Flap (F1)' },
    { key: 'discFace', name: 'CD Disc Face', hint: 'Square 120mm circular' },
    { key: 'trayBack', name: 'Back Tray Card', hint: 'Outside back tracklist' },
    { key: 'trayInside', name: 'Inside Tray Card', hint: 'Visible under Clear Tray' },
    { key: 'spineLeft', name: 'Left Spine', hint: 'Vertical strip (bottom-to-top)' },
    { key: 'spineRight', name: 'Right Spine', hint: 'Vertical strip (top-to-bottom)' },
  ],
  'usb-case': [
    { key: 'front', name: 'Case Front Cover', hint: 'Front wraparound panel' },
    { key: 'trayBack', name: 'Case Back Cover', hint: 'Back wraparound panel' },
    { key: 'spineLeft', name: 'Case Spine', hint: 'Left spine strip' },
    { key: 'insideFront', name: 'Inside Lid Card', hint: 'Pocket insert inside left lid' },
    { key: 'usbFace', name: 'USB Drive Imprint', hint: 'Wide 2.2:1 drive body artwork' },
  ],
};

// --- App State ---
const defaultTextures = buildDefaultTextures('MENDED HEART MUSIC');
const state = {
  config: 'jewel-4',
  brand: 'MENDED HEART MUSIC',
  projectTitle: 'NEW CLIENT RELEASE',
  artistName: 'Artist Name',
  trayColor: 'clear',
  caseFinish: 'crystal',
  usbFinish: 'matte-black',
  backdrop: 'dark',
  textures: { ...defaultTextures },
  customUploaded: {}, // tracks which slots have custom user uploads
};

// --- Init 3D Scene ---
const canvasWrap = document.getElementById('canvas-wrap');
const studio = new ProofStudioScene(canvasWrap);
studio.setAllTextures(state.textures);

// --- Toast Helper ---
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

// --- Compress uploaded image to crisp web JPEG/PNG dataURL (keeps exports fast & lightweight) ---
function fileToOptimizedDataUrl(file, maxDim = 1200, keepAlpha = false) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (Math.max(w, h) > maxDim) {
          const s = maxDim / Math.max(w, h);
          w = Math.max(1, Math.round(w * s));
          h = Math.max(1, Math.round(h * s));
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// --- Smart Horizontal Spread Slicer (2-panel or 3-panel spread -> individual panel dataURLs) ---
function sliceSpreadFile(file, panelCount, maxPanelDim = 1100) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const pw = img.width / panelCount;
        const ph = img.height;
        const outW = Math.min(maxPanelDim, Math.round(pw));
        const outH = Math.round((outW / pw) * ph);
        const results = [];
        for (let i = 0; i < panelCount; i++) {
          const c = document.createElement('canvas');
          c.width = outW;
          c.height = outH;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, i * pw, 0, pw, ph, 0, 0, outW, outH);
          results.push(c.toDataURL('image/jpeg', 0.88));
        }
        resolve(results);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// --- Render Dynamic Upload Slots & Smart Spread Slicers ---
function renderUploadSlots() {
  const spreadWrap = document.getElementById('spread-slicer-wrap');
  const listEl = document.getElementById('upload-list');
  spreadWrap.innerHTML = '';
  listEl.innerHTML = '';

  // Smart Spread Auto-Slicer for 4-panel and 6-panel booklets
  if (state.config === 'jewel-4' || state.config === 'jewel-6') {
    const count = state.config === 'jewel-4' ? 2 : 3;
    const outKeys = state.config === 'jewel-4' ? ['bookletBack', 'front'] : ['rollFlapOut', 'bookletBack', 'front'];
    const inKeys = state.config === 'jewel-4' ? ['insideFront', 'insideBack'] : ['insideFront', 'insideBack', 'rollFlapIn'];

    const banner = document.createElement('div');
    banner.className = 'spread-banner';
    banner.innerHTML = `<strong>Quick Auto-Split:</strong> Drop a full ${count}-panel spread below to auto-slice, or upload individual panels.`;
    spreadWrap.appendChild(banner);

    const makeSpreadBtn = (title, hint, targetKeys) => {
      const slot = document.createElement('div');
      slot.className = 'upload-slot';
      slot.style.marginBottom = '8px';
      slot.innerHTML = `
        <div class="slot-meta">
          <div class="slot-name">${title}</div>
          <div class="slot-hint">${hint}</div>
        </div>
        <input type="file" accept="image/*" />
      `;
      const input = slot.querySelector('input');
      slot.onclick = () => input.click();
      const handleSpread = async (file) => {
        const slices = await sliceSpreadFile(file, count);
        targetKeys.forEach((k, idx) => {
          state.textures[k] = slices[idx];
          state.customUploaded[k] = file.name;
          studio.setTexture(k, slices[idx]);
        });
        renderUploadSlots();
        showToast(`Sliced ${count} panels from ${file.name}`);
      };
      input.onchange = () => input.files[0] && handleSpread(input.files[0]);
      slot.ondragover = (e) => { e.preventDefault(); slot.classList.add('dragover'); };
      slot.ondragleave = () => slot.classList.remove('dragover');
      slot.ondrop = (e) => {
        e.preventDefault();
        slot.classList.remove('dragover');
        if (e.dataTransfer.files[0]) handleSpread(e.dataTransfer.files[0]);
      };
      return slot;
    };

    spreadWrap.appendChild(
      makeSpreadBtn(
        `Auto-Split Outside Spread (${count} panels)`,
        state.config === 'jewel-4' ? 'Slices into Back (F1) + Front (F2)' : 'Slices into F1 + F2 + F3',
        outKeys
      )
    );
    spreadWrap.appendChild(
      makeSpreadBtn(
        `Auto-Split Inside Spread (${count} panels)`,
        state.config === 'jewel-4' ? 'Slices into Inside Left + Right' : 'Slices into I1 + I2 + I3',
        inKeys
      )
    );
  }

  // Individual Panel Slots
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  for (const s of slots) {
    const slot = document.createElement('div');
    slot.className = 'upload-slot';
    const uploadedName = state.customUploaded[s.key];
    slot.innerHTML = `
      <img class="thumb" src="${state.textures[s.key]}" alt="${s.name}" />
      <div class="slot-meta">
        <div class="slot-name">${s.name}</div>
        <div class="slot-hint">${uploadedName ? `Loaded: ${uploadedName}` : s.hint}</div>
      </div>
      ${uploadedName ? '<button class="slot-reset" title="Reset to default">&times;</button>' : ''}
      <input type="file" accept="image/*" />
    `;
    const input = slot.querySelector('input');
    const resetBtn = slot.querySelector('.slot-reset');

    slot.onclick = (e) => {
      if (e.target === resetBtn) return;
      input.click();
    };

    if (resetBtn) {
      resetBtn.onclick = (e) => {
        e.stopPropagation();
        delete state.customUploaded[s.key];
        const freshDefaults = buildDefaultTextures(state.brand);
        state.textures[s.key] = freshDefaults[s.key];
        studio.setTexture(s.key, state.textures[s.key]);
        renderUploadSlots();
      };
    }

    const handleFile = async (file) => {
      const keepAlpha = s.key === 'discFace';
      const url = await fileToOptimizedDataUrl(file, 1200, keepAlpha);
      state.textures[s.key] = url;
      state.customUploaded[s.key] = file.name;
      studio.setTexture(s.key, url);
      renderUploadSlots();
      showToast(`Updated ${s.name}`);
    };

    input.onchange = () => input.files[0] && handleFile(input.files[0]);
    slot.ondragover = (e) => { e.preventDefault(); slot.classList.add('dragover'); };
    slot.ondragleave = () => slot.classList.remove('dragover');
    slot.ondrop = (e) => {
      e.preventDefault();
      slot.classList.remove('dragover');
      if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    };

    listEl.appendChild(slot);
  }
}

// --- Sync Header & Controls ---
function syncUI() {
  const isUsb = state.config === 'usb-case';
  document.getElementById('sidebar-brand').textContent = state.brand;
  document.getElementById('stage-brand').innerHTML = `${state.brand} &bull; 3D PROOF`;
  document.getElementById('stage-title').textContent = state.projectTitle || 'UNTITLED PROJECT';
  document.getElementById('stage-sub').innerHTML = `${state.artistName || 'Client'} &bull; ${CONFIG_LABELS[state.config]}`;

  document.getElementById('jewel-custom-opts').classList.toggle('hidden', isUsb);
  document.getElementById('usb-custom-opts').classList.toggle('hidden', !isUsb);

  // HUD labels & mode buttons
  document.getElementById('btn-mode-case').textContent = isUsb ? 'USB Case' : 'Jewel Case';
  document.getElementById('btn-mode-booklet').classList.toggle('hidden', isUsb);
  document.getElementById('mode-divider').classList.toggle('hidden', isUsb);
  document.getElementById('btn-spine-r').classList.toggle('hidden', isUsb);
  document.getElementById('btn-lift').textContent = studio.mediaLifted
    ? (isUsb ? 'Seat USB' : 'Seat CD')
    : (isUsb ? 'Lift USB' : 'Lift CD');
  document.getElementById('btn-spin').textContent = isUsb ? 'Spin USB' : 'Spin CD';

  if (isUsb) {
    document.getElementById('btn-mode-case').classList.add('active');
    document.getElementById('btn-mode-booklet').classList.remove('active');
    document.getElementById('case-controls').classList.remove('hidden');
    document.getElementById('booklet-controls').classList.add('hidden');
  }

  renderUploadSlots();
}

// --- Config Buttons ---
document.querySelectorAll('#config-grid .config-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('#config-grid .config-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.config = btn.dataset.cfg;
    studio.setConfig(state.config);
    syncUI();
  };
});

// --- Project Inputs ---
document.getElementById('inp-brand').onchange = (e) => {
  state.brand = e.target.value;
  // Refresh non-uploaded placeholders with updated studio brand
  const fresh = buildDefaultTextures(state.brand);
  for (const k of Object.keys(fresh)) {
    if (!state.customUploaded[k]) {
      state.textures[k] = fresh[k];
      studio.setTexture(k, fresh[k]);
    }
  }
  syncUI();
};
document.getElementById('inp-title').oninput = (e) => {
  state.projectTitle = e.target.value;
  syncUI();
};
document.getElementById('inp-artist').oninput = (e) => {
  state.artistName = e.target.value;
  syncUI();
};

// --- Hardware Pills ---
document.querySelectorAll('#tray-pills .pill').forEach((p) => {
  p.onclick = () => {
    document.querySelectorAll('#tray-pills .pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    state.trayColor = p.dataset.tray;
    studio.setTrayColor(state.trayColor);
  };
});
document.querySelectorAll('#finish-pills .pill').forEach((p) => {
  p.onclick = () => {
    document.querySelectorAll('#finish-pills .pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    state.caseFinish = p.dataset.finish;
    studio.setCaseFinish(state.caseFinish);
  };
});
document.querySelectorAll('#usb-pills .pill').forEach((p) => {
  p.onclick = () => {
    document.querySelectorAll('#usb-pills .pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    state.usbFinish = p.dataset.usb;
    studio.setUsbFinish(state.usbFinish);
  };
});
document.querySelectorAll('#bg-pills .pill').forEach((p) => {
  p.onclick = () => {
    document.querySelectorAll('#bg-pills .pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    state.backdrop = p.dataset.bg;
    document.body.classList.remove('bg-warm', 'bg-light');
    if (state.backdrop === 'warm') document.body.classList.add('bg-warm');
    if (state.backdrop === 'light') document.body.classList.add('bg-light');
  };
});

// --- 3D Stage HUD Controls ---
const btnModeCase = document.getElementById('btn-mode-case');
const btnModeBooklet = document.getElementById('btn-mode-booklet');
const caseCtrls = document.getElementById('case-controls');
const bkCtrls = document.getElementById('booklet-controls');

btnModeCase.onclick = () => {
  studio.setViewMode('case');
  btnModeCase.classList.add('active');
  btnModeBooklet.classList.remove('active');
  caseCtrls.classList.remove('hidden');
  bkCtrls.classList.add('hidden');
};
btnModeBooklet.onclick = () => {
  studio.setViewMode('booklet');
  btnModeBooklet.classList.add('active');
  btnModeCase.classList.remove('active');
  caseCtrls.classList.add('hidden');
  bkCtrls.classList.remove('hidden');
};

document.getElementById('btn-front').onclick = () => studio.flyTo([0, 1.0, 24]);
document.getElementById('btn-back').onclick = () => studio.flyTo([0, 1.0, -24]);
document.getElementById('btn-spine-l').onclick = () => studio.flyTo([-22, 0.8, 7]);
document.getElementById('btn-spine-r').onclick = () => studio.flyTo([22, 0.8, 7]);

const btnLid = document.getElementById('btn-lid');
const btnLift = document.getElementById('btn-lift');
const btnSpin = document.getElementById('btn-spin');

btnLid.onclick = () => {
  studio.lidOpen = !studio.lidOpen;
  btnLid.classList.toggle('active', studio.lidOpen);
  btnLid.textContent = studio.lidOpen ? 'Close Lid' : 'Open Lid';
  if (!studio.lidOpen && studio.mediaLifted) {
    studio.mediaLifted = false;
    btnLift.classList.remove('active');
    btnLift.textContent = state.config === 'usb-case' ? 'Lift USB' : 'Lift CD';
  }
  if (studio.lidOpen) studio.flyTo([-2, 3.5, 29], [-1.5, 0, 0]);
};

btnLift.onclick = () => {
  if (!studio.lidOpen) {
    studio.lidOpen = true;
    btnLid.classList.add('active');
    btnLid.textContent = 'Close Lid';
  }
  studio.mediaLifted = !studio.mediaLifted;
  btnLift.classList.toggle('active', studio.mediaLifted);
  const isUsb = state.config === 'usb-case';
  btnLift.textContent = studio.mediaLifted ? (isUsb ? 'Seat USB' : 'Seat CD') : (isUsb ? 'Lift USB' : 'Lift CD');
  if (studio.mediaLifted) studio.flyTo([5.5, 3.5, 28], [1.5, 0, 2.5]);
};

btnSpin.onclick = () => {
  studio.mediaSpinning = !studio.mediaSpinning;
  btnSpin.classList.toggle('active', studio.mediaSpinning);
};

document.getElementById('btn-bk-out').onclick = () => studio.flyTo([0, 1.5, state.config === 'jewel-6' ? 42 : 32]);
document.getElementById('btn-bk-in').onclick = () => studio.flyTo([0, 1.5, state.config === 'jewel-6' ? -42 : -32]);

const foldSlider = document.getElementById('fold-slider');
const foldPct = document.getElementById('fold-pct');
foldSlider.oninput = (e) => {
  const v = Number(e.target.value);
  studio.foldAmount = v / 100.0;
  foldPct.textContent = v === 0 ? 'Flat' : (v === 100 ? 'Folded' : `${v}%`);
};

// --- Client Mode Preview Toggle ---
document.getElementById('btn-preview-client').onclick = () => {
  document.body.classList.add('client-mode');
  setTimeout(() => studio.resize(), 280);
};
document.getElementById('btn-exit-client').onclick = () => {
  document.body.classList.remove('client-mode');
  setTimeout(() => studio.resize(), 280);
};

// --- Share Modal & Exporters ---
const shareModal = document.getElementById('share-modal');
document.getElementById('btn-open-share').onclick = () => shareModal.classList.remove('hidden');
document.getElementById('btn-close-share').onclick = () => shareModal.classList.add('hidden');
shareModal.onclick = (e) => { if (e.target === shareModal) shareModal.classList.add('hidden'); };

function slugify(s) {
  return (s || 'client-proof').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'client-proof';
}

document.getElementById('btn-export-html').onclick = () => {
  const html = generateClientProofHtml(state);
  const fname = `${slugify(state.projectTitle)}-3d-proof.html`;
  downloadTextFile(fname, html, 'text/html');
  showToast(`Exported ${fname}`);
};

document.getElementById('btn-export-png').onclick = () => {
  const dataUrl = studio.captureSnapshot();
  const fname = `${slugify(state.projectTitle)}-3d-snapshot.png`;
  downloadDataUrl(fname, dataUrl);
  showToast(`Saved ${fname}`);
};

document.getElementById('btn-copy-link').onclick = async () => {
  const url = new URL(window.location.href);
  url.searchParams.set('view', 'client');
  url.searchParams.set('cfg', state.config);
  url.searchParams.set('title', state.projectTitle);
  url.searchParams.set('artist', state.artistName);
  url.searchParams.set('brand', state.brand);
  try {
    await navigator.clipboard.writeText(url.toString());
    showToast('Client preview link copied!');
  } catch {
    showToast('Link ready in address bar');
  }
};

// --- Parse URL Params for Shared Client Links ---
const params = new URLSearchParams(window.location.search);
if (params.get('cfg') && CONFIG_LABELS[params.get('cfg')]) {
  state.config = params.get('cfg');
  studio.setConfig(state.config);
  document.querySelectorAll('#config-grid .config-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cfg === state.config);
  });
}
if (params.get('title')) {
  state.projectTitle = params.get('title');
  document.getElementById('inp-title').value = state.projectTitle;
}
if (params.get('artist')) {
  state.artistName = params.get('artist');
  document.getElementById('inp-artist').value = state.artistName;
}
if (params.get('brand')) {
  state.brand = params.get('brand');
  document.getElementById('inp-brand').value = state.brand;
}
if (params.get('view') === 'client') {
  document.body.classList.add('client-mode');
}

syncUI();
