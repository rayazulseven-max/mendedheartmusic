import * as THREE from 'three';
import Lenis from 'lenis';

// Easing helpers matching box-set.html choreography
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const cubicBezier = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
};

/**
 * Interactive cursor-repelling monospace particle text canvas (.tex)
 * Adapted from box-set.html for Ray Azul Studio x MHM collab.
 */
function initParticleCanvas(canvas, reducedMotion) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const phrase =
    'RAY AZUL STUDIO × MENDED HEART MUSIC  •  3D PACKAGING PROOF STUDIO  •  221 STREET  •  600 DPI PRINT READY  •  JEWEL CASE  •  USB CLAMSHELL  •  ROLL & Z-FOLD  •  ';

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let glyphs = [];
  const pointer = { x: -9999, y: -9999, active: false, impulse: 0 };

  function buildGrid() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const fontSize = width < 640 ? 11 : 13;
    const cellW = fontSize * 0.72;
    const cellH = fontSize * 1.85;
    const cols = Math.ceil(width / cellW) + 1;
    const rows = Math.ceil(height / cellH) + 1;

    glyphs = [];
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const rowOffset = (r * 11) % phrase.length;
      for (let c = 0; c < cols; c++) {
        const ch = phrase[(c + rowOffset) % phrase.length];
        if (ch !== ' ') {
          glyphs.push({
            ch,
            ox: c * cellW + cellW * 0.5,
            oy: r * cellH + cellH * 0.65,
            x: c * cellW + cellW * 0.5,
            y: r * cellH + cellH * 0.65,
            vx: 0,
            vy: 0,
            energy: 0,
            fontSize,
          });
        }
        idx++;
      }
    }
    if (reducedMotion) drawStatic();
  }

  function drawStatic() {
    ctx.clearRect(0, 0, width, height);
    if (!glyphs.length) return;
    ctx.font = `500 ${glyphs[0].fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(241, 241, 238, 0.14)';
    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      ctx.fillText(g.ch, g.ox, g.oy);
    }
  }

  let rafId = 0;
  let visible = true;

  function step() {
    rafId = requestAnimationFrame(step);
    if (!visible || reducedMotion || !glyphs.length) return;

    ctx.clearRect(0, 0, width, height);
    ctx.font = `500 ${glyphs[0].fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const radius = pointer.impulse > 0.05 ? 210 : 135;
    const rSq = radius * radius;
    const pushBase = 1.45 + pointer.impulse * 5.2;
    pointer.impulse *= 0.88;

    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      if (pointer.active) {
        const dx = g.x - pointer.x;
        const dy = g.y - pointer.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < rSq && dSq > 0.01) {
          const dist = Math.sqrt(dSq);
          const force = (1 - dist / radius) * pushBase;
          g.vx += (dx / dist) * force;
          g.vy += (dy / dist) * force;
        }
      }
      // Spring return + damping (box-set.html 0.84 damping)
      g.vx = (g.vx + (g.ox - g.x) * 0.12) * 0.84;
      g.vy = (g.vy + (g.oy - g.y) * 0.12) * 0.84;
      g.x += g.vx;
      g.y += g.vy;

      const disp = Math.hypot(g.x - g.ox, g.y - g.oy);
      const t = clamp01(disp / 24);
      g.energy = lerp(g.energy, t, 0.25);

      if (g.energy > 0.04) {
        // Pure monochrome shift: muted gray to crisp bright white
        const a = lerp(0.15, 0.95, g.energy);
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      }
      ctx.fillText(g.ch, g.x, g.y);
    }
  }

  const host = canvas.parentElement || window;
  const onMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = pointer.x >= -40 && pointer.x <= rect.width + 40 && pointer.y >= -40 && pointer.y <= rect.height + 40;
  };
  const onLeave = () => {
    pointer.active = false;
  };
  const onDown = (e) => {
    onMove(e);
    if (pointer.active) pointer.impulse = 1.0;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  host.addEventListener('pointerleave', onLeave, { passive: true });

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.01 }
  );
  io.observe(canvas);

  const ro = new ResizeObserver(buildGrid);
  ro.observe(canvas);

  buildGrid();
  if (!reducedMotion) rafId = requestAnimationFrame(step);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    host.removeEventListener('pointerleave', onLeave);
    io.disconnect();
    ro.disconnect();
  };
}

/**
 * Create a crisp Swiss-editorial disc label texture for the 5 choreographed CDs.
 */
function makeCollabDiscTexture(index) {
  const labels = [
    { num: '01', title: '2-PANEL', sub: 'JEWEL CASE', accent: '#ffffff', bg: '#101012' },
    { num: '02', title: '4-PANEL', sub: 'BIFOLD BOOKLET', accent: '#e4e4e7', bg: '#151518' },
    { num: '03', title: '6-PANEL', sub: 'ROLL & Z-FOLD', accent: '#ffffff', bg: '#0f0f11' },
    { num: '04', title: 'USB CASE', sub: 'CLAMSHELL', accent: '#d4d4d8', bg: '#141417' },
    { num: '05', title: 'TRI-FOLD', sub: '8.5×11 BROCHURE', accent: '#ffffff', bg: '#121214' },
  ];
  const cfg = labels[index % labels.length];
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Base disc fill
  ctx.fillStyle = cfg.bg;
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.fill();

  // Concentric technical rings
  ctx.strokeStyle = 'rgba(241, 241, 238, 0.14)';
  ctx.lineWidth = 2;
  [240, 212, 165, 118, 86].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Accent arc
  ctx.strokeStyle = cfg.accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, -Math.PI * 0.72, -Math.PI * 0.12);
  ctx.stroke();

  // Collab header text
  ctx.fillStyle = '#f1f1ee';
  ctx.font = '700 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RAY AZUL × MHM', cx, 112);

  ctx.fillStyle = cfg.accent;
  ctx.font = '800 42px "Bricolage Grotesque", sans-serif';
  ctx.fillText(cfg.num, cx, 162);

  ctx.fillStyle = '#f1f1ee';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText(cfg.title, cx, 368);

  ctx.fillStyle = 'rgba(241, 241, 238, 0.65)';
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  ctx.fillText(cfg.sub, cx, 396);

  // Center hub cutout ring
  ctx.fillStyle = '#07080a';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = cfg.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Fixed transparent Three.js scroll-choreography stage (.collab-scene)
 * Mirrors box-set.html's hero collect->close->dock, tier-row mini-disc alignment,
 * and spec-section glyphbox orbital choreography.
 */
function initScroll3DStage(container) {
  if (!container) return { update: () => {}, setHidden: () => {} };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 14);

  // Pure neutral monochrome studio rim & key lights
  scene.add(new THREE.AmbientLight(0xffffff, 0.78));
  const key = new THREE.DirectionalLight(0xffffff, 1.55);
  key.position.set(6, 8, 10);
  scene.add(key);

  const rimLeft = new THREE.DirectionalLight(0xe4e4e7, 0.9);
  rimLeft.position.set(-8, -4, 6);
  scene.add(rimLeft);

  const rimBack = new THREE.DirectionalLight(0xd4d4d8, 0.65);
  rimBack.position.set(-4, 7, -6);
  scene.add(rimBack);

  // --- Transparent Jewel Case Assembly ---
  const caseRoot = new THREE.Group();
  scene.add(caseRoot);

  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.82,
    transparent: true,
    opacity: 0.42,
    ior: 1.49,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x121418,
    roughness: 0.35,
    metalness: 0.4,
  });

  const edgeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    emissive: 0xffffff,
    emissiveIntensity: 0.12,
    roughness: 0.25,
    metalness: 0.35,
  });

  // Base tray (front face at z = -0.14)
  const baseTray = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.05, 0.16), trayMat);
  baseTray.position.z = -0.22;
  caseRoot.add(baseTray);

  // Spine strip (connects base tray at -0.30 to lid at +0.26)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.05, 0.56), edgeAccentMat);
  spine.position.set(-1.68, 0, -0.02);
  caseRoot.add(spine);

  // Center rosette hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.16, 24), trayMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0.12, 0, -0.06);
  caseRoot.add(hub);

  // Hinged front acrylic lid (sits cleanly at z = +0.24 so discs never clip it)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-1.66, 0, 0.24);
  caseRoot.add(lidPivot);

  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(3.38, 3.05, 0.05), acrylicMat);
  lidMesh.position.set(1.69, 0, 0);
  lidPivot.add(lidMesh);

  // Thin crisp wireframe edge on lid for Swiss technical feel
  const lidEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(3.38, 3.05, 0.05)),
    new THREE.LineBasicMaterial({ color: 0xf1f1ee, transparent: true, opacity: 0.34 })
  );
  lidEdges.position.copy(lidMesh.position);
  lidPivot.add(lidEdges);

  // --- 5 Floating Collab CD Discs ---
  // Bake rotateX(PI/2) into geometry so the flat disc face is permanently +Z
  // and spinning around its own spindle is strictly rotation.z (no coin-flipping!)
  const discGeo = new THREE.CylinderGeometry(1.14, 1.14, 0.022, 48);
  discGeo.rotateX(Math.PI / 2);
  const discs = [];
  for (let i = 0; i < 5; i++) {
    const labelTex = makeCollabDiscTexture(i);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xd8d5cd, metalness: 0.85, roughness: 0.2 });
    const topMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.28, metalness: 0.22 });
    const botMat = new THREE.MeshStandardMaterial({ color: 0x8a929e, metalness: 0.92, roughness: 0.14 });
    const mesh = new THREE.Mesh(discGeo, [sideMat, topMat, botMat]);
    scene.add(mesh);
    discs.push(mesh);
  }

  // Reusable math objects for flush quaternion alignment
  const tmpLocal = new THREE.Vector3();
  const tmpStartQ = new THREE.Quaternion();
  const tmpEndQ = new THREE.Quaternion();
  const tmpSpinQ = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const zAxis = new THREE.Vector3(0, 0, 1);

  let isHidden = false;
  let clockT = 0;

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  // Convert normalized viewport coords (0..1) to world space at z=0
  function ndcToWorld(nx, ny) {
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const h = 2 * Math.tan(vFov / 2) * camera.position.z;
    const w = h * camera.aspect;
    return { x: (nx - 0.5) * w, y: (0.5 - ny) * h, w, h };
  }

  function update(state, dt) {
    if (isHidden || !state.visible) {
      container.style.opacity = '0';
      return;
    }
    clockT += dt;
    container.style.opacity = String(state.opacity.toFixed(3));

    const { act, heroP, tierP, specP, glyphRect, tierCellRects } = state;
    const aspectScale = window.innerWidth < 768 ? 0.66 : 1.0;

    if (act === 'hero') {
      // Act 1: Hero collect (0..0.48) -> close (0.48..0.78) -> dock (0.78..1.0)
      caseRoot.visible = true;
      const collectT = easeInOutCubic(heroP / 0.48);
      const closeT = easeInOutCubic((heroP - 0.48) / 0.3);
      const dockT = easeInOutCubic((heroP - 0.78) / 0.22);

      // Case glides from right-center into center-bottom dock
      const caseX = lerp(2.1 * aspectScale, 0, dockT);
      const caseY = lerp(0.15, -1.65 * aspectScale, dockT) + Math.sin(clockT * 1.4) * 0.08;
      const caseZ = lerp(0, 1.2, dockT);
      caseRoot.position.set(caseX, caseY, caseZ);
      caseRoot.scale.setScalar(lerp(0.95, 0.82, dockT) * aspectScale);
      caseRoot.rotation.set(
        lerp(0.24, 0.14, dockT),
        lerp(-0.42, 0.22 * Math.sin(clockT * 0.6), closeT),
        lerp(-0.08, 0, dockT)
      );

      // Lid swings open -> closed
      lidPivot.rotation.y = lerp(-Math.PI * 0.76, 0, closeT);
      caseRoot.updateMatrixWorld(true);

      // 5 discs sweep along diagonal and seat flush inside the case cavity (zero clipping)
      for (let i = 0; i < 5; i++) {
        const d = discs[i];
        d.visible = true;
        const stagger = clamp01((collectT - i * 0.065) / 0.68);
        const e = easeOutCubic(stagger);
        const startX = (-4.5 + i * 1.12) * aspectScale;
        const startY = (2.15 - i * 0.72) * aspectScale;
        const startZ = 2.6 - i * 0.32;

        // Exact local slot inside the case cavity: z from -0.07 to +0.05 (well behind lid at +0.24)
        tmpLocal.set(0.12, 0, -0.07 + i * 0.028).applyMatrix4(caseRoot.matrixWorld);

        d.position.set(
          lerp(startX, tmpLocal.x, e),
          lerp(startY, tmpLocal.y, e) + Math.sin(clockT * 1.6 + i) * 0.06 * (1 - e),
          lerp(startZ, tmpLocal.z, e)
        );
        d.scale.setScalar(lerp(0.86, caseRoot.scale.x, e));

        // Slerp smoothly from gentle floating tilt into exact case plane + in-plane Z spindle spin
        tmpEuler.set(0.22, -0.32 + i * 0.09, clockT * (0.45 + i * 0.06));
        tmpStartQ.setFromEuler(tmpEuler);
        const spinAngle = clockT * (0.55 + i * 0.08) * (1 - closeT * 0.85);
        tmpSpinQ.setFromAxisAngle(zAxis, spinAngle);
        tmpEndQ.copy(caseRoot.quaternion).multiply(tmpSpinQ);
        d.quaternion.copy(tmpStartQ).slerp(tmpEndQ, e);
      }
    } else if (act === 'tier') {
      // Act 2: 5 discs align precisely inside the right side of each actual .tcell card
      caseRoot.visible = false;
      const enterT = easeOutCubic(tierP);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      for (let i = 0; i < 5; i++) {
        const d = discs[i];
        const cr = tierCellRects && tierCellRects[i];
        if (!cr || cr.width < 120) {
          d.visible = false;
          continue;
        }
        d.visible = true;
        const nx = (cr.right - Math.min(44, cr.width * 0.2)) / vw;
        const ny = (cr.top + cr.height * 0.5) / vh;
        const target = ndcToWorld(nx, ny);
        const arcOffset = (1 - enterT) * (1.8 + i * 0.25);
        d.position.set(target.x, target.y + arcOffset, 0.5);
        d.scale.setScalar(0.25 * aspectScale);
        // Clean flat face-on orientation + proper Z spindle spin
        d.rotation.set(0.14, Math.sin(clockT + i) * 0.16, clockT * 0.75 + i * 0.6);
      }
    } else if (act === 'spec') {
      // Act 4: Spec section — discs sweep along cubic Bézier arcs around the .glyphbox crop-mark frame
      caseRoot.visible = true;
      const gx = glyphRect ? (glyphRect.left + glyphRect.width * 0.5) / window.innerWidth : 0.74;
      const gy = glyphRect ? (glyphRect.top + glyphRect.height * 0.5) / window.innerHeight : 0.52;
      const center = ndcToWorld(clamp01(gx), clamp01(gy));

      const spinT = easeInOutCubic(specP);
      caseRoot.position.set(center.x, center.y, -0.5);
      caseRoot.scale.setScalar(0.68 * aspectScale);
      caseRoot.rotation.set(0.16, spinT * Math.PI * 2 + clockT * 0.22, 0.05);
      lidPivot.rotation.y = -Math.PI * 0.45 * Math.sin(specP * Math.PI);

      for (let i = 0; i < 5; i++) {
        const d = discs[i];
        d.visible = true;
        const angle = (i / 5) * Math.PI * 2 + clockT * 0.42 + specP * Math.PI * 1.4;
        const orbitR = lerp(2.6, 1.65, easeInOutCubic(specP)) * aspectScale;
        const bx = cubicBezier(center.x - 3.5, center.x - 1.2, center.x + Math.cos(angle) * orbitR, center.x + Math.cos(angle) * orbitR, clamp01(specP * 1.6));
        const by = cubicBezier(center.y + 2.4, center.y + 1.5, center.y + Math.sin(angle) * orbitR, center.y + Math.sin(angle) * orbitR, clamp01(specP * 1.6));
        d.position.set(bx, by, Math.sin(angle) * 0.7 + 0.9);
        d.scale.setScalar(0.35 * aspectScale);
        d.rotation.set(0.18, Math.cos(angle) * 0.25, clockT * 0.85 + i);
      }
    }

    renderer.render(scene, camera);
  }

  return {
    update,
    setHidden(h) {
      isHidden = h;
      container.style.display = h ? 'none' : 'block';
    },
    destroy() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}

/**
 * Initialize all box-set.html editorial movements, Lenis smooth scroll,
 * word-by-word lede lighting, count-up cards, copy buttons, and 3D scroll choreography.
 */
export function initScrollChoreography() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Split .lede paragraphs into word spans for progressive scroll lighting
  const ledeWords = [];
  document.querySelectorAll('.lede').forEach((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && n.nodeValue.trim()) textNodes.push(n);
    }
    textNodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      const parts = node.nodeValue.split(/(\s+)/);
      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement('span');
          span.className = 'w';
          span.textContent = part;
          if (reducedMotion) span.style.opacity = '1';
          frag.appendChild(span);
          ledeWords.push(span);
        }
      });
      node.parentNode.replaceChild(frag, node);
    });
  });

  // 2. IntersectionObserver reveals (.rv -> .in) + count-up numbers + tierrow wipe
  const revealObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('in');

        // Count-up numeric cards
        el.querySelectorAll('[data-count]').forEach((numEl) => {
          if (numEl.dataset.counted) return;
          numEl.dataset.counted = '1';
          const target = Number(numEl.dataset.count) || 0;
          const pad = Number(numEl.dataset.pad) || 0;
          const suffix = numEl.dataset.suffix || '';
          if (reducedMotion) {
            numEl.textContent = String(target).padStart(pad, '0') + suffix;
            return;
          }
          const start = performance.now();
          const dur = 1100;
          const tick = (now) => {
            const t = clamp01((now - start) / dur);
            const val = Math.round(target * easeOutCubic(t));
            numEl.textContent = String(val).padStart(pad, '0') + suffix;
            if (t < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });

        revealObs.unobserve(el);
      });
    },
    { threshold: 0.18 }
  );

  document.querySelectorAll('.rv').forEach((el) => revealObs.observe(el));

  // 3. Copy buttons in the Swiss spec sheet
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.copy;
      if (!val) return;
      navigator.clipboard?.writeText(val).catch(() => {});
      const prev = btn.textContent;
      btn.textContent = 'COPIED';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove('copied');
      }, 1400);
    });
  });

  // 4. Interactive tierrow hover/click jumps to that 3D template in #studio
  const tierCells = document.querySelectorAll('.tierrow .tcell');
  tierCells.forEach((cell) => {
    cell.addEventListener('mouseenter', () => {
      tierCells.forEach((c) => c.classList.remove('on'));
      cell.classList.add('on');
    });
  });

  // 5. Particle typography canvases (.tex)
  const cleanups = [];
  document.querySelectorAll('canvas.tex').forEach((cv) => {
    cleanups.push(initParticleCanvas(cv, reducedMotion));
  });

  // 6. Lenis smooth scroll
  let lenis = null;
  if (!reducedMotion) {
    lenis = new Lenis({
      duration: 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      prevent: (node) => Boolean(node.closest('[data-lenis-prevent]')),
    });
  }

  // Smooth anchor jumps
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target, { duration: 1.15, offset: -84 });
      } else {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // 7. 3D Scroll Overlay Stage
  const overlayEl = document.getElementById('collab-scene');
  const stage3d = !reducedMotion ? initScroll3DStage(overlayEl) : { update: () => {}, setHidden: () => {} };

  const progBar = document.getElementById('scroll-prog');
  const heroEl = document.getElementById('top');
  const aboutEl = document.getElementById('about');
  const tierEl = document.getElementById('tier-row');
  const tierCellNodes = Array.from(document.querySelectorAll('#tier-row .tcell'));
  const studioEl = document.getElementById('studio');
  const studioWorkbenchEl = document.getElementById('studio-workbench');
  const specEl = document.getElementById('spec');
  const glyphBox = document.getElementById('glyph-box');
  const stackLeft = document.querySelector('.stack2 .sl');
  const stackRight = document.querySelector('.stack2 .sr');

  // Clean one-shot scroll-lock snap when arriving at the full 3D Proof Studio workbench
  let lastScrollY = window.scrollY || 0;
  let snapCooldownUntil = 0;
  let wasLockedOnStudio = false;

  let lastTime = performance.now();
  let paused = false;

  function raf(now) {
    requestAnimationFrame(raf);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (paused) return;
    if (lenis) lenis.raf(now);

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const scrollDelta = scrollY - lastScrollY;
    lastScrollY = scrollY;

    if (!reducedMotion && studioWorkbenchEl && now > snapCooldownUntil) {
      const wbRect = studioWorkbenchEl.getBoundingClientRect();
      // Snap cleanly when scrolling down into the workbench (within 180px of top)
      // or scrolling up back into it from #spec, so the entire 3D proof fills 100% of the screen.
      const enteringDown = scrollDelta > 1.5 && wbRect.top > 6 && wbRect.top < 190;
      const enteringUp = scrollDelta < -1.5 && wbRect.top < -6 && wbRect.top > -190;
      if ((enteringDown || enteringUp) && !wasLockedOnStudio) {
        wasLockedOnStudio = true;
        snapCooldownUntil = now + 950;
        if (lenis) {
          lenis.scrollTo(studioWorkbenchEl, { duration: 0.55, lock: true });
        } else {
          studioWorkbenchEl.scrollIntoView({ behavior: 'smooth' });
        }
      } else if (Math.abs(wbRect.top) > 220) {
        wasLockedOnStudio = false;
      }
    }
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const globalP = clamp01(scrollY / maxScroll);
    if (progBar) progBar.style.setProperty('--p', globalP.toFixed(4));

    const vh = window.innerHeight;

    // Hero parallax + scroll progress
    let heroP = 0;
    if (heroEl) {
      const r = heroEl.getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      heroP = clamp01(-r.top / span);
      heroEl.style.setProperty('--sy', `${(heroP * -72).toFixed(1)}px`);
    }

    // Word-by-word .lede lighting
    if (!reducedMotion && aboutEl && ledeWords.length) {
      const r = aboutEl.getBoundingClientRect();
      const ledeP = clamp01((vh * 0.82 - r.top) / (vh * 0.92));
      const total = ledeWords.length;
      for (let i = 0; i < total; i++) {
        const wStart = (i / total) * 0.78;
        const wEnd = wStart + 0.22;
        const lit = clamp01((ledeP - wStart) / (wEnd - wStart));
        ledeWords[i].style.opacity = (0.14 + 0.86 * lit).toFixed(3);
      }
    }

    // Studio entrance opposing horizontal slide-in (.stack2)
    if (studioEl && stackLeft && stackRight) {
      const r = studioEl.getBoundingClientRect();
      const enter = easeOutCubic(clamp01((vh * 0.95 - r.top) / (vh * 0.65)));
      const offset = (1 - enter) * 7;
      stackLeft.style.transform = `translate3d(${(-offset).toFixed(2)}vw, 0, 0)`;
      stackRight.style.transform = `translate3d(${offset.toFixed(2)}vw, 0, 0)`;
    }

    // Spec section parallax (--gy)
    let specP = 0;
    let specVisible = false;
    if (specEl) {
      const r = specEl.getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      specP = clamp01((vh * 0.5 - r.top) / (span + vh * 0.5));
      specVisible = r.top < vh * 0.88 && r.bottom > vh * 0.12;
      specEl.style.setProperty('--gy', `${((specP - 0.5) * -54).toFixed(1)}px`);
    }

    // Determine active 3D overlay act (fades out cleanly inside interactive #studio)
    let act = 'hero';
    let visible = false;
    let opacity = 0;
    let tierP = 0;
    let tierCellRects = null;
    let glyphRect = null;

    const studioRect = studioEl ? studioEl.getBoundingClientRect() : null;
    const inStudio = studioRect ? studioRect.top < vh * 0.35 && studioRect.bottom > vh * 0.45 : false;

    if (!inStudio) {
      if (heroEl && heroEl.getBoundingClientRect().bottom > vh * 0.18) {
        act = 'hero';
        visible = true;
        const fadeOut = clamp01((heroEl.getBoundingClientRect().bottom - vh * 0.18) / (vh * 0.42));
        opacity = fadeOut;
      } else if (tierEl && tierEl.getBoundingClientRect().top < vh * 0.92 && tierEl.getBoundingClientRect().bottom > vh * 0.08) {
        act = 'tier';
        visible = true;
        const tr = tierEl.getBoundingClientRect();
        tierCellRects = tierCellNodes.map((node) => node.getBoundingClientRect());
        tierP = clamp01((vh * 0.88 - tr.top) / (vh * 0.6));
        const fadeOut = clamp01((tr.bottom - vh * 0.08) / (vh * 0.3));
        opacity = Math.min(easeOutCubic(tierP), fadeOut) * 0.92;
      } else if (specVisible) {
        act = 'spec';
        visible = true;
        glyphRect = glyphBox ? glyphBox.getBoundingClientRect() : null;
        const sr = specEl.getBoundingClientRect();
        const fadeIn = clamp01((vh * 0.88 - sr.top) / (vh * 0.32));
        opacity = fadeIn * 0.92;
      }
    }

    stage3d.update({ act, heroP, tierP, specP, visible, opacity, tierCellRects, glyphRect }, dt);
  }

  requestAnimationFrame(raf);

  return {
    scrollTo(target, opts = {}) {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (!el) return;
      if (lenis) lenis.resize();
      if (opts.immediate) {
        const y = el.getBoundingClientRect().top + (window.scrollY || 0);
        wasLockedOnStudio = true;
        snapCooldownUntil = performance.now() + 950;
        window.scrollTo({ top: y, left: 0, behavior: 'instant' });
        if (lenis) {
          lenis.resize();
          lenis.scrollTo(y, { immediate: true, force: true });
        }
        lastScrollY = y;
        return;
      }
      if (lenis) lenis.scrollTo(el, { duration: 1.1 });
      else el.scrollIntoView({ behavior: 'smooth' });
    },
    jumpToY(y) {
      const targetY = Math.max(0, y || 0);
      wasLockedOnStudio = true;
      snapCooldownUntil = performance.now() + 950;
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(targetY, { immediate: true, force: true });
      }
      lastScrollY = targetY;
    },
    setPaused(isPaused) {
      paused = isPaused;
      if (lenis) {
        if (isPaused) {
          lenis.stop();
        } else {
          lenis.resize();
          lenis.start();
        }
      }
      stage3d.setHidden(isPaused);
    },
    destroy() {
      cleanups.forEach((fn) => fn());
      if (lenis) lenis.destroy();
      stage3d.destroy();
    },
  };
}
