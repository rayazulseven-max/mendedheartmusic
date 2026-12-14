import './style.css';
import { ProofStudioScene } from './scene.js';
import { buildDefaultTextures } from './placeholders.js';
import { generateClientProofHtml, downloadTextFile, downloadDataUrl } from './exporter.js';
import {
  SLOT_SPECS,
  defaultCropParams,
  renderCroppedDataUrl,
  drawTransformedImage,
  drawAlignmentGuides,
  loadImageFromUrl,
  readFileAsDataUrl,
} from './cropper.js';

const CONFIG_LABELS = {
  'jewel-2': '2-Panel CD Jewel Case',
  'jewel-4': '4-Panel CD Jewel Case',
  'jewel-6': '6-Panel Roll-Fold CD Jewel Case',
  'usb-case': 'USB Presentation Case',
  'greeting-card': '5" × 7" Greeting Card',
  brochure: '8.5" × 11" Tri-Fold Brochure',
  'business-card': '2" × 3.5" Horizontal Business Card',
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
  'greeting-card': [
    { key: 'cardFront', name: 'Front Cover (5"×7")', hint: 'Outside right half' },
    { key: 'cardBack', name: 'Back Cover (5"×7")', hint: 'Outside left half' },
    { key: 'cardInLeft', name: 'Inside Left (5"×7")', hint: 'Inside spread left' },
    { key: 'cardInRight', name: 'Inside Right (5"×7")', hint: 'Inside spread right / CD side' },
    { key: 'discFace', name: 'Inside CD Disc Face', hint: 'Optional 120mm CD inside card' },
  ],
  brochure: [
    { key: 'broOutRight', name: 'Front Cover (Outside Right)', hint: '3.67" × 8.5" panel' },
    { key: 'broOutCenter', name: 'Back Panel (Outside Center)', hint: '3.67" × 8.5" panel' },
    { key: 'broOutLeft', name: 'Inside Flap (Outside Left)', hint: '3.67" × 8.5" panel' },
    { key: 'broInLeft', name: 'Inside Left (Panel 1)', hint: '3.67" × 8.5" panel' },
    { key: 'broInCenter', name: 'Inside Center (Panel 2)', hint: '3.67" × 8.5" panel' },
    { key: 'broInRight', name: 'Inside Right (Panel 3)', hint: '3.67" × 8.5" panel' },
  ],
  'business-card': [
    { key: 'bizFront', name: 'Business Card Front', hint: '3.5" × 2" horizontal' },
    { key: 'bizBack', name: 'Business Card Back', hint: '3.5" × 2" horizontal' },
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
  paperFinish: 'matte',
  showGreetingDisc: true,
  backdrop: 'dark',
  textures: { ...defaultTextures },
  rawSources: {}, // slotKey -> HTMLImageElement (original uncropped upload for non-destructive Adjust/Crop)
  cropParams: {}, // slotKey -> { zoom, panX, panY, rotate, bg }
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

// --- Render an uploaded file into a slot using exact aspect-ratio cover-crop (zero stretching!) ---
async function applyUploadedFileToSlot(slotKey, file) {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImageFromUrl(rawUrl);
  state.rawSources[slotKey] = img;
  // For Inside Tray Card, auto-center slightly onto the CD hub (+3.5% X) by default!
  const params = defaultCropParams();
  if (slotKey === 'trayInside') {
    params.panX = 0.48 / 13.66; // aligns image center to the CD hub!
    params.zoom = 1.07; // slight extra zoom so left edge stays 100% covered when shifted right
  }
  state.cropParams[slotKey] = params;
  const croppedUrl = renderCroppedDataUrl(img, slotKey, params);
  state.textures[slotKey] = croppedUrl;
  state.customUploaded[slotKey] = file.name;
  studio.setTexture(slotKey, croppedUrl);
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

  // Smart Spread Auto-Slicer for 4-panel, 6-panel, Greeting Card (2-panel), and Tri-Fold Brochure (3-panel)
  const spreadDefs = {
    'jewel-4': {
      count: 2,
      outKeys: ['bookletBack', 'front'],
      inKeys: ['insideFront', 'insideBack'],
      outHint: 'Slices into Back (F1) + Front (F2)',
      inHint: 'Slices into Inside Left + Right',
    },
    'jewel-6': {
      count: 3,
      outKeys: ['rollFlapOut', 'bookletBack', 'front'],
      inKeys: ['insideFront', 'insideBack', 'rollFlapIn'],
      outHint: 'Slices into F1 + F2 + F3',
      inHint: 'Slices into I1 + I2 + I3',
    },
    'greeting-card': {
      count: 2,
      outKeys: ['cardBack', 'cardFront'],
      inKeys: ['cardInLeft', 'cardInRight'],
      outHint: 'Slices 10"×7" Outside into Back + Front',
      inHint: 'Slices 10"×7" Inside into Left + Right',
    },
    brochure: {
      count: 3,
      outKeys: ['broOutLeft', 'broOutCenter', 'broOutRight'],
      inKeys: ['broInLeft', 'broInCenter', 'broInRight'],
      outHint: 'Slices 11"×8.5" Front into Flap + Back + Cover',
      inHint: 'Slices 11"×8.5" Back into Inside 1 + 2 + 3',
    },
  };

  if (spreadDefs[state.config]) {
    const { count, outKeys, inKeys, outHint, inHint } = spreadDefs[state.config];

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
        for (let idx = 0; idx < targetKeys.length; idx++) {
          const k = targetKeys[idx];
          const sliceImg = await loadImageFromUrl(slices[idx]);
          state.rawSources[k] = sliceImg;
          state.cropParams[k] = defaultCropParams();
          const url = renderCroppedDataUrl(sliceImg, k, state.cropParams[k]);
          state.textures[k] = url;
          state.customUploaded[k] = file.name;
          studio.setTexture(k, url);
        }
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

    spreadWrap.appendChild(makeSpreadBtn(`Auto-Split Outside Spread (${count} panels)`, outHint, outKeys));
    spreadWrap.appendChild(makeSpreadBtn(`Auto-Split Inside Spread (${count} panels)`, inHint, inKeys));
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
      ${uploadedName ? '<button class="slot-adjust" title="Adjust crop, zoom & alignment">Adjust</button><button class="slot-reset" title="Reset to default">&times;</button>' : ''}
      <input type="file" accept="image/*" />
    `;
    const input = slot.querySelector('input');
    const resetBtn = slot.querySelector('.slot-reset');
    const adjustBtn = slot.querySelector('.slot-adjust');

    slot.onclick = (e) => {
      if (e.target === resetBtn || e.target === adjustBtn) return;
      input.click();
    };

    if (adjustBtn) {
      adjustBtn.onclick = (e) => {
        e.stopPropagation();
        openCropModal(s.key, s.name);
      };
    }

    if (resetBtn) {
      resetBtn.onclick = (e) => {
        e.stopPropagation();
        delete state.customUploaded[s.key];
        delete state.rawSources[s.key];
        delete state.cropParams[s.key];
        const freshDefaults = buildDefaultTextures(state.brand);
        state.textures[s.key] = freshDefaults[s.key];
        studio.setTexture(s.key, state.textures[s.key]);
        renderUploadSlots();
      };
    }

    const handleFile = async (file) => {
      await applyUploadedFileToSlot(s.key, file);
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
  const isJewel = state.config.startsWith('jewel-');
  const isUsb = state.config === 'usb-case';
  const isGreeting = state.config === 'greeting-card';
  const isBrochure = state.config === 'brochure';
  const isBiz = state.config === 'business-card';
  const isPrint = isGreeting || isBrochure || isBiz;

  document.getElementById('sidebar-brand').textContent = state.brand;
  document.getElementById('stage-brand').innerHTML = `${state.brand} &bull; 3D PROOF`;
  document.getElementById('stage-title').textContent = state.projectTitle || 'UNTITLED PROJECT';
  document.getElementById('stage-sub').innerHTML = `${state.artistName || 'Client'} &bull; ${CONFIG_LABELS[state.config]}`;

  document.getElementById('jewel-custom-opts').classList.toggle('hidden', !isJewel);
  document.getElementById('usb-custom-opts').classList.toggle('hidden', !isUsb);
  document.getElementById('print-custom-opts').classList.toggle('hidden', !isPrint);
  document.getElementById('greeting-disc-opt').classList.toggle('hidden', !isGreeting);

  // HUD mode buttons
  document.getElementById('btn-mode-case').classList.toggle('hidden', !isJewel);
  document.getElementById('btn-mode-booklet').classList.toggle('hidden', !isJewel);
  document.getElementById('mode-divider').classList.toggle('hidden', !isJewel);

  // Show fold controls for Brochure directly; show case/card controls otherwise
  if (isBrochure) {
    document.getElementById('case-controls').classList.add('hidden');
    document.getElementById('booklet-controls').classList.remove('hidden');
  } else if (!isJewel || studio.viewMode === 'case') {
    document.getElementById('case-controls').classList.remove('hidden');
    document.getElementById('booklet-controls').classList.add('hidden');
  }

  // Spine & Lid / Lift buttons per mode
  document.getElementById('btn-spine-l').classList.toggle('hidden', isGreeting || isBiz);
  document.getElementById('btn-spine-r').classList.toggle('hidden', !isJewel);
  document.getElementById('btn-lid').classList.toggle('hidden', isBiz);
  document.getElementById('btn-lid').textContent = studio.lidOpen
    ? (isGreeting ? 'Close Card' : 'Close Lid')
    : (isGreeting ? 'Open Card' : 'Open Lid');
  document.getElementById('btn-lift').classList.toggle('hidden', isBiz || (isGreeting && !state.showGreetingDisc));
  document.getElementById('btn-lift').textContent = studio.mediaLifted
    ? (isUsb ? 'Seat USB' : 'Seat CD')
    : (isUsb ? 'Lift USB' : 'Lift CD');
  document.getElementById('btn-spin').classList.toggle('hidden', isGreeting && !state.showGreetingDisc);
  document.getElementById('btn-spin').textContent = isUsb ? 'Spin USB' : (isBiz ? 'Spin Card' : 'Spin CD');

  renderUploadSlots();
  populateAdvSlotSelect();
}

// --- Config Buttons ---
document.querySelectorAll('#config-grid .config-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('#config-grid .config-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.config = btn.dataset.cfg;
    studio.setConfig(state.config);
    // =========================================================================
// ADVANCED IMAGE CROP & ALIGNMENT MODAL
// =========================================================================
const cropModal = document.getElementById('crop-modal');
const cropCanvas = document.getElementById('crop-canvas');
const cropCtx = cropCanvas.getContext('2d');
const slZoom = document.getElementById('crop-zoom');
const slX = document.getElementById('crop-x');
const slY = document.getElementById('crop-y');
const slRot = document.getElementById('crop-rot');
const valZoom = document.getElementById('crop-zoom-val');
const valX = document.getElementById('crop-x-val');
const valY = document.getElementById('crop-y-val');
const valRot = document.getElementById('crop-rot-val');
const btnSnapHub = document.getElementById('btn-crop-center-hub');

let activeCropKey = null;
let draftCrop = null;
let isDraggingCrop = false;
let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

function openCropModal(slotKey, slotName) {
  const img = state.rawSources[slotKey];
  if (!img) return;
  activeCropKey = slotKey;
  draftCrop = { ...(state.cropParams[slotKey] || defaultCropParams()) };

  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024, guide: 'safe' };
  // Size preview canvas cleanly to fit inside 560x350 box while keeping exact aspect ratio
  const scale = Math.min(560 / spec.w, 345 / spec.h);
  cropCanvas.width = Math.max(120, Math.round(spec.w * scale));
  cropCanvas.height = Math.max(120, Math.round(spec.h * scale));

  document.getElementById('crop-title').textContent = `Adjust & Crop — ${slotName}`;
  btnSnapHub.classList.toggle('hidden', slotKey !== 'trayInside');

  syncCropSliders();
  renderCropPreview();
  cropModal.classList.remove('hidden');
}

function syncCropSliders() {
  slZoom.value = Math.round(draftCrop.zoom * 100);
  slX.value = +(draftCrop.panX * 100).toFixed(1);
  slY.value = +(draftCrop.panY * 100).toFixed(1);
  slRot.value = Math.round(draftCrop.rotate);
  valZoom.textContent = `${slZoom.value}%`;
  valX.textContent = `${slX.value}%`;
  valY.textContent = `${slY.value}%`;
  valRot.textContent = `${slRot.value}°`;
}

function renderCropPreview() {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  const spec = SLOT_SPECS[activeCropKey] || { guide: 'safe' };
  drawTransformedImage(cropCtx, state.rawSources[activeCropKey], cropCanvas.width, cropCanvas.height, draftCrop);
  drawAlignmentGuides(cropCtx, cropCanvas.width, cropCanvas.height, spec.guide);
}

slZoom.oninput = () => { draftCrop.zoom = Number(slZoom.value) / 100; valZoom.textContent = `${slZoom.value}%`; renderCropPreview(); };
slX.oninput = () => { draftCrop.panX = Number(slX.value) / 100; valX.textContent = `${slX.value}%`; renderCropPreview(); };
slY.oninput = () => { draftCrop.panY = Number(slY.value) / 100; valY.textContent = `${slY.value}%`; renderCropPreview(); };
slRot.oninput = () => { draftCrop.rotate = Number(slRot.value); valRot.textContent = `${slRot.value}°`; renderCropPreview(); };

cropCanvas.addEventListener('pointerdown', (e) => {
  isDraggingCrop = true;
  cropCanvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, panX: draftCrop.panX, panY: draftCrop.panY };
});
cropCanvas.addEventListener('pointermove', (e) => {
  if (!isDraggingCrop) return;
  const rect = cropCanvas.getBoundingClientRect();
  const dx = (e.clientX - dragStart.x) / rect.width;
  const dy = (e.clientY - dragStart.y) / rect.height;
  draftCrop.panX = Math.max(-0.5, Math.min(0.5, dragStart.panX + dx));
  draftCrop.panY = Math.max(-0.5, Math.min(0.5, dragStart.panY + dy));
  syncCropSliders();
  renderCropPreview();
});
cropCanvas.addEventListener('pointerup', () => { isDraggingCrop = false; });
cropCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  draftCrop.zoom = Math.max(0.5, Math.min(3.0, draftCrop.zoom + delta));
  syncCropSliders();
  renderCropPreview();
}, { passive: false });

document.getElementById('btn-crop-rot-l').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate - 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-rot-r').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate + 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
btnSnapHub.onclick = () => {
  draftCrop.panX = 0.48 / 13.66;
  draftCrop.panY = 0;
  if (draftCrop.zoom < 1.07) draftCrop.zoom = 1.07;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-reset').onclick = () => {
  draftCrop = defaultCropParams();
  syncCropSliders();
  renderCropPreview();
};

function closeCropModal() {
  cropModal.classList.add('hidden');
  activeCropKey = null;
}
document.getElementById('btn-crop-close-x').onclick = closeCropModal;
cropModal.onclick = (e) => { if (e.target === cropModal) closeCropModal(); };

document.getElementById('btn-crop-apply').onclick = () => {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  state.cropParams[activeCropKey] = { ...draftCrop };
  const croppedUrl = renderCroppedDataUrl(state.rawSources[activeCropKey], activeCropKey, draftCrop);
  state.textures[activeCropKey] = croppedUrl;
  studio.setTexture(activeCropKey, croppedUrl);
  renderUploadSlots();
  closeCropModal();
  syncAdvDrawerValues();
  showToast('Crop & alignment applied!');
};

// =========================================================================
// FLOATING LIVE 3D ADVANCED PANEL ADJUSTER (Real-Time on the 3D Case!)
// =========================================================================
const advDrawer = document.getElementById('adv-drawer');
const btnToggleAdv = document.getElementById('btn-toggle-adv');
const advSelect = document.getElementById('adv-slot-select');
const advSlidersWrap = document.getElementById('adv-sliders-wrap');
const advEmptyMsg = document.getElementById('adv-empty-msg');

const advZoom = document.getElementById('adv-zoom');
const advX = document.getElementById('adv-x');
const advY = document.getElementById('adv-y');
const advSX = document.getElementById('adv-sx');
const advSY = document.getElementById('adv-sy');
const advRot = document.getElementById('adv-rot');

function populateAdvSlotSelect() {
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const prev = advSelect.value;
  advSelect.innerHTML = '';
  for (const s of slots) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = state.customUploaded[s.key] ? `${s.name} (Uploaded)` : s.name;
    advSelect.appendChild(opt);
  }
  if (slots.some((s) => s.key === prev)) {
    advSelect.value = prev;
  } else if (slots.some((s) => s.key === 'trayInside')) {
    advSelect.value = 'trayInside';
  }
  syncAdvDrawerValues();
}

function syncAdvDrawerValues() {
  const key = advSelect.value;
  const hasRaw = Boolean(state.rawSources[key]);
  advSlidersWrap.classList.toggle('hidden', !hasRaw);
  advEmptyMsg.classList.toggle('hidden', hasRaw);
  if (!hasRaw) return;

  const p = state.cropParams[key] || defaultCropParams();
  advZoom.value = Math.round((p.zoom || 1) * 100);
  advX.value = +((p.panX || 0) * 100).toFixed(2);
  advY.value = +((p.panY || 0) * 100).toFixed(2);
  advSX.value = Math.round((p.scaleX || 1) * 100);
  advSY.value = Math.round((p.scaleY || 1) * 100);
  advRot.value = Math.round(p.rotate || 0);

  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;
}

let liveRenderTimer = null;
function applyAdvLive() {
  const key = advSelect.value;
  const img = state.rawSources[key];
  if (!img) return;
  const p = {
    ...(state.cropParams[key] || defaultCropParams()),
    zoom: Number(advZoom.value) / 100,
    panX: Number(advX.value) / 100,
    panY: Number(advY.value) / 100,
    scaleX: Number(advSX.value) / 100,
    scaleY: Number(advSY.value) / 100,
    rotate: Number(advRot.value),
  };
  state.cropParams[key] = p;
  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;

  // Throttle canvas re-encode to ~20fps while dragging so 3D viewport stays silky smooth
  clearTimeout(liveRenderTimer);
  liveRenderTimer = setTimeout(() => {
    const url = renderCroppedDataUrl(img, key, p);
    state.textures[key] = url;
    studio.setTexture(key, url);
  }, 45);
}

for (const el of [advZoom, advX, advY, advSX, advSY, advRot]) {
  el.oninput = applyAdvLive;
}

function nudgeAdv(dx, dy) {
  advX.value = Math.max(-45, Math.min(45, Number(advX.value) + dx));
  advY.value = Math.max(-45, Math.min(45, Number(advY.value) + dy));
  applyAdvLive();
}
document.getElementById('adv-nudge-l').onclick = () => nudgeAdv(-0.5, 0);
document.getElementById('adv-nudge-r').onclick = () => nudgeAdv(0.5, 0);
document.getElementById('adv-nudge-u').onclick = () => nudgeAdv(0, -0.5);
document.getElementById('adv-nudge-d').onclick = () => nudgeAdv(0, 0.5);

document.getElementById('adv-reset').onclick = () => {
  const key = advSelect.value;
  if (!state.rawSources[key]) return;
  state.cropParams[key] = defaultCropParams();
  syncAdvDrawerValues();
  applyAdvLive();
};

document.getElementById('adv-open-2d').onclick = () => {
  const key = advSelect.value;
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const found = slots.find((s) => s.key === key);
  openCropModal(key, found ? found.name : key);
};

advSelect.onchange = syncAdvDrawerValues;

btnToggleAdv.onclick = () => {
  const isOpen = advDrawer.classList.toggle('hidden') === false;
  btnToggleAdv.classList.toggle('active', isOpen);
  if (isOpen) populateAdvSlotSelect();
};
document.getElementById('btn-adv-close').onclick = () => {
  advDrawer.classList.add('hidden');
  btnToggleAdv.classList.remove('active');
};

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
  // =========================================================================
// ADVANCED IMAGE CROP & ALIGNMENT MODAL
// =========================================================================
const cropModal = document.getElementById('crop-modal');
const cropCanvas = document.getElementById('crop-canvas');
const cropCtx = cropCanvas.getContext('2d');
const slZoom = document.getElementById('crop-zoom');
const slX = document.getElementById('crop-x');
const slY = document.getElementById('crop-y');
const slRot = document.getElementById('crop-rot');
const valZoom = document.getElementById('crop-zoom-val');
const valX = document.getElementById('crop-x-val');
const valY = document.getElementById('crop-y-val');
const valRot = document.getElementById('crop-rot-val');
const btnSnapHub = document.getElementById('btn-crop-center-hub');

let activeCropKey = null;
let draftCrop = null;
let isDraggingCrop = false;
let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

function openCropModal(slotKey, slotName) {
  const img = state.rawSources[slotKey];
  if (!img) return;
  activeCropKey = slotKey;
  draftCrop = { ...(state.cropParams[slotKey] || defaultCropParams()) };

  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024, guide: 'safe' };
  // Size preview canvas cleanly to fit inside 560x350 box while keeping exact aspect ratio
  const scale = Math.min(560 / spec.w, 345 / spec.h);
  cropCanvas.width = Math.max(120, Math.round(spec.w * scale));
  cropCanvas.height = Math.max(120, Math.round(spec.h * scale));

  document.getElementById('crop-title').textContent = `Adjust & Crop — ${slotName}`;
  btnSnapHub.classList.toggle('hidden', slotKey !== 'trayInside');

  syncCropSliders();
  renderCropPreview();
  cropModal.classList.remove('hidden');
}

function syncCropSliders() {
  slZoom.value = Math.round(draftCrop.zoom * 100);
  slX.value = +(draftCrop.panX * 100).toFixed(1);
  slY.value = +(draftCrop.panY * 100).toFixed(1);
  slRot.value = Math.round(draftCrop.rotate);
  valZoom.textContent = `${slZoom.value}%`;
  valX.textContent = `${slX.value}%`;
  valY.textContent = `${slY.value}%`;
  valRot.textContent = `${slRot.value}°`;
}

function renderCropPreview() {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  const spec = SLOT_SPECS[activeCropKey] || { guide: 'safe' };
  drawTransformedImage(cropCtx, state.rawSources[activeCropKey], cropCanvas.width, cropCanvas.height, draftCrop);
  drawAlignmentGuides(cropCtx, cropCanvas.width, cropCanvas.height, spec.guide);
}

slZoom.oninput = () => { draftCrop.zoom = Number(slZoom.value) / 100; valZoom.textContent = `${slZoom.value}%`; renderCropPreview(); };
slX.oninput = () => { draftCrop.panX = Number(slX.value) / 100; valX.textContent = `${slX.value}%`; renderCropPreview(); };
slY.oninput = () => { draftCrop.panY = Number(slY.value) / 100; valY.textContent = `${slY.value}%`; renderCropPreview(); };
slRot.oninput = () => { draftCrop.rotate = Number(slRot.value); valRot.textContent = `${slRot.value}°`; renderCropPreview(); };

cropCanvas.addEventListener('pointerdown', (e) => {
  isDraggingCrop = true;
  cropCanvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, panX: draftCrop.panX, panY: draftCrop.panY };
});
cropCanvas.addEventListener('pointermove', (e) => {
  if (!isDraggingCrop) return;
  const rect = cropCanvas.getBoundingClientRect();
  const dx = (e.clientX - dragStart.x) / rect.width;
  const dy = (e.clientY - dragStart.y) / rect.height;
  draftCrop.panX = Math.max(-0.5, Math.min(0.5, dragStart.panX + dx));
  draftCrop.panY = Math.max(-0.5, Math.min(0.5, dragStart.panY + dy));
  syncCropSliders();
  renderCropPreview();
});
cropCanvas.addEventListener('pointerup', () => { isDraggingCrop = false; });
cropCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  draftCrop.zoom = Math.max(0.5, Math.min(3.0, draftCrop.zoom + delta));
  syncCropSliders();
  renderCropPreview();
}, { passive: false });

document.getElementById('btn-crop-rot-l').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate - 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-rot-r').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate + 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
btnSnapHub.onclick = () => {
  draftCrop.panX = 0.48 / 13.66;
  draftCrop.panY = 0;
  if (draftCrop.zoom < 1.07) draftCrop.zoom = 1.07;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-reset').onclick = () => {
  draftCrop = defaultCropParams();
  syncCropSliders();
  renderCropPreview();
};

function closeCropModal() {
  cropModal.classList.add('hidden');
  activeCropKey = null;
}
document.getElementById('btn-crop-close-x').onclick = closeCropModal;
cropModal.onclick = (e) => { if (e.target === cropModal) closeCropModal(); };

document.getElementById('btn-crop-apply').onclick = () => {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  state.cropParams[activeCropKey] = { ...draftCrop };
  const croppedUrl = renderCroppedDataUrl(state.rawSources[activeCropKey], activeCropKey, draftCrop);
  state.textures[activeCropKey] = croppedUrl;
  studio.setTexture(activeCropKey, croppedUrl);
  renderUploadSlots();
  closeCropModal();
  syncAdvDrawerValues();
  showToast('Crop & alignment applied!');
};

// =========================================================================
// FLOATING LIVE 3D ADVANCED PANEL ADJUSTER (Real-Time on the 3D Case!)
// =========================================================================
const advDrawer = document.getElementById('adv-drawer');
const btnToggleAdv = document.getElementById('btn-toggle-adv');
const advSelect = document.getElementById('adv-slot-select');
const advSlidersWrap = document.getElementById('adv-sliders-wrap');
const advEmptyMsg = document.getElementById('adv-empty-msg');

const advZoom = document.getElementById('adv-zoom');
const advX = document.getElementById('adv-x');
const advY = document.getElementById('adv-y');
const advSX = document.getElementById('adv-sx');
const advSY = document.getElementById('adv-sy');
const advRot = document.getElementById('adv-rot');

function populateAdvSlotSelect() {
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const prev = advSelect.value;
  advSelect.innerHTML = '';
  for (const s of slots) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = state.customUploaded[s.key] ? `${s.name} (Uploaded)` : s.name;
    advSelect.appendChild(opt);
  }
  if (slots.some((s) => s.key === prev)) {
    advSelect.value = prev;
  } else if (slots.some((s) => s.key === 'trayInside')) {
    advSelect.value = 'trayInside';
  }
  syncAdvDrawerValues();
}

function syncAdvDrawerValues() {
  const key = advSelect.value;
  const hasRaw = Boolean(state.rawSources[key]);
  advSlidersWrap.classList.toggle('hidden', !hasRaw);
  advEmptyMsg.classList.toggle('hidden', hasRaw);
  if (!hasRaw) return;

  const p = state.cropParams[key] || defaultCropParams();
  advZoom.value = Math.round((p.zoom || 1) * 100);
  advX.value = +((p.panX || 0) * 100).toFixed(2);
  advY.value = +((p.panY || 0) * 100).toFixed(2);
  advSX.value = Math.round((p.scaleX || 1) * 100);
  advSY.value = Math.round((p.scaleY || 1) * 100);
  advRot.value = Math.round(p.rotate || 0);

  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;
}

let liveRenderTimer = null;
function applyAdvLive() {
  const key = advSelect.value;
  const img = state.rawSources[key];
  if (!img) return;
  const p = {
    ...(state.cropParams[key] || defaultCropParams()),
    zoom: Number(advZoom.value) / 100,
    panX: Number(advX.value) / 100,
    panY: Number(advY.value) / 100,
    scaleX: Number(advSX.value) / 100,
    scaleY: Number(advSY.value) / 100,
    rotate: Number(advRot.value),
  };
  state.cropParams[key] = p;
  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;

  // Throttle canvas re-encode to ~20fps while dragging so 3D viewport stays silky smooth
  clearTimeout(liveRenderTimer);
  liveRenderTimer = setTimeout(() => {
    const url = renderCroppedDataUrl(img, key, p);
    state.textures[key] = url;
    studio.setTexture(key, url);
  }, 45);
}

for (const el of [advZoom, advX, advY, advSX, advSY, advRot]) {
  el.oninput = applyAdvLive;
}

function nudgeAdv(dx, dy) {
  advX.value = Math.max(-45, Math.min(45, Number(advX.value) + dx));
  advY.value = Math.max(-45, Math.min(45, Number(advY.value) + dy));
  applyAdvLive();
}
document.getElementById('adv-nudge-l').onclick = () => nudgeAdv(-0.5, 0);
document.getElementById('adv-nudge-r').onclick = () => nudgeAdv(0.5, 0);
document.getElementById('adv-nudge-u').onclick = () => nudgeAdv(0, -0.5);
document.getElementById('adv-nudge-d').onclick = () => nudgeAdv(0, 0.5);

document.getElementById('adv-reset').onclick = () => {
  const key = advSelect.value;
  if (!state.rawSources[key]) return;
  state.cropParams[key] = defaultCropParams();
  syncAdvDrawerValues();
  applyAdvLive();
};

document.getElementById('adv-open-2d').onclick = () => {
  const key = advSelect.value;
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const found = slots.find((s) => s.key === key);
  openCropModal(key, found ? found.name : key);
};

advSelect.onchange = syncAdvDrawerValues;

btnToggleAdv.onclick = () => {
  const isOpen = advDrawer.classList.toggle('hidden') === false;
  btnToggleAdv.classList.toggle('active', isOpen);
  if (isOpen) populateAdvSlotSelect();
};
document.getElementById('btn-adv-close').onclick = () => {
  advDrawer.classList.add('hidden');
  btnToggleAdv.classList.remove('active');
};

syncUI();
};
document.getElementById('inp-title').oninput = (e) => {
  state.projectTitle = e.target.value;
  // =========================================================================
// ADVANCED IMAGE CROP & ALIGNMENT MODAL
// =========================================================================
const cropModal = document.getElementById('crop-modal');
const cropCanvas = document.getElementById('crop-canvas');
const cropCtx = cropCanvas.getContext('2d');
const slZoom = document.getElementById('crop-zoom');
const slX = document.getElementById('crop-x');
const slY = document.getElementById('crop-y');
const slRot = document.getElementById('crop-rot');
const valZoom = document.getElementById('crop-zoom-val');
const valX = document.getElementById('crop-x-val');
const valY = document.getElementById('crop-y-val');
const valRot = document.getElementById('crop-rot-val');
const btnSnapHub = document.getElementById('btn-crop-center-hub');

let activeCropKey = null;
let draftCrop = null;
let isDraggingCrop = false;
let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

function openCropModal(slotKey, slotName) {
  const img = state.rawSources[slotKey];
  if (!img) return;
  activeCropKey = slotKey;
  draftCrop = { ...(state.cropParams[slotKey] || defaultCropParams()) };

  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024, guide: 'safe' };
  // Size preview canvas cleanly to fit inside 560x350 box while keeping exact aspect ratio
  const scale = Math.min(560 / spec.w, 345 / spec.h);
  cropCanvas.width = Math.max(120, Math.round(spec.w * scale));
  cropCanvas.height = Math.max(120, Math.round(spec.h * scale));

  document.getElementById('crop-title').textContent = `Adjust & Crop — ${slotName}`;
  btnSnapHub.classList.toggle('hidden', slotKey !== 'trayInside');

  syncCropSliders();
  renderCropPreview();
  cropModal.classList.remove('hidden');
}

function syncCropSliders() {
  slZoom.value = Math.round(draftCrop.zoom * 100);
  slX.value = +(draftCrop.panX * 100).toFixed(1);
  slY.value = +(draftCrop.panY * 100).toFixed(1);
  slRot.value = Math.round(draftCrop.rotate);
  valZoom.textContent = `${slZoom.value}%`;
  valX.textContent = `${slX.value}%`;
  valY.textContent = `${slY.value}%`;
  valRot.textContent = `${slRot.value}°`;
}

function renderCropPreview() {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  const spec = SLOT_SPECS[activeCropKey] || { guide: 'safe' };
  drawTransformedImage(cropCtx, state.rawSources[activeCropKey], cropCanvas.width, cropCanvas.height, draftCrop);
  drawAlignmentGuides(cropCtx, cropCanvas.width, cropCanvas.height, spec.guide);
}

slZoom.oninput = () => { draftCrop.zoom = Number(slZoom.value) / 100; valZoom.textContent = `${slZoom.value}%`; renderCropPreview(); };
slX.oninput = () => { draftCrop.panX = Number(slX.value) / 100; valX.textContent = `${slX.value}%`; renderCropPreview(); };
slY.oninput = () => { draftCrop.panY = Number(slY.value) / 100; valY.textContent = `${slY.value}%`; renderCropPreview(); };
slRot.oninput = () => { draftCrop.rotate = Number(slRot.value); valRot.textContent = `${slRot.value}°`; renderCropPreview(); };

cropCanvas.addEventListener('pointerdown', (e) => {
  isDraggingCrop = true;
  cropCanvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, panX: draftCrop.panX, panY: draftCrop.panY };
});
cropCanvas.addEventListener('pointermove', (e) => {
  if (!isDraggingCrop) return;
  const rect = cropCanvas.getBoundingClientRect();
  const dx = (e.clientX - dragStart.x) / rect.width;
  const dy = (e.clientY - dragStart.y) / rect.height;
  draftCrop.panX = Math.max(-0.5, Math.min(0.5, dragStart.panX + dx));
  draftCrop.panY = Math.max(-0.5, Math.min(0.5, dragStart.panY + dy));
  syncCropSliders();
  renderCropPreview();
});
cropCanvas.addEventListener('pointerup', () => { isDraggingCrop = false; });
cropCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  draftCrop.zoom = Math.max(0.5, Math.min(3.0, draftCrop.zoom + delta));
  syncCropSliders();
  renderCropPreview();
}, { passive: false });

document.getElementById('btn-crop-rot-l').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate - 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-rot-r').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate + 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
btnSnapHub.onclick = () => {
  draftCrop.panX = 0.48 / 13.66;
  draftCrop.panY = 0;
  if (draftCrop.zoom < 1.07) draftCrop.zoom = 1.07;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-reset').onclick = () => {
  draftCrop = defaultCropParams();
  syncCropSliders();
  renderCropPreview();
};

function closeCropModal() {
  cropModal.classList.add('hidden');
  activeCropKey = null;
}
document.getElementById('btn-crop-close-x').onclick = closeCropModal;
cropModal.onclick = (e) => { if (e.target === cropModal) closeCropModal(); };

document.getElementById('btn-crop-apply').onclick = () => {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  state.cropParams[activeCropKey] = { ...draftCrop };
  const croppedUrl = renderCroppedDataUrl(state.rawSources[activeCropKey], activeCropKey, draftCrop);
  state.textures[activeCropKey] = croppedUrl;
  studio.setTexture(activeCropKey, croppedUrl);
  renderUploadSlots();
  closeCropModal();
  syncAdvDrawerValues();
  showToast('Crop & alignment applied!');
};

// =========================================================================
// FLOATING LIVE 3D ADVANCED PANEL ADJUSTER (Real-Time on the 3D Case!)
// =========================================================================
const advDrawer = document.getElementById('adv-drawer');
const btnToggleAdv = document.getElementById('btn-toggle-adv');
const advSelect = document.getElementById('adv-slot-select');
const advSlidersWrap = document.getElementById('adv-sliders-wrap');
const advEmptyMsg = document.getElementById('adv-empty-msg');

const advZoom = document.getElementById('adv-zoom');
const advX = document.getElementById('adv-x');
const advY = document.getElementById('adv-y');
const advSX = document.getElementById('adv-sx');
const advSY = document.getElementById('adv-sy');
const advRot = document.getElementById('adv-rot');

function populateAdvSlotSelect() {
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const prev = advSelect.value;
  advSelect.innerHTML = '';
  for (const s of slots) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = state.customUploaded[s.key] ? `${s.name} (Uploaded)` : s.name;
    advSelect.appendChild(opt);
  }
  if (slots.some((s) => s.key === prev)) {
    advSelect.value = prev;
  } else if (slots.some((s) => s.key === 'trayInside')) {
    advSelect.value = 'trayInside';
  }
  syncAdvDrawerValues();
}

function syncAdvDrawerValues() {
  const key = advSelect.value;
  const hasRaw = Boolean(state.rawSources[key]);
  advSlidersWrap.classList.toggle('hidden', !hasRaw);
  advEmptyMsg.classList.toggle('hidden', hasRaw);
  if (!hasRaw) return;

  const p = state.cropParams[key] || defaultCropParams();
  advZoom.value = Math.round((p.zoom || 1) * 100);
  advX.value = +((p.panX || 0) * 100).toFixed(2);
  advY.value = +((p.panY || 0) * 100).toFixed(2);
  advSX.value = Math.round((p.scaleX || 1) * 100);
  advSY.value = Math.round((p.scaleY || 1) * 100);
  advRot.value = Math.round(p.rotate || 0);

  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;
}

let liveRenderTimer = null;
function applyAdvLive() {
  const key = advSelect.value;
  const img = state.rawSources[key];
  if (!img) return;
  const p = {
    ...(state.cropParams[key] || defaultCropParams()),
    zoom: Number(advZoom.value) / 100,
    panX: Number(advX.value) / 100,
    panY: Number(advY.value) / 100,
    scaleX: Number(advSX.value) / 100,
    scaleY: Number(advSY.value) / 100,
    rotate: Number(advRot.value),
  };
  state.cropParams[key] = p;
  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;

  // Throttle canvas re-encode to ~20fps while dragging so 3D viewport stays silky smooth
  clearTimeout(liveRenderTimer);
  liveRenderTimer = setTimeout(() => {
    const url = renderCroppedDataUrl(img, key, p);
    state.textures[key] = url;
    studio.setTexture(key, url);
  }, 45);
}

for (const el of [advZoom, advX, advY, advSX, advSY, advRot]) {
  el.oninput = applyAdvLive;
}

function nudgeAdv(dx, dy) {
  advX.value = Math.max(-45, Math.min(45, Number(advX.value) + dx));
  advY.value = Math.max(-45, Math.min(45, Number(advY.value) + dy));
  applyAdvLive();
}
document.getElementById('adv-nudge-l').onclick = () => nudgeAdv(-0.5, 0);
document.getElementById('adv-nudge-r').onclick = () => nudgeAdv(0.5, 0);
document.getElementById('adv-nudge-u').onclick = () => nudgeAdv(0, -0.5);
document.getElementById('adv-nudge-d').onclick = () => nudgeAdv(0, 0.5);

document.getElementById('adv-reset').onclick = () => {
  const key = advSelect.value;
  if (!state.rawSources[key]) return;
  state.cropParams[key] = defaultCropParams();
  syncAdvDrawerValues();
  applyAdvLive();
};

document.getElementById('adv-open-2d').onclick = () => {
  const key = advSelect.value;
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const found = slots.find((s) => s.key === key);
  openCropModal(key, found ? found.name : key);
};

advSelect.onchange = syncAdvDrawerValues;

btnToggleAdv.onclick = () => {
  const isOpen = advDrawer.classList.toggle('hidden') === false;
  btnToggleAdv.classList.toggle('active', isOpen);
  if (isOpen) populateAdvSlotSelect();
};
document.getElementById('btn-adv-close').onclick = () => {
  advDrawer.classList.add('hidden');
  btnToggleAdv.classList.remove('active');
};

syncUI();
};
document.getElementById('inp-artist').oninput = (e) => {
  state.artistName = e.target.value;
  // =========================================================================
// ADVANCED IMAGE CROP & ALIGNMENT MODAL
// =========================================================================
const cropModal = document.getElementById('crop-modal');
const cropCanvas = document.getElementById('crop-canvas');
const cropCtx = cropCanvas.getContext('2d');
const slZoom = document.getElementById('crop-zoom');
const slX = document.getElementById('crop-x');
const slY = document.getElementById('crop-y');
const slRot = document.getElementById('crop-rot');
const valZoom = document.getElementById('crop-zoom-val');
const valX = document.getElementById('crop-x-val');
const valY = document.getElementById('crop-y-val');
const valRot = document.getElementById('crop-rot-val');
const btnSnapHub = document.getElementById('btn-crop-center-hub');

let activeCropKey = null;
let draftCrop = null;
let isDraggingCrop = false;
let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

function openCropModal(slotKey, slotName) {
  const img = state.rawSources[slotKey];
  if (!img) return;
  activeCropKey = slotKey;
  draftCrop = { ...(state.cropParams[slotKey] || defaultCropParams()) };

  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024, guide: 'safe' };
  // Size preview canvas cleanly to fit inside 560x350 box while keeping exact aspect ratio
  const scale = Math.min(560 / spec.w, 345 / spec.h);
  cropCanvas.width = Math.max(120, Math.round(spec.w * scale));
  cropCanvas.height = Math.max(120, Math.round(spec.h * scale));

  document.getElementById('crop-title').textContent = `Adjust & Crop — ${slotName}`;
  btnSnapHub.classList.toggle('hidden', slotKey !== 'trayInside');

  syncCropSliders();
  renderCropPreview();
  cropModal.classList.remove('hidden');
}

function syncCropSliders() {
  slZoom.value = Math.round(draftCrop.zoom * 100);
  slX.value = +(draftCrop.panX * 100).toFixed(1);
  slY.value = +(draftCrop.panY * 100).toFixed(1);
  slRot.value = Math.round(draftCrop.rotate);
  valZoom.textContent = `${slZoom.value}%`;
  valX.textContent = `${slX.value}%`;
  valY.textContent = `${slY.value}%`;
  valRot.textContent = `${slRot.value}°`;
}

function renderCropPreview() {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  const spec = SLOT_SPECS[activeCropKey] || { guide: 'safe' };
  drawTransformedImage(cropCtx, state.rawSources[activeCropKey], cropCanvas.width, cropCanvas.height, draftCrop);
  drawAlignmentGuides(cropCtx, cropCanvas.width, cropCanvas.height, spec.guide);
}

slZoom.oninput = () => { draftCrop.zoom = Number(slZoom.value) / 100; valZoom.textContent = `${slZoom.value}%`; renderCropPreview(); };
slX.oninput = () => { draftCrop.panX = Number(slX.value) / 100; valX.textContent = `${slX.value}%`; renderCropPreview(); };
slY.oninput = () => { draftCrop.panY = Number(slY.value) / 100; valY.textContent = `${slY.value}%`; renderCropPreview(); };
slRot.oninput = () => { draftCrop.rotate = Number(slRot.value); valRot.textContent = `${slRot.value}°`; renderCropPreview(); };

cropCanvas.addEventListener('pointerdown', (e) => {
  isDraggingCrop = true;
  cropCanvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, panX: draftCrop.panX, panY: draftCrop.panY };
});
cropCanvas.addEventListener('pointermove', (e) => {
  if (!isDraggingCrop) return;
  const rect = cropCanvas.getBoundingClientRect();
  const dx = (e.clientX - dragStart.x) / rect.width;
  const dy = (e.clientY - dragStart.y) / rect.height;
  draftCrop.panX = Math.max(-0.5, Math.min(0.5, dragStart.panX + dx));
  draftCrop.panY = Math.max(-0.5, Math.min(0.5, dragStart.panY + dy));
  syncCropSliders();
  renderCropPreview();
});
cropCanvas.addEventListener('pointerup', () => { isDraggingCrop = false; });
cropCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  draftCrop.zoom = Math.max(0.5, Math.min(3.0, draftCrop.zoom + delta));
  syncCropSliders();
  renderCropPreview();
}, { passive: false });

document.getElementById('btn-crop-rot-l').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate - 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-rot-r').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate + 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
btnSnapHub.onclick = () => {
  draftCrop.panX = 0.48 / 13.66;
  draftCrop.panY = 0;
  if (draftCrop.zoom < 1.07) draftCrop.zoom = 1.07;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-reset').onclick = () => {
  draftCrop = defaultCropParams();
  syncCropSliders();
  renderCropPreview();
};

function closeCropModal() {
  cropModal.classList.add('hidden');
  activeCropKey = null;
}
document.getElementById('btn-crop-close-x').onclick = closeCropModal;
cropModal.onclick = (e) => { if (e.target === cropModal) closeCropModal(); };

document.getElementById('btn-crop-apply').onclick = () => {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  state.cropParams[activeCropKey] = { ...draftCrop };
  const croppedUrl = renderCroppedDataUrl(state.rawSources[activeCropKey], activeCropKey, draftCrop);
  state.textures[activeCropKey] = croppedUrl;
  studio.setTexture(activeCropKey, croppedUrl);
  renderUploadSlots();
  closeCropModal();
  syncAdvDrawerValues();
  showToast('Crop & alignment applied!');
};

// =========================================================================
// FLOATING LIVE 3D ADVANCED PANEL ADJUSTER (Real-Time on the 3D Case!)
// =========================================================================
const advDrawer = document.getElementById('adv-drawer');
const btnToggleAdv = document.getElementById('btn-toggle-adv');
const advSelect = document.getElementById('adv-slot-select');
const advSlidersWrap = document.getElementById('adv-sliders-wrap');
const advEmptyMsg = document.getElementById('adv-empty-msg');

const advZoom = document.getElementById('adv-zoom');
const advX = document.getElementById('adv-x');
const advY = document.getElementById('adv-y');
const advSX = document.getElementById('adv-sx');
const advSY = document.getElementById('adv-sy');
const advRot = document.getElementById('adv-rot');

function populateAdvSlotSelect() {
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const prev = advSelect.value;
  advSelect.innerHTML = '';
  for (const s of slots) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = state.customUploaded[s.key] ? `${s.name} (Uploaded)` : s.name;
    advSelect.appendChild(opt);
  }
  if (slots.some((s) => s.key === prev)) {
    advSelect.value = prev;
  } else if (slots.some((s) => s.key === 'trayInside')) {
    advSelect.value = 'trayInside';
  }
  syncAdvDrawerValues();
}

function syncAdvDrawerValues() {
  const key = advSelect.value;
  const hasRaw = Boolean(state.rawSources[key]);
  advSlidersWrap.classList.toggle('hidden', !hasRaw);
  advEmptyMsg.classList.toggle('hidden', hasRaw);
  if (!hasRaw) return;

  const p = state.cropParams[key] || defaultCropParams();
  advZoom.value = Math.round((p.zoom || 1) * 100);
  advX.value = +((p.panX || 0) * 100).toFixed(2);
  advY.value = +((p.panY || 0) * 100).toFixed(2);
  advSX.value = Math.round((p.scaleX || 1) * 100);
  advSY.value = Math.round((p.scaleY || 1) * 100);
  advRot.value = Math.round(p.rotate || 0);

  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;
}

let liveRenderTimer = null;
function applyAdvLive() {
  const key = advSelect.value;
  const img = state.rawSources[key];
  if (!img) return;
  const p = {
    ...(state.cropParams[key] || defaultCropParams()),
    zoom: Number(advZoom.value) / 100,
    panX: Number(advX.value) / 100,
    panY: Number(advY.value) / 100,
    scaleX: Number(advSX.value) / 100,
    scaleY: Number(advSY.value) / 100,
    rotate: Number(advRot.value),
  };
  state.cropParams[key] = p;
  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;

  // Throttle canvas re-encode to ~20fps while dragging so 3D viewport stays silky smooth
  clearTimeout(liveRenderTimer);
  liveRenderTimer = setTimeout(() => {
    const url = renderCroppedDataUrl(img, key, p);
    state.textures[key] = url;
    studio.setTexture(key, url);
  }, 45);
}

for (const el of [advZoom, advX, advY, advSX, advSY, advRot]) {
  el.oninput = applyAdvLive;
}

function nudgeAdv(dx, dy) {
  advX.value = Math.max(-45, Math.min(45, Number(advX.value) + dx));
  advY.value = Math.max(-45, Math.min(45, Number(advY.value) + dy));
  applyAdvLive();
}
document.getElementById('adv-nudge-l').onclick = () => nudgeAdv(-0.5, 0);
document.getElementById('adv-nudge-r').onclick = () => nudgeAdv(0.5, 0);
document.getElementById('adv-nudge-u').onclick = () => nudgeAdv(0, -0.5);
document.getElementById('adv-nudge-d').onclick = () => nudgeAdv(0, 0.5);

document.getElementById('adv-reset').onclick = () => {
  const key = advSelect.value;
  if (!state.rawSources[key]) return;
  state.cropParams[key] = defaultCropParams();
  syncAdvDrawerValues();
  applyAdvLive();
};

document.getElementById('adv-open-2d').onclick = () => {
  const key = advSelect.value;
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const found = slots.find((s) => s.key === key);
  openCropModal(key, found ? found.name : key);
};

advSelect.onchange = syncAdvDrawerValues;

btnToggleAdv.onclick = () => {
  const isOpen = advDrawer.classList.toggle('hidden') === false;
  btnToggleAdv.classList.toggle('active', isOpen);
  if (isOpen) populateAdvSlotSelect();
};
document.getElementById('btn-adv-close').onclick = () => {
  advDrawer.classList.add('hidden');
  btnToggleAdv.classList.remove('active');
};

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
document.querySelectorAll('#paper-pills .pill').forEach((p) => {
  p.onclick = () => {
    document.querySelectorAll('#paper-pills .pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    state.paperFinish = p.dataset.paper;
    studio.setPaperFinish(state.paperFinish);
  };
});
document.querySelectorAll('#gdisc-pills .pill').forEach((p) => {
  p.onclick = () => {
    document.querySelectorAll('#gdisc-pills .pill').forEach((x) => x.classList.remove('active'));
    p.classList.add('active');
    state.showGreetingDisc = p.dataset.gdisc === 'yes';
    studio.setShowGreetingDisc(state.showGreetingDisc);
    // =========================================================================
// ADVANCED IMAGE CROP & ALIGNMENT MODAL
// =========================================================================
const cropModal = document.getElementById('crop-modal');
const cropCanvas = document.getElementById('crop-canvas');
const cropCtx = cropCanvas.getContext('2d');
const slZoom = document.getElementById('crop-zoom');
const slX = document.getElementById('crop-x');
const slY = document.getElementById('crop-y');
const slRot = document.getElementById('crop-rot');
const valZoom = document.getElementById('crop-zoom-val');
const valX = document.getElementById('crop-x-val');
const valY = document.getElementById('crop-y-val');
const valRot = document.getElementById('crop-rot-val');
const btnSnapHub = document.getElementById('btn-crop-center-hub');

let activeCropKey = null;
let draftCrop = null;
let isDraggingCrop = false;
let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

function openCropModal(slotKey, slotName) {
  const img = state.rawSources[slotKey];
  if (!img) return;
  activeCropKey = slotKey;
  draftCrop = { ...(state.cropParams[slotKey] || defaultCropParams()) };

  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024, guide: 'safe' };
  // Size preview canvas cleanly to fit inside 560x350 box while keeping exact aspect ratio
  const scale = Math.min(560 / spec.w, 345 / spec.h);
  cropCanvas.width = Math.max(120, Math.round(spec.w * scale));
  cropCanvas.height = Math.max(120, Math.round(spec.h * scale));

  document.getElementById('crop-title').textContent = `Adjust & Crop — ${slotName}`;
  btnSnapHub.classList.toggle('hidden', slotKey !== 'trayInside');

  syncCropSliders();
  renderCropPreview();
  cropModal.classList.remove('hidden');
}

function syncCropSliders() {
  slZoom.value = Math.round(draftCrop.zoom * 100);
  slX.value = +(draftCrop.panX * 100).toFixed(1);
  slY.value = +(draftCrop.panY * 100).toFixed(1);
  slRot.value = Math.round(draftCrop.rotate);
  valZoom.textContent = `${slZoom.value}%`;
  valX.textContent = `${slX.value}%`;
  valY.textContent = `${slY.value}%`;
  valRot.textContent = `${slRot.value}°`;
}

function renderCropPreview() {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  const spec = SLOT_SPECS[activeCropKey] || { guide: 'safe' };
  drawTransformedImage(cropCtx, state.rawSources[activeCropKey], cropCanvas.width, cropCanvas.height, draftCrop);
  drawAlignmentGuides(cropCtx, cropCanvas.width, cropCanvas.height, spec.guide);
}

slZoom.oninput = () => { draftCrop.zoom = Number(slZoom.value) / 100; valZoom.textContent = `${slZoom.value}%`; renderCropPreview(); };
slX.oninput = () => { draftCrop.panX = Number(slX.value) / 100; valX.textContent = `${slX.value}%`; renderCropPreview(); };
slY.oninput = () => { draftCrop.panY = Number(slY.value) / 100; valY.textContent = `${slY.value}%`; renderCropPreview(); };
slRot.oninput = () => { draftCrop.rotate = Number(slRot.value); valRot.textContent = `${slRot.value}°`; renderCropPreview(); };

cropCanvas.addEventListener('pointerdown', (e) => {
  isDraggingCrop = true;
  cropCanvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, panX: draftCrop.panX, panY: draftCrop.panY };
});
cropCanvas.addEventListener('pointermove', (e) => {
  if (!isDraggingCrop) return;
  const rect = cropCanvas.getBoundingClientRect();
  const dx = (e.clientX - dragStart.x) / rect.width;
  const dy = (e.clientY - dragStart.y) / rect.height;
  draftCrop.panX = Math.max(-0.5, Math.min(0.5, dragStart.panX + dx));
  draftCrop.panY = Math.max(-0.5, Math.min(0.5, dragStart.panY + dy));
  syncCropSliders();
  renderCropPreview();
});
cropCanvas.addEventListener('pointerup', () => { isDraggingCrop = false; });
cropCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  draftCrop.zoom = Math.max(0.5, Math.min(3.0, draftCrop.zoom + delta));
  syncCropSliders();
  renderCropPreview();
}, { passive: false });

document.getElementById('btn-crop-rot-l').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate - 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-rot-r').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate + 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
btnSnapHub.onclick = () => {
  draftCrop.panX = 0.48 / 13.66;
  draftCrop.panY = 0;
  if (draftCrop.zoom < 1.07) draftCrop.zoom = 1.07;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-reset').onclick = () => {
  draftCrop = defaultCropParams();
  syncCropSliders();
  renderCropPreview();
};

function closeCropModal() {
  cropModal.classList.add('hidden');
  activeCropKey = null;
}
document.getElementById('btn-crop-close-x').onclick = closeCropModal;
cropModal.onclick = (e) => { if (e.target === cropModal) closeCropModal(); };

document.getElementById('btn-crop-apply').onclick = () => {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  state.cropParams[activeCropKey] = { ...draftCrop };
  const croppedUrl = renderCroppedDataUrl(state.rawSources[activeCropKey], activeCropKey, draftCrop);
  state.textures[activeCropKey] = croppedUrl;
  studio.setTexture(activeCropKey, croppedUrl);
  renderUploadSlots();
  closeCropModal();
  syncAdvDrawerValues();
  showToast('Crop & alignment applied!');
};

// =========================================================================
// FLOATING LIVE 3D ADVANCED PANEL ADJUSTER (Real-Time on the 3D Case!)
// =========================================================================
const advDrawer = document.getElementById('adv-drawer');
const btnToggleAdv = document.getElementById('btn-toggle-adv');
const advSelect = document.getElementById('adv-slot-select');
const advSlidersWrap = document.getElementById('adv-sliders-wrap');
const advEmptyMsg = document.getElementById('adv-empty-msg');

const advZoom = document.getElementById('adv-zoom');
const advX = document.getElementById('adv-x');
const advY = document.getElementById('adv-y');
const advSX = document.getElementById('adv-sx');
const advSY = document.getElementById('adv-sy');
const advRot = document.getElementById('adv-rot');

function populateAdvSlotSelect() {
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const prev = advSelect.value;
  advSelect.innerHTML = '';
  for (const s of slots) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = state.customUploaded[s.key] ? `${s.name} (Uploaded)` : s.name;
    advSelect.appendChild(opt);
  }
  if (slots.some((s) => s.key === prev)) {
    advSelect.value = prev;
  } else if (slots.some((s) => s.key === 'trayInside')) {
    advSelect.value = 'trayInside';
  }
  syncAdvDrawerValues();
}

function syncAdvDrawerValues() {
  const key = advSelect.value;
  const hasRaw = Boolean(state.rawSources[key]);
  advSlidersWrap.classList.toggle('hidden', !hasRaw);
  advEmptyMsg.classList.toggle('hidden', hasRaw);
  if (!hasRaw) return;

  const p = state.cropParams[key] || defaultCropParams();
  advZoom.value = Math.round((p.zoom || 1) * 100);
  advX.value = +((p.panX || 0) * 100).toFixed(2);
  advY.value = +((p.panY || 0) * 100).toFixed(2);
  advSX.value = Math.round((p.scaleX || 1) * 100);
  advSY.value = Math.round((p.scaleY || 1) * 100);
  advRot.value = Math.round(p.rotate || 0);

  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;
}

let liveRenderTimer = null;
function applyAdvLive() {
  const key = advSelect.value;
  const img = state.rawSources[key];
  if (!img) return;
  const p = {
    ...(state.cropParams[key] || defaultCropParams()),
    zoom: Number(advZoom.value) / 100,
    panX: Number(advX.value) / 100,
    panY: Number(advY.value) / 100,
    scaleX: Number(advSX.value) / 100,
    scaleY: Number(advSY.value) / 100,
    rotate: Number(advRot.value),
  };
  state.cropParams[key] = p;
  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;

  // Throttle canvas re-encode to ~20fps while dragging so 3D viewport stays silky smooth
  clearTimeout(liveRenderTimer);
  liveRenderTimer = setTimeout(() => {
    const url = renderCroppedDataUrl(img, key, p);
    state.textures[key] = url;
    studio.setTexture(key, url);
  }, 45);
}

for (const el of [advZoom, advX, advY, advSX, advSY, advRot]) {
  el.oninput = applyAdvLive;
}

function nudgeAdv(dx, dy) {
  advX.value = Math.max(-45, Math.min(45, Number(advX.value) + dx));
  advY.value = Math.max(-45, Math.min(45, Number(advY.value) + dy));
  applyAdvLive();
}
document.getElementById('adv-nudge-l').onclick = () => nudgeAdv(-0.5, 0);
document.getElementById('adv-nudge-r').onclick = () => nudgeAdv(0.5, 0);
document.getElementById('adv-nudge-u').onclick = () => nudgeAdv(0, -0.5);
document.getElementById('adv-nudge-d').onclick = () => nudgeAdv(0, 0.5);

document.getElementById('adv-reset').onclick = () => {
  const key = advSelect.value;
  if (!state.rawSources[key]) return;
  state.cropParams[key] = defaultCropParams();
  syncAdvDrawerValues();
  applyAdvLive();
};

document.getElementById('adv-open-2d').onclick = () => {
  const key = advSelect.value;
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const found = slots.find((s) => s.key === key);
  openCropModal(key, found ? found.name : key);
};

advSelect.onchange = syncAdvDrawerValues;

btnToggleAdv.onclick = () => {
  const isOpen = advDrawer.classList.toggle('hidden') === false;
  btnToggleAdv.classList.toggle('active', isOpen);
  if (isOpen) populateAdvSlotSelect();
};
document.getElementById('btn-adv-close').onclick = () => {
  advDrawer.classList.add('hidden');
  btnToggleAdv.classList.remove('active');
};

syncUI();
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

document.getElementById('btn-bk-out').onclick = () => studio.flyTo([0, 1.5, (state.config === 'jewel-6' || state.config === 'brochure') ? 40 : 32]);
document.getElementById('btn-bk-in').onclick = () => studio.flyTo([0, 1.5, (state.config === 'jewel-6' || state.config === 'brochure') ? -40 : -32]);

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

// =========================================================================
// ADVANCED IMAGE CROP & ALIGNMENT MODAL
// =========================================================================
const cropModal = document.getElementById('crop-modal');
const cropCanvas = document.getElementById('crop-canvas');
const cropCtx = cropCanvas.getContext('2d');
const slZoom = document.getElementById('crop-zoom');
const slX = document.getElementById('crop-x');
const slY = document.getElementById('crop-y');
const slRot = document.getElementById('crop-rot');
const valZoom = document.getElementById('crop-zoom-val');
const valX = document.getElementById('crop-x-val');
const valY = document.getElementById('crop-y-val');
const valRot = document.getElementById('crop-rot-val');
const btnSnapHub = document.getElementById('btn-crop-center-hub');

let activeCropKey = null;
let draftCrop = null;
let isDraggingCrop = false;
let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };

function openCropModal(slotKey, slotName) {
  const img = state.rawSources[slotKey];
  if (!img) return;
  activeCropKey = slotKey;
  draftCrop = { ...(state.cropParams[slotKey] || defaultCropParams()) };

  const spec = SLOT_SPECS[slotKey] || { w: 1024, h: 1024, guide: 'safe' };
  // Size preview canvas cleanly to fit inside 560x350 box while keeping exact aspect ratio
  const scale = Math.min(560 / spec.w, 345 / spec.h);
  cropCanvas.width = Math.max(120, Math.round(spec.w * scale));
  cropCanvas.height = Math.max(120, Math.round(spec.h * scale));

  document.getElementById('crop-title').textContent = `Adjust & Crop — ${slotName}`;
  btnSnapHub.classList.toggle('hidden', slotKey !== 'trayInside');

  syncCropSliders();
  renderCropPreview();
  cropModal.classList.remove('hidden');
}

function syncCropSliders() {
  slZoom.value = Math.round(draftCrop.zoom * 100);
  slX.value = +(draftCrop.panX * 100).toFixed(1);
  slY.value = +(draftCrop.panY * 100).toFixed(1);
  slRot.value = Math.round(draftCrop.rotate);
  valZoom.textContent = `${slZoom.value}%`;
  valX.textContent = `${slX.value}%`;
  valY.textContent = `${slY.value}%`;
  valRot.textContent = `${slRot.value}°`;
}

function renderCropPreview() {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  const spec = SLOT_SPECS[activeCropKey] || { guide: 'safe' };
  drawTransformedImage(cropCtx, state.rawSources[activeCropKey], cropCanvas.width, cropCanvas.height, draftCrop);
  drawAlignmentGuides(cropCtx, cropCanvas.width, cropCanvas.height, spec.guide);
}

slZoom.oninput = () => { draftCrop.zoom = Number(slZoom.value) / 100; valZoom.textContent = `${slZoom.value}%`; renderCropPreview(); };
slX.oninput = () => { draftCrop.panX = Number(slX.value) / 100; valX.textContent = `${slX.value}%`; renderCropPreview(); };
slY.oninput = () => { draftCrop.panY = Number(slY.value) / 100; valY.textContent = `${slY.value}%`; renderCropPreview(); };
slRot.oninput = () => { draftCrop.rotate = Number(slRot.value); valRot.textContent = `${slRot.value}°`; renderCropPreview(); };

cropCanvas.addEventListener('pointerdown', (e) => {
  isDraggingCrop = true;
  cropCanvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, panX: draftCrop.panX, panY: draftCrop.panY };
});
cropCanvas.addEventListener('pointermove', (e) => {
  if (!isDraggingCrop) return;
  const rect = cropCanvas.getBoundingClientRect();
  const dx = (e.clientX - dragStart.x) / rect.width;
  const dy = (e.clientY - dragStart.y) / rect.height;
  draftCrop.panX = Math.max(-0.5, Math.min(0.5, dragStart.panX + dx));
  draftCrop.panY = Math.max(-0.5, Math.min(0.5, dragStart.panY + dy));
  syncCropSliders();
  renderCropPreview();
});
cropCanvas.addEventListener('pointerup', () => { isDraggingCrop = false; });
cropCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.06 : -0.06;
  draftCrop.zoom = Math.max(0.5, Math.min(3.0, draftCrop.zoom + delta));
  syncCropSliders();
  renderCropPreview();
}, { passive: false });

document.getElementById('btn-crop-rot-l').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate - 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-rot-r').onclick = () => {
  draftCrop.rotate = ((draftCrop.rotate + 90 + 180) % 360) - 180;
  syncCropSliders();
  renderCropPreview();
};
btnSnapHub.onclick = () => {
  draftCrop.panX = 0.48 / 13.66;
  draftCrop.panY = 0;
  if (draftCrop.zoom < 1.07) draftCrop.zoom = 1.07;
  syncCropSliders();
  renderCropPreview();
};
document.getElementById('btn-crop-reset').onclick = () => {
  draftCrop = defaultCropParams();
  syncCropSliders();
  renderCropPreview();
};

function closeCropModal() {
  cropModal.classList.add('hidden');
  activeCropKey = null;
}
document.getElementById('btn-crop-close-x').onclick = closeCropModal;
cropModal.onclick = (e) => { if (e.target === cropModal) closeCropModal(); };

document.getElementById('btn-crop-apply').onclick = () => {
  if (!activeCropKey || !state.rawSources[activeCropKey]) return;
  state.cropParams[activeCropKey] = { ...draftCrop };
  const croppedUrl = renderCroppedDataUrl(state.rawSources[activeCropKey], activeCropKey, draftCrop);
  state.textures[activeCropKey] = croppedUrl;
  studio.setTexture(activeCropKey, croppedUrl);
  renderUploadSlots();
  closeCropModal();
  syncAdvDrawerValues();
  showToast('Crop & alignment applied!');
};

// =========================================================================
// FLOATING LIVE 3D ADVANCED PANEL ADJUSTER (Real-Time on the 3D Case!)
// =========================================================================
const advDrawer = document.getElementById('adv-drawer');
const btnToggleAdv = document.getElementById('btn-toggle-adv');
const advSelect = document.getElementById('adv-slot-select');
const advSlidersWrap = document.getElementById('adv-sliders-wrap');
const advEmptyMsg = document.getElementById('adv-empty-msg');

const advZoom = document.getElementById('adv-zoom');
const advX = document.getElementById('adv-x');
const advY = document.getElementById('adv-y');
const advSX = document.getElementById('adv-sx');
const advSY = document.getElementById('adv-sy');
const advRot = document.getElementById('adv-rot');

function populateAdvSlotSelect() {
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const prev = advSelect.value;
  advSelect.innerHTML = '';
  for (const s of slots) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = state.customUploaded[s.key] ? `${s.name} (Uploaded)` : s.name;
    advSelect.appendChild(opt);
  }
  if (slots.some((s) => s.key === prev)) {
    advSelect.value = prev;
  } else if (slots.some((s) => s.key === 'trayInside')) {
    advSelect.value = 'trayInside';
  }
  syncAdvDrawerValues();
}

function syncAdvDrawerValues() {
  const key = advSelect.value;
  const hasRaw = Boolean(state.rawSources[key]);
  advSlidersWrap.classList.toggle('hidden', !hasRaw);
  advEmptyMsg.classList.toggle('hidden', hasRaw);
  if (!hasRaw) return;

  const p = state.cropParams[key] || defaultCropParams();
  advZoom.value = Math.round((p.zoom || 1) * 100);
  advX.value = +((p.panX || 0) * 100).toFixed(2);
  advY.value = +((p.panY || 0) * 100).toFixed(2);
  advSX.value = Math.round((p.scaleX || 1) * 100);
  advSY.value = Math.round((p.scaleY || 1) * 100);
  advRot.value = Math.round(p.rotate || 0);

  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;
}

let liveRenderTimer = null;
function applyAdvLive() {
  const key = advSelect.value;
  const img = state.rawSources[key];
  if (!img) return;
  const p = {
    ...(state.cropParams[key] || defaultCropParams()),
    zoom: Number(advZoom.value) / 100,
    panX: Number(advX.value) / 100,
    panY: Number(advY.value) / 100,
    scaleX: Number(advSX.value) / 100,
    scaleY: Number(advSY.value) / 100,
    rotate: Number(advRot.value),
  };
  state.cropParams[key] = p;
  document.getElementById('adv-zoom-v').textContent = `${advZoom.value}%`;
  document.getElementById('adv-x-v').textContent = `${Number(advX.value).toFixed(1)}%`;
  document.getElementById('adv-y-v').textContent = `${Number(advY.value).toFixed(1)}%`;
  document.getElementById('adv-sx-v').textContent = `${advSX.value}%`;
  document.getElementById('adv-sy-v').textContent = `${advSY.value}%`;
  document.getElementById('adv-rot-v').textContent = `${advRot.value}°`;

  // Throttle canvas re-encode to ~20fps while dragging so 3D viewport stays silky smooth
  clearTimeout(liveRenderTimer);
  liveRenderTimer = setTimeout(() => {
    const url = renderCroppedDataUrl(img, key, p);
    state.textures[key] = url;
    studio.setTexture(key, url);
  }, 45);
}

for (const el of [advZoom, advX, advY, advSX, advSY, advRot]) {
  el.oninput = applyAdvLive;
}

function nudgeAdv(dx, dy) {
  advX.value = Math.max(-45, Math.min(45, Number(advX.value) + dx));
  advY.value = Math.max(-45, Math.min(45, Number(advY.value) + dy));
  applyAdvLive();
}
document.getElementById('adv-nudge-l').onclick = () => nudgeAdv(-0.5, 0);
document.getElementById('adv-nudge-r').onclick = () => nudgeAdv(0.5, 0);
document.getElementById('adv-nudge-u').onclick = () => nudgeAdv(0, -0.5);
document.getElementById('adv-nudge-d').onclick = () => nudgeAdv(0, 0.5);

document.getElementById('adv-reset').onclick = () => {
  const key = advSelect.value;
  if (!state.rawSources[key]) return;
  state.cropParams[key] = defaultCropParams();
  syncAdvDrawerValues();
  applyAdvLive();
};

document.getElementById('adv-open-2d').onclick = () => {
  const key = advSelect.value;
  const slots = SLOTS_BY_CONFIG[state.config] || [];
  const found = slots.find((s) => s.key === key);
  openCropModal(key, found ? found.name : key);
};

advSelect.onchange = syncAdvDrawerValues;

btnToggleAdv.onclick = () => {
  const isOpen = advDrawer.classList.toggle('hidden') === false;
  btnToggleAdv.classList.toggle('active', isOpen);
  if (isOpen) populateAdvSlotSelect();
};
document.getElementById('btn-adv-close').onclick = () => {
  advDrawer.classList.add('hidden');
  btnToggleAdv.classList.remove('active');
};

syncUI();
