/**
 * Exports a 100% self-contained, single-file interactive 3D Client Proof (.html)
 * that Kenny (WayDownLow / Mended Heart Music / 221 Street) can email, send on Discord,
 * or upload directly to mendedheartmusic.com/proofs/ for client approval.
 */

export function generateClientProofHtml(state) {
  const safeTitle = (state.projectTitle || 'Untitled Project').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeArtist = (state.artistName || 'Client Proof').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeBrand = (state.brand || 'MENDED HEART MUSIC').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const payload = JSON.stringify({
    config: state.config,
    trayColor: state.trayColor,
    caseFinish: state.caseFinish,
    usbFinish: state.usbFinish,
    paperFinish: state.paperFinish || 'matte',
    showGreetingDisc: state.showGreetingDisc !== false,
    foldStyle: state.foldStyle || 'roll',
    backdrop: state.backdrop,
    textures: state.textures,
  });

  const bgMap = {
    dark: 'radial-gradient(circle at 50% 40%, #1b2230 0%, #0d1016 58%, #07080b 100%)',
    warm: 'radial-gradient(circle at 50% 40%, #26201c 0%, #141110 60%, #0a0908 100%)',
    light: 'radial-gradient(circle at 50% 40%, #f1f4f9 0%, #d9e0ea 65%, #c5cedb 100%)',
  };
  const bgCss = bgMap[state.backdrop] || bgMap.dark;
  const isLight = state.backdrop === 'light';
  const isJewel = state.config.startsWith('jewel-');
  const isUsb = state.config === 'usb-case';
  const isGreeting = state.config === 'greeting-card';
  const isBrochure = state.config === 'brochure';
  const isBiz = state.config === 'business-card';
  const configLabel = {
    'jewel-2': '2-Panel CD Jewel Case',
    'jewel-4': '4-Panel CD Jewel Case',
    'jewel-6': '6-Panel Roll-Fold CD Jewel Case',
    'usb-case': 'USB Presentation Case',
    'greeting-card': '5" × 7" Greeting Card',
    brochure: '8.5" × 11" Tri-Fold Brochure',
    'business-card': '2" × 3.5" Horizontal Business Card',
  }[state.config] || '3D Packaging Proof';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle} — ${safeArtist} | 3D Client Proof (${safeBrand})</title>
<meta name="description" content="Interactive 3D packaging proof for ${safeTitle} by ${safeArtist} (${configLabel}) — prepared by ${safeBrand}." />
<link rel="icon" type="image/svg+xml" href="https://mhm.rayazul.com/favicon.svg" />
<style>
  :root {
    --panel: ${isLight ? 'rgba(255,255,255,0.86)' : 'rgba(18,21,28,0.84)'};
    --border: ${isLight ? 'rgba(15,23,42,0.14)' : 'rgba(230,211,163,0.24)'};
    --text: ${isLight ? '#141821' : '#eef1f6'};
    --accent: ${isLight ? '#1e293b' : '#E6D3A3'};
    --muted: ${isLight ? '#526075' : '#9aa3b2'};
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: ${bgCss};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: var(--text); user-select: none;
  }
  #stage { position: fixed; inset: 0; }
  header { position: fixed; top: 18px; left: 22px; z-index: 10; pointer-events: none; }
  header .brand { font-size: 10.5px; letter-spacing: 0.2em; color: var(--muted); text-transform: uppercase; font-weight: 700; }
  header h1 { font-size: 19px; letter-spacing: 0.1em; color: var(--accent); margin-top: 3px; text-transform: uppercase; }
  header p { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .hint {
    position: fixed; top: 18px; right: 22px; z-index: 10;
    background: var(--panel); backdrop-filter: blur(10px);
    border: 1px solid var(--border); border-radius: 10px;
    padding: 8px 12px; font-size: 11.5px; color: var(--muted); pointer-events: none;
  }
  .hud {
    position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
    z-index: 10; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center;
    background: var(--panel); backdrop-filter: blur(14px);
    border: 1px solid var(--border); border-radius: 14px;
    padding: 10px 14px; max-width: 94vw; box-shadow: 0 18px 45px rgba(0,0,0,0.4);
  }
  button {
    background: ${isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)'};
    color: var(--text); border: 1px solid var(--border); border-radius: 8px;
    padding: 8px 13px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.16s;
  }
  button:hover { border-color: var(--accent); background: rgba(230,211,163,0.18); }
  button.active { background: var(--accent); color: ${isLight ? '#fff' : '#121418'}; border-color: var(--accent); }
  .divider { width: 1px; height: 22px; background: var(--border); margin: 0 2px; }
  .slider-wrap { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--accent); padding: 0 4px; }
  input[type="range"] { accent-color: var(--accent); width: 110px; cursor: pointer; }
  .hidden { display: none !important; }
</style>
</head>
<body>
<div id="stage"></div>
<header>
  <div class="brand">${safeBrand} &bull; CLIENT PROOF</div>
  <h1>${safeTitle}</h1>
  <p>${safeArtist} &bull; ${configLabel}</p>
</header>
<div class="hint">Drag to rotate &bull; Scroll to zoom &bull; Right-drag to pan</div>
<div class="hud">
  ${isJewel ? '<button id="btn-case" class="active">Jewel Case</button><button id="btn-booklet">Insert / Booklet</button><div class="divider"></div>' : ''}
  ${isBrochure ? `
  <div id="bk-ctrls" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
    <button id="btn-bk-out">Outside</button>
    <button id="btn-bk-in">Inside</button>
    <div class="slider-wrap"><span>Folded</span><input id="fold-slider" type="range" min="0" max="100" value="100" /><span id="fold-pct">Flat</span></div>
  </div>` : `
  <div id="case-ctrls" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
    <button id="btn-front">Front</button>
    <button id="btn-back">Back</button>
    ${(isJewel || isUsb) ? '<button id="btn-spine-l">Left Spine</button>' : ''}
    ${isJewel ? '<button id="btn-spine-r">Right Spine</button>' : ''}
    ${!isBiz ? '<div class="divider"></div><button id="btn-lid">' + (isGreeting ? 'Open Card' : 'Open Lid') + '</button>' : ''}
    ${(isJewel || isUsb || (isGreeting && state.showGreetingDisc !== false)) ? '<button id="btn-lift">' + (isUsb ? 'Lift USB' : 'Lift CD') + '</button><button id="btn-hide-media">' + (isUsb ? 'Hide USB' : 'Hide CD') + '</button>' : ''}
    ${(isJewel || isUsb || isBiz || (isGreeting && state.showGreetingDisc !== false)) ? '<button id="btn-spin">' + (isUsb ? 'Spin USB' : (isBiz ? 'Spin Card' : 'Spin CD')) + '</button>' : ''}
  </div>`}
  ${isJewel ? `
  <div id="bk-ctrls" class="hidden" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
    <button id="btn-bk-out">Outside</button>
    <button id="btn-bk-in">Inside</button>
    <div class="slider-wrap"><span>Folded</span><input id="fold-slider" type="range" min="0" max="100" value="100" /><span id="fold-pct">Flat</span></div>
  </div>` : ''}
</div>

<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/"
  }
}
</script>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DATA = ${payload};
const stage = document.getElementById('stage');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 1.5, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 9;
controls.maxDistance = 60;

scene.add(new THREE.AmbientLight(0xdce4f5, 0.72));
const key = new THREE.DirectionalLight(0xfff6e8, 1.85); key.position.set(14, 18, 22); scene.add(key);
const fill = new THREE.DirectionalLight(0x90b4e8, 0.95); fill.position.set(-18, 8, 12); scene.add(fill);
const rim = new THREE.DirectionalLight(0xffe1b0, 1.15); rim.position.set(4, 10, -20); scene.add(rim);

const loader = new THREE.TextureLoader();
const loadTex = (u) => { const t = loader.load(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
const paperRough = DATA.paperFinish === 'glossy' ? 0.16 : (DATA.paperFinish === 'satin' ? 0.36 : 0.65);
const paper = (u) => new THREE.MeshStandardMaterial({ map: loadTex(u), roughness: paperRough, metalness: DATA.paperFinish === 'glossy' ? 0.08 : 0.02 });

const finishCfg = {
  crystal: { color: 0xffffff, opacity: 0.20, rough: 0.08 },
  smoked: { color: 0x4a5568, opacity: 0.34, rough: 0.10 },
  frosted: { color: 0xe8eef6, opacity: 0.32, rough: 0.36 },
}[DATA.caseFinish] || { color: 0xffffff, opacity: 0.20, rough: 0.08 };

const acrylicMat = new THREE.MeshPhysicalMaterial({ color: finishCfg.color, transparent: true, opacity: finishCfg.opacity, roughness: finishCfg.rough, clearcoat: 1.0, depthWrite: false });
const acrylicEdge = new THREE.MeshPhysicalMaterial({ color: 0xd8e2ee, transparent: true, opacity: 0.48, roughness: 0.14, clearcoat: 1.0 });

const trayMat = DATA.trayColor === 'clear'
  ? new THREE.MeshPhysicalMaterial({ color: 0xd8e2ee, transparent: true, opacity: 0.34, roughness: 0.18, clearcoat: 0.85 })
  : new THREE.MeshPhysicalMaterial({ color: DATA.trayColor === 'white' ? 0xeef0f4 : 0x16181d, roughness: 0.42 });

const isJewel = DATA.config.startsWith('jewel-');
const isUsb = DATA.config === 'usb-case';
const isGreeting = DATA.config === 'greeting-card';
const isBrochure = DATA.config === 'brochure';
const isBiz = DATA.config === 'business-card';

let lidOpen = false, lifted = false, mediaHidden = false, spinning = false, foldAmt = 0, curLid = 0, curLift = 0;
let camT = null, ctrlT = null;
const flyTo = (p, l=[0,0,0]) => { camT = new THREE.Vector3(...p); ctrlT = new THREE.Vector3(...l); };
controls.addEventListener('start', () => { camT = null; ctrlT = null; });

const jewelGroup = new THREE.Group();
const usbGroup = new THREE.Group();
const bookletRoot = new THREE.Group();
const greetingGroup = new THREE.Group();
const brochureGroup = new THREE.Group();
const bizGroup = new THREE.Group();
scene.add(jewelGroup, usbGroup, bookletRoot, greetingGroup, brochureGroup, bizGroup);

let jewelLidPivot = new THREE.Group(), usbLidPivot = new THREE.Group(), cardLidPivot = new THREE.Group();
let discGroup = new THREE.Group(), usbDriveGroup = new THREE.Group(), cardDiscGroup = new THREE.Group();
let b2, b4LeftPivot, b6MidPivot, b6FarLeftPivot, broMidPivot, broFarLeftPivot;
const HUB_X = 0.48;

function makeDiscMesh(diam) {
  const g = new THREE.Group();
  const discMat = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.05, roughness: 0.32, metalness: 0.12 });
  const dImg = new Image(); dImg.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const ctx = c.getContext('2d');
    const s = Math.min(dImg.width, dImg.height);
    ctx.beginPath(); ctx.arc(512,512,510,0,Math.PI*2); ctx.clip();
    ctx.drawImage(dImg, (dImg.width-s)/2, (dImg.height-s)/2, s, s, 0, 0, 1024, 1024);
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(512,512,512*(15/120),0,Math.PI*2); ctx.fill();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; discMat.map = tx; discMat.needsUpdate = true;
  }; dImg.src = DATA.textures.discFace;
  const df = new THREE.Mesh(new THREE.PlaneGeometry(diam, diam), discMat); df.position.z = 0.025; g.add(df);
  const db = new THREE.Mesh(new THREE.RingGeometry(diam*0.0625, diam*0.498, 64), new THREE.MeshPhysicalMaterial({ color: 0xd0d8e8, metalness: 0.92, roughness: 0.14, iridescence: 1.0, clearcoat: 1.0 }));
  db.rotation.y = Math.PI; db.position.z = -0.025; g.add(db);
  return g;
}

if (isJewel) {
  const CW = 14.2, CH = 12.5, CD = 1.0, TW = 13.66, TH = 11.75;
  const backArt = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), paper(DATA.textures.trayBack));
  backArt.position.z = -CD/2 + 0.06; backArt.rotation.y = Math.PI; jewelGroup.add(backArt);

  if (DATA.trayColor === 'clear') {
    const inArt = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), paper(DATA.textures.trayInside));
    inArt.position.z = -CD/2 + 0.09; jewelGroup.add(inArt);
  } else {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(TW+0.1, TH+0.1, 0.14), trayMat);
    bed.position.z = -CD/2 + 0.16; jewelGroup.add(bed);
  }

  const spL = new THREE.Mesh(new THREE.PlaneGeometry(0.635, TH), paper(DATA.textures.spineRight));
  spL.position.set(-CW/2+0.06, 0, -0.05); spL.rotation.y = -Math.PI/2; jewelGroup.add(spL);
  const spR = new THREE.Mesh(new THREE.PlaneGeometry(0.635, TH), paper(DATA.textures.spineLeft));
  spR.position.set(CW/2-0.06, 0, -0.05); spR.rotation.y = Math.PI/2; jewelGroup.add(spR);

  const bp = new THREE.Mesh(new THREE.BoxGeometry(CW, CH, 0.07), acrylicMat); bp.position.z = -CD/2; jewelGroup.add(bp);
  for (const [w,h,d,x,y] of [[CW,0.14,CD,0,CH/2-0.07],[CW,0.14,CD,0,-CH/2+0.07],[0.1,CH,CD,-CW/2+0.05,0],[0.1,CH,CD,CW/2-0.05,0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), acrylicEdge); m.position.set(x,y,0); jewelGroup.add(m);
  }
  const hg = new THREE.Group(); hg.position.set(-CW/2+0.69, 0, 0.08);
  hg.add(new THREE.Mesh(new THREE.BoxGeometry(1.22, CH-0.2, 0.72), trayMat));
  const rg = new THREE.BoxGeometry(1.12, 0.045, 0.05);
  for (let y = -CH/2+0.45; y <= CH/2-0.45; y += 0.24) { const r = new THREE.Mesh(rg, trayMat); r.position.set(0, y, 0.37); hg.add(r); }
  jewelGroup.add(hg);

  const hubG = new THREE.Group(); hubG.position.set(HUB_X, 0, -CD/2+0.26);
  hubG.add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 12, 32), trayMat));
  jewelGroup.add(hubG);

  // Disc with circular alpha hole
  discGroup.position.set(HUB_X, 0, -CD/2+0.34);
  const discMat = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.05, roughness: 0.32, metalness: 0.12 });
  const dImg = new Image(); dImg.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const ctx = c.getContext('2d');
    const s = Math.min(dImg.width, dImg.height);
    ctx.beginPath(); ctx.arc(512,512,510,0,Math.PI*2); ctx.clip();
    ctx.drawImage(dImg, (dImg.width-s)/2, (dImg.height-s)/2, s, s, 0, 0, 1024, 1024);
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(512,512,512*(15/120),0,Math.PI*2); ctx.fill();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; discMat.map = tx; discMat.needsUpdate = true;
  }; dImg.src = DATA.textures.discFace;
  const df = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), discMat); df.position.z = 0.025; discGroup.add(df);
  const db = new THREE.Mesh(new THREE.RingGeometry(0.75, 5.98, 64), new THREE.MeshPhysicalMaterial({ color: 0xd0d8e8, metalness: 0.92, roughness: 0.14, iridescence: 1.0, clearcoat: 1.0 }));
  db.rotation.y = Math.PI; db.position.z = -0.025; discGroup.add(db);
  jewelGroup.add(discGroup);

  jewelLidPivot.position.set(-CW/2+1.22, 0, CD/2-0.06);
  const LW = CW - 1.22;
  const fM = new THREE.Mesh(new THREE.PlaneGeometry(12.05, 12), paper(DATA.textures.front)); fM.position.set(LW/2+0.12, 0, -0.04); jewelLidPivot.add(fM);
  const iM = new THREE.Mesh(new THREE.PlaneGeometry(12.05, 12), paper(DATA.textures.insideFront)); iM.position.set(LW/2+0.12, 0, -0.07); iM.rotation.y = Math.PI; jewelLidPivot.add(iM);
  const fa = new THREE.Mesh(new THREE.BoxGeometry(LW, CH, 0.07), acrylicMat); fa.position.set(LW/2, 0, 0.02); jewelLidPivot.add(fa);
  jewelGroup.add(jewelLidPivot);

  // Booklet
  bookletRoot.visible = false;
  const leaf = (fU, bU, w=12) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, 12), paper(fU)); a.position.z = 0.018;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 12), paper(bU)); b.position.z = -0.018; b.rotation.y = Math.PI;
    g.add(a, b); return g;
  };
  if (DATA.config === 'jewel-2') {
    b2 = leaf(DATA.textures.front, DATA.textures.insideFront); bookletRoot.add(b2);
  } else if (DATA.config === 'jewel-4') {
    const fr = leaf(DATA.textures.front, DATA.textures.insideFront); fr.position.x = 6;
    b4LeftPivot = new THREE.Group();
    const l = leaf(DATA.textures.bookletBack, DATA.textures.insideBack); l.position.x = -6; b4LeftPivot.add(l);
    bookletRoot.add(fr, b4LeftPivot);
  } else {
    const fr = leaf(DATA.textures.front, DATA.textures.insideFront); fr.position.x = 12;
    b6MidPivot = new THREE.Group(); b6MidPivot.position.x = 6;
    const c = leaf(DATA.textures.bookletBack, DATA.textures.insideBack); c.position.x = -6; b6MidPivot.add(c);
    b6FarLeftPivot = new THREE.Group(); b6FarLeftPivot.position.x = -12;
    const l = leaf(DATA.textures.rollFlapOut, DATA.textures.rollFlapIn, 11.86); l.position.x = -5.93; b6FarLeftPivot.add(l);
    b6MidPivot.add(b6FarLeftPivot);
    bookletRoot.add(fr, b6MidPivot);
  }
} else if (isUsb) {
  const W = 11.4, H = 11.4, D = 1.45, wallT = 0.16;
  const polyCase = new THREE.MeshPhysicalMaterial({ color: 0xeef3f8, transparent: true, opacity: 0.30, roughness: 0.28, clearcoat: 0.7, depthWrite: false });
  const polyClip = new THREE.MeshPhysicalMaterial({ color: 0xe4ecf4, transparent: true, opacity: 0.52, roughness: 0.24, clearcoat: 0.85 });
  const uColors = { 'matte-black': 0x1c1f24, silver: 0xcfd6e0, gold: 0xd4ad62, navy: 0x1a2a42 };
  const uBody = new THREE.MeshStandardMaterial({ color: uColors[DATA.usbFinish] || 0x1c1f24, roughness: 0.35, metalness: 0.55 });
  const uMetal = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.22, metalness: 0.92 });

  const ba = new THREE.Mesh(new THREE.PlaneGeometry(W-0.35, H-0.35), paper(DATA.textures.trayBack)); ba.position.z = -D/2+0.07; ba.rotation.y = Math.PI; usbGroup.add(ba);
  const ir = new THREE.Mesh(new THREE.PlaneGeometry(W-0.35, H-0.35), paper(DATA.textures.trayInside)); ir.position.z = -D/2+0.10; usbGroup.add(ir);
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(D-0.12, H-0.35), paper(DATA.textures.spineLeft)); sp.position.x = -W/2+0.04; sp.rotation.y = -Math.PI/2; usbGroup.add(sp);
  const bw = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.08), polyCase); bw.position.z = -D/2; usbGroup.add(bw);
  for (const [w,h,d,x,y,z] of [[W,wallT,D*0.55,0,H/2-wallT/2,-D*0.22],[W,wallT,D*0.55,0,-H/2+wallT/2,-D*0.22],[wallT,H,D*0.55,W/2-wallT/2,0,-D*0.22],[0.09,H,D,-W/2,0,0]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), polyClip); r.position.set(x,y,z); usbGroup.add(r);
  }
  const cZ = -D/2+0.36, cY = -0.75;
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 10, 20, Math.PI*1.1), polyClip);
    a.position.set(s*2.75, cY, cZ); a.rotation.z = s===-1 ? Math.PI*0.45 : -Math.PI*0.55; usbGroup.add(a);
  }
  const tc = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 0.48), polyClip); tc.position.set(0, cY+1.02, cZ+0.08); usbGroup.add(tc);

  usbDriveGroup.position.set(0, cY, cZ+0.08);
  const core = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.48, 0.46), new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.72 })); core.position.x = -0.15; usbDriveGroup.add(core);
  const st = new THREE.Mesh(new THREE.BoxGeometry(4.35, 1.56, 0.08), uBody); st.position.set(0.15, 0, 0.27); usbDriveGroup.add(st);
  const sb = new THREE.Mesh(new THREE.BoxGeometry(4.35, 1.56, 0.08), uBody); sb.position.set(0.15, 0, -0.27); usbDriveGroup.add(sb);
  const se = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.62, 24), uBody); se.rotation.x = Math.PI/2; se.position.x = 2.3; usbDriveGroup.add(se);
  const rv = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 12, 28), uMetal); rv.position.set(1.65, 0, 0.32); usbDriveGroup.add(rv);
  const ul1 = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.24), paper(DATA.textures.usbFace)); ul1.position.set(-0.35, 0, 0.32); usbDriveGroup.add(ul1);
  const ul2 = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.24), paper(DATA.textures.usbFace)); ul2.position.set(-0.35, 0, -0.32); ul2.rotation.y = Math.PI; usbDriveGroup.add(ul2);
  const plug = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.12, 0.32), uMetal); plug.position.x = -2.45; usbDriveGroup.add(plug);
  usbGroup.add(usbDriveGroup);

  usbLidPivot.position.set(-W/2, 0, D/2-0.04);
  const lw = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.08), polyCase); lw.position.set(W/2, 0, 0.02); usbLidPivot.add(lw);
  const fa = new THREE.Mesh(new THREE.PlaneGeometry(W-0.35, H-0.35), paper(DATA.textures.front)); fa.position.set(W/2, 0, -0.04); usbLidPivot.add(fa);
  const ia = new THREE.Mesh(new THREE.PlaneGeometry(W-0.35, H-0.35), paper(DATA.textures.insideFront)); ia.position.set(W/2, 0, -0.07); ia.rotation.y = Math.PI; usbLidPivot.add(ia);
  for (const cy of [3.2, -3.2]) { const cl = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.16), polyClip); cl.position.set(W-1.25, cy, -0.18); usbLidPivot.add(cl); }
  usbGroup.add(usbLidPivot);
} else if (isGreeting) {
  camera.position.set(2.5, 1.5, 29);
  controls.target.set(2.5, 0, 0);
  const PW = 10, PH = 14, PT = 0.055;
  const leaf = (oU, iU) => {
    const g = new THREE.Group();
    const o = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), paper(oU)); o.position.z = PT/2;
    const i = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), paper(iU)); i.position.z = -PT/2; i.rotation.y = Math.PI;
    const e = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, PT*0.92), new THREE.MeshStandardMaterial({ color: 0xeae6df, roughness: 0.8 }));
    g.add(e, o, i); return g;
  };
  const base = leaf(DATA.textures.cardInRight, DATA.textures.cardBack); base.position.x = PW/2; greetingGroup.add(base);
  if (DATA.showGreetingDisc) {
    cardDiscGroup = makeDiscMesh(9.2);
    cardDiscGroup.position.set(PW/2, -0.3, 0.08);
    greetingGroup.add(cardDiscGroup);
  }
  const fl = leaf(DATA.textures.cardInLeft, DATA.textures.cardFront); fl.position.x = -PW/2;
  cardLidPivot.add(fl);
  cardLidPivot.rotation.y = Math.PI - 0.04;
  greetingGroup.add(cardLidPivot);
} else if (isBrochure) {
  camera.position.set(0, 1.5, 38);
  const PW = 7.33, PH = 17.0, PT = 0.035;
  const leaf = (fU, bU, w=PW) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, PH), paper(fU)); a.position.z = PT/2;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, PH), paper(bU)); b.position.z = -PT/2; b.rotation.y = Math.PI;
    g.add(a, b); return g;
  };
  const fr = leaf(DATA.textures.broOutRight, DATA.textures.broInLeft, PW); fr.position.x = PW;
  broMidPivot = new THREE.Group(); broMidPivot.position.x = PW/2;
  const bc = leaf(DATA.textures.broOutCenter, DATA.textures.broInCenter, PW); bc.position.x = -PW/2; broMidPivot.add(bc);
  broFarLeftPivot = new THREE.Group(); broFarLeftPivot.position.x = -PW;
  const bl = leaf(DATA.textures.broOutLeft, DATA.textures.broInRight, PW*0.985); bl.position.x = -(PW*0.985)/2; broFarLeftPivot.add(bl);
  broMidPivot.add(broFarLeftPivot);
  brochureGroup.add(fr, broMidPivot);
} else if (isBiz) {
  camera.position.set(0, 1, 22);
  const W = 14, H = 8, T = 0.14;
  bizGroup.add(new THREE.Mesh(new THREE.BoxGeometry(W, H, T), new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.75 })));
  const f = new THREE.Mesh(new THREE.PlaneGeometry(W, H), paper(DATA.textures.bizFront)); f.position.z = T/2+0.005;
  const b = new THREE.Mesh(new THREE.PlaneGeometry(W, H), paper(DATA.textures.bizBack)); b.position.z = -T/2-0.005; b.rotation.y = Math.PI;
  bizGroup.add(f, b);
}

// UI wiring
const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
on('btn-front', () => flyTo(isGreeting ? [2.5, 1, 28] : [0, 1, 24], isGreeting ? [2.5,0,0] : [0,0,0]));
on('btn-back', () => flyTo(isGreeting ? [2.5, 1, -28] : [0, 1, -24], isGreeting ? [2.5,0,0] : [0,0,0]));
on('btn-spine-l', () => flyTo([-22, 0.8, 7]));
on('btn-spine-r', () => flyTo([22, 0.8, 7]));
const btnLid = document.getElementById('btn-lid');
const btnLift = document.getElementById('btn-lift');
const btnHideM = document.getElementById('btn-hide-media');
const btnSpin = document.getElementById('btn-spin');
if (btnLid) btnLid.onclick = () => { lidOpen = !lidOpen; btnLid.classList.toggle('active', lidOpen); btnLid.textContent = lidOpen ? (isGreeting ? 'Close Card' : 'Close Lid') : (isGreeting ? 'Open Card' : 'Open Lid'); if (!lidOpen && btnLift) { lifted = false; btnLift.classList.remove('active'); } if (lidOpen) flyTo(isGreeting ? [0, 2, 32] : [-2, 3.5, 29], isGreeting ? [0,0,0] : [-1.5,0,0]); };
if (btnLift) btnLift.onclick = () => { if (!lidOpen && btnLid) { lidOpen = true; btnLid.classList.add('active'); btnLid.textContent = isGreeting ? 'Close Card' : 'Close Lid'; } if (mediaHidden && btnHideM) { mediaHidden = false; discGroup.visible = usbDriveGroup.visible = cardDiscGroup.visible = true; btnHideM.classList.remove('active'); btnHideM.textContent = isUsb ? 'Hide USB' : 'Hide CD'; } lifted = !lifted; btnLift.classList.toggle('active', lifted); btnLift.textContent = lifted ? (isUsb ? 'Seat USB' : 'Seat CD') : (isUsb ? 'Lift USB' : 'Lift CD'); if (lifted) flyTo([5.0, 2.8, 33], [3.5, 0, 1.2]); };
if (btnHideM) btnHideM.onclick = () => { if (!lidOpen && btnLid) { lidOpen = true; btnLid.classList.add('active'); btnLid.textContent = isGreeting ? 'Close Card' : 'Close Lid'; } mediaHidden = !mediaHidden; discGroup.visible = usbDriveGroup.visible = cardDiscGroup.visible = !mediaHidden; btnHideM.classList.toggle('active', mediaHidden); btnHideM.textContent = mediaHidden ? (isUsb ? 'Show USB' : 'Show CD') : (isUsb ? 'Hide USB' : 'Hide CD'); };
if (btnSpin) btnSpin.onclick = () => { spinning = !spinning; btnSpin.classList.toggle('active', spinning); };

const btnCase = document.getElementById('btn-case');
const btnBk = document.getElementById('btn-booklet');
if (btnCase && btnBk) {
  const cCtrls = document.getElementById('case-ctrls');
  const bCtrls = document.getElementById('bk-ctrls');
  btnCase.onclick = () => { jewelGroup.visible = true; bookletRoot.visible = false; btnCase.classList.add('active'); btnBk.classList.remove('active'); cCtrls.classList.remove('hidden'); bCtrls.classList.add('hidden'); flyTo([0,1.5,25]); };
  btnBk.onclick = () => { jewelGroup.visible = false; bookletRoot.visible = true; btnBk.classList.add('active'); btnCase.classList.remove('active'); cCtrls.classList.add('hidden'); bCtrls.classList.remove('hidden'); flyTo([0,1.5, DATA.config==='jewel-6'?42:32]); };
}
on('btn-bk-out', () => flyTo([0,1.5, (DATA.config==='jewel-6'||isBrochure)?40:32]));
on('btn-bk-in', () => flyTo([0,1.5, (DATA.config==='jewel-6'||isBrochure)?-40:-32]));
const fSl = document.getElementById('fold-slider');
if (fSl) fSl.oninput = (e) => { const v = +e.target.value; foldAmt = (100 - v) / 100; document.getElementById('fold-pct').textContent = v===0?'Folded':(v===100?'Flat':v+'%'); };

function animate() {
  requestAnimationFrame(animate);
  curLid += ((lidOpen ? -Math.PI*0.66 : 0) - curLid) * 0.09;
  jewelLidPivot.rotation.y = curLid; usbLidPivot.rotation.y = curLid;
  curLift += ((lifted ? 1 : 0) - curLift) * 0.08;
  if (isJewel) {
    discGroup.position.set(HUB_X + curLift*10.2, curLift*0.8, -0.16 + curLift*4.2);
    discGroup.rotation.y = curLift * -0.28; discGroup.rotation.x = curLift * -0.06;
    if (spinning) discGroup.rotation.z -= 0.015;
    if (b2) b2.rotation.y = foldAmt * Math.PI;
    if (b4LeftPivot) { b4LeftPivot.rotation.y = -foldAmt*Math.PI; b4LeftPivot.position.z = -foldAmt*0.10; bookletRoot.position.x = -foldAmt*6.0; }
    if (b6MidPivot && b6FarLeftPivot) {
      if (DATA.foldStyle === 'zfold') {
        b6MidPivot.rotation.y = -foldAmt*Math.PI; b6MidPivot.position.z = -foldAmt*0.10;
        b6FarLeftPivot.rotation.y = foldAmt*Math.PI; b6FarLeftPivot.position.z = foldAmt*0.10;
      } else {
        const fL = Math.min(1, foldAmt*1.35), fM = Math.max(0, (foldAmt-0.18)/0.82);
        b6MidPivot.rotation.y = -fM*Math.PI; b6MidPivot.position.z = -fM*0.20;
        b6FarLeftPivot.rotation.y = -fL*Math.PI; b6FarLeftPivot.position.z = -fL*0.10;
      }
      bookletRoot.position.x = -foldAmt*12.0;
    }
  } else if (isUsb) {
    usbDriveGroup.position.set(curLift*8.6, -0.75 + curLift*0.85, -0.28 + curLift*4.5);
    if (spinning) { usbDriveGroup.rotation.y += 0.016; usbDriveGroup.rotation.x = 0.22; }
    else { usbDriveGroup.rotation.y += (curLift*0.35 - usbDriveGroup.rotation.y)*0.08; usbDriveGroup.rotation.x += (curLift*-0.18 - usbDriveGroup.rotation.x)*0.08; }
  } else if (isGreeting) {
    const tA = lidOpen ? 0.25 : Math.PI - 0.04;
    cardLidPivot.rotation.y += (tA - cardLidPivot.rotation.y) * 0.09;
    cardLidPivot.position.z = (cardLidPivot.rotation.y / Math.PI) * 0.16;
    cardDiscGroup.position.set(5.0 + curLift*8.5, -0.3 + curLift*0.5, 0.08 + curLift*3.8);
    if (spinning) cardDiscGroup.rotation.z -= 0.015;
  } else if (isBrochure) {
    if (DATA.foldStyle === 'zfold') {
      broMidPivot.rotation.y = -foldAmt*Math.PI; broMidPivot.position.z = -foldAmt*0.10;
      broFarLeftPivot.rotation.y = foldAmt*Math.PI; broFarLeftPivot.position.z = foldAmt*0.10;
    } else {
      const fL = Math.min(1, foldAmt*1.35), fM = Math.max(0, (foldAmt-0.18)/0.82);
      broMidPivot.rotation.y = -fM*Math.PI; broMidPivot.position.z = -fM*0.20;
      broFarLeftPivot.rotation.y = -fL*Math.PI; broFarLeftPivot.position.z = -fL*0.10;
    }
    brochureGroup.position.x = -foldAmt*7.33;
  } else if (isBiz) {
    if (spinning) bizGroup.rotation.y += 0.012;
  }
  if (camT && ctrlT) { camera.position.lerp(camT, 0.08); controls.target.lerp(ctrlT, 0.08); if (camera.position.distanceTo(camT) < 0.08) { camT = ctrlT = null; } }
  controls.update(); renderer.render(scene, camera);
}
animate();
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
</script>
</body>
</html>`;
}

export function downloadTextFile(filename, text, mime = 'text/html') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadDataUrl(filename, dataUrl) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
