import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Interactive 3D Packaging Proof Engine
 * Supports:
 *  - 'jewel-2' : 2-Panel Jewel Case (single double-sided insert card)
 *  - 'jewel-4' : 4-Panel Jewel Case (bifold booklet)
 *  - 'jewel-6' : 6-Panel Jewel Case (3-panel roll-fold booklet)
 *  - 'usb-case': USB Presentation Case (wraparound sleeve + EVA foam tray + 3D USB flash drive)
 */
export class ProofStudioScene {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 220);
    this.camera.position.set(0, 1.5, 25);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true, // enables instant PNG snapshot export
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 9;
    this.controls.maxDistance = 60;
    // The marketing page keeps wheel for scrolling. /studio and client preview zoom on bare scroll.
    this.controls.enableZoom = false;
    this._onWheel = (e) => {
      const zoomFree = document.body.classList.contains('client-mode')
        || document.documentElement.classList.contains('route-studio');
      if (!zoomFree && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      const factor = e.deltaY > 0 ? 1.09 : 0.915;
      this.zoomBy(factor);
    };
    this.renderer.domElement.addEventListener('wheel', this._onWheel, { passive: false });

    // Animation & interaction state
    this.config = 'jewel-4';
    this.viewMode = 'case'; // 'case' | 'booklet'
    this.lidOpen = false;
    this.mediaLifted = false;
    this.mediaHidden = false;
    this.mediaSpinning = false;
    this.foldAmount = 0; // 0 = flat unfolded, 1 = folded closed
    this.foldStyle = 'roll'; // 'roll' (C-fold) | 'zfold' (accordion Z-fold)
    this.trayColor = 'clear'; // 'clear' | 'black' | 'white'
    this.caseFinish = 'crystal'; // 'crystal' | 'smoked' | 'frosted'
    this.usbFinish = 'matte-black'; // 'matte-black' | 'silver' | 'gold' | 'navy'
    this.paperFinish = 'matte'; // 'matte' | 'glossy' | 'satin'
    this.showGreetingDisc = true;

    this._curLid = 0;
    this._curLift = 0;
    this._camTarget = null;
    this._ctrlTarget = null;
    this.controls.addEventListener('start', () => {
      this._camTarget = null;
      this._ctrlTarget = null;
    });

    this.loader = new THREE.TextureLoader();
    this.textures = {};
    this.materials = {};

    this._setupLights();
    this._initMaterials();
    this._buildJewelCase();
    this._buildUsbCase();
    this._buildBooklet();
    this._buildGreetingCard();
    this._buildBrochure();
    this._buildBusinessCard();

    this.setConfig(this.config);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this._animate();
  }

  _setupLights() {
    this.ambient = new THREE.AmbientLight(0xdce4f5, 0.72);
    this.scene.add(this.ambient);

    const key = new THREE.DirectionalLight(0xfff6e8, 1.85);
    key.position.set(14, 18, 22);
    key.castShadow = true;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x90b4e8, 0.95);
    fill.position.set(-18, 8, 12);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe1b0, 1.15);
    rim.position.set(4, 10, -20);
    this.scene.add(rim);

    const under = new THREE.DirectionalLight(0x6c7c96, 0.45);
    under.position.set(0, -16, 10);
    this.scene.add(under);
  }

  _initMaterials() {
    this.acrylicMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.20,
      roughness: 0.08,
      metalness: 0.0,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    });

    this.acrylicEdgeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8e2ee,
      transparent: true,
      opacity: 0.48,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
    });

    this.trayMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8e2ee,
      transparent: true,
      opacity: 0.34,
      roughness: 0.18,
      metalness: 0.04,
      clearcoat: 0.85,
    });

    this.usbBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1c1f24,
      roughness: 0.42,
      metalness: 0.35,
    });

    this.usbMetalMat = new THREE.MeshStandardMaterial({
      color: 0xd8dde6,
      roughness: 0.22,
      metalness: 0.92,
    });

    // Clear/frosted polypropylene shell material for Kenny's real USB clamshell case
    this.polyCaseMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef3f8,
      transparent: true,
      opacity: 0.30,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.7,
      clearcoatRoughness: 0.22,
      depthWrite: false,
    });

    this.polyClipMat = new THREE.MeshPhysicalMaterial({
      color: 0xe4ecf4,
      transparent: true,
      opacity: 0.52,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.85,
    });

    // Named paper/artwork materials updated live on upload
    const keys = [
      'front',
      'insideFront',
      'bookletBack',
      'insideBack',
      'rollFlapOut',
      'rollFlapIn',
      'trayBack',
      'trayInside',
      'spineLeft',
      'spineRight',
      'usbFace',
      'cardFront',
      'cardBack',
      'cardInLeft',
      'cardInRight',
      'broOutLeft',
      'broOutCenter',
      'broOutRight',
      'broInLeft',
      'broInCenter',
      'broInRight',
      'bizFront',
      'bizBack',
    ];
    for (const k of keys) {
      this.materials[k] = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.02,
      });
    }

    this.materials.discFace = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.32,
      metalness: 0.12,
    });
  }

  _makeDiscAlphaTexture(dataUrl, callback) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 1024;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      // Cover-crop square
      const s = Math.min(img.width, img.height);
      const sx = (img.width - s) / 2;
      const sy = (img.height - s) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size);
      // Punch 15mm center hole out of 120mm disc
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, (size / 2) * (15 / 120), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      callback(tex);
    };
    img.src = dataUrl;
  }

  setTexture(slot, dataUrl) {
    if (!this.materials[slot]) return;
    if (slot === 'discFace') {
      this._makeDiscAlphaTexture(dataUrl, (tex) => {
        if (this.textures[slot]) this.textures[slot].dispose();
        this.textures[slot] = tex;
        this.materials[slot].map = tex;
        this.materials[slot].needsUpdate = true;
      });
      return;
    }
    this.loader.load(dataUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      if (this.textures[slot]) this.textures[slot].dispose();
      this.textures[slot] = tex;
      this.materials[slot].map = tex;
      this.materials[slot].needsUpdate = true;
    });
  }

  setAllTextures(texMap) {
    for (const [k, v] of Object.entries(texMap)) {
      if (v) this.setTexture(k, v);
    }
  }

  // =========================================================================
  // 1. JEWEL CASE (2-Panel, 4-Panel, 6-Panel)
  // =========================================================================
  _buildJewelCase() {
    const CASE_W = 14.2;
    const CASE_H = 12.5;
    const CASE_D = 1.0;
    const TRAY_W = 13.66;
    const TRAY_H = 11.75;
    const SPINE_W = 0.635;

    this.jewelGroup = new THREE.Group();
    this.scene.add(this.jewelGroup);

    // Outside back tray art
    const backArt = new THREE.Mesh(
      new THREE.PlaneGeometry(TRAY_W, TRAY_H),
      this.materials.trayBack
    );
    backArt.position.set(0, 0, -CASE_D / 2 + 0.06);
    backArt.rotation.y = Math.PI;
    this.jewelGroup.add(backArt);

    // Inside tray art (visible through clear tray)
    this.insideTrayArtMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(TRAY_W, TRAY_H),
      this.materials.trayInside
    );
    this.insideTrayArtMesh.position.set(0, 0, -CASE_D / 2 + 0.09);
    this.jewelGroup.add(this.insideTrayArtMesh);

    // Opaque tray bed (hidden when Clear Tray is selected, shown for Black/White tray)
    this.opaqueTrayBed = new THREE.Mesh(
      new THREE.BoxGeometry(TRAY_W + 0.1, TRAY_H + 0.1, 0.14),
      this.trayMat
    );
    this.opaqueTrayBed.position.set(0, 0, -CASE_D / 2 + 0.16);
    this.opaqueTrayBed.visible = false;
    this.jewelGroup.add(this.opaqueTrayBed);

    // Left & Right Spines (swapped relative to flat Outside Tray Card because back view mirrors left/right)
    const leftSpine = new THREE.Mesh(
      new THREE.PlaneGeometry(SPINE_W, TRAY_H),
      this.materials.spineRight
    );
    leftSpine.position.set(-CASE_W / 2 + 0.06, 0, -0.05);
    leftSpine.rotation.y = -Math.PI / 2;
    this.jewelGroup.add(leftSpine);

    const rightSpine = new THREE.Mesh(
      new THREE.PlaneGeometry(SPINE_W, TRAY_H),
      this.materials.spineLeft
    );
    rightSpine.position.set(CASE_W / 2 - 0.06, 0, -0.05);
    rightSpine.rotation.y = Math.PI / 2;
    this.jewelGroup.add(rightSpine);

    // Acrylic outer shell
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(CASE_W, CASE_H, 0.07), this.acrylicMat);
    backPlate.position.z = -CASE_D / 2;
    this.jewelGroup.add(backPlate);

    const topWall = new THREE.Mesh(new THREE.BoxGeometry(CASE_W, 0.14, CASE_D), this.acrylicEdgeMat);
    topWall.position.y = CASE_H / 2 - 0.07;
    this.jewelGroup.add(topWall);

    const botWall = new THREE.Mesh(new THREE.BoxGeometry(CASE_W, 0.14, CASE_D), this.acrylicEdgeMat);
    botWall.position.y = -CASE_H / 2 + 0.07;
    this.jewelGroup.add(botWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.10, CASE_H, CASE_D), this.acrylicEdgeMat);
    leftWall.position.x = -CASE_W / 2 + 0.05;
    this.jewelGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.10, CASE_H, CASE_D), this.acrylicEdgeMat);
    rightWall.position.x = CASE_W / 2 - 0.05;
    this.jewelGroup.add(rightWall);

    // Left ribbed hinge strip
    const hingeW = 1.22;
    this.hingeGroup = new THREE.Group();
    this.hingeGroup.position.set(-CASE_W / 2 + hingeW / 2 + 0.08, 0, 0.08);
    this.hingeBase = new THREE.Mesh(new THREE.BoxGeometry(hingeW, CASE_H - 0.2, 0.72), this.trayMat);
    this.hingeGroup.add(this.hingeBase);
    const ribGeo = new THREE.BoxGeometry(hingeW - 0.1, 0.045, 0.05);
    for (let y = -CASE_H / 2 + 0.45; y <= CASE_H / 2 - 0.45; y += 0.24) {
      const rib = new THREE.Mesh(ribGeo, this.trayMat);
      rib.position.set(0, y, 0.37);
      this.hingeGroup.add(rib);
    }
    this.jewelGroup.add(this.hingeGroup);

    // Hub rosette (offset +0.48 units right of tray center to clear hinge)
    this.hubX = 0.48;
    this.hubY = 0;
    const hubGroup = new THREE.Group();
    hubGroup.position.set(this.hubX, this.hubY, -CASE_D / 2 + 0.26);
    hubGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 12, 32), this.trayMat));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.22), this.trayMat);
      tooth.position.set(Math.cos(ang) * 0.56, Math.sin(ang) * 0.56, 0.04);
      tooth.rotation.z = ang;
      hubGroup.add(tooth);
    }
    this.jewelGroup.add(hubGroup);

    // CD Disc
    this.discGroup = new THREE.Group();
    this.discGroup.position.set(this.hubX, this.hubY, -CASE_D / 2 + 0.34);

    const discFront = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 12.0), this.materials.discFace);
    discFront.position.z = 0.025;
    this.discGroup.add(discFront);

    const discBack = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 5.98, 64),
      new THREE.MeshPhysicalMaterial({
        color: 0xd0d8e8,
        metalness: 0.92,
        roughness: 0.14,
        iridescence: 1.0,
        iridescenceIOR: 1.4,
        clearcoat: 1.0,
      })
    );
    discBack.rotation.y = Math.PI;
    discBack.position.z = -0.025;
    this.discGroup.add(discBack);

    const discRim = new THREE.Mesh(
      new THREE.CylinderGeometry(6.0, 6.0, 0.05, 64, 1, true),
      this.acrylicEdgeMat
    );
    discRim.rotation.x = Math.PI / 2;
    this.discGroup.add(discRim);
    this.jewelGroup.add(this.discGroup);

    // Hinged Front Lid
    const LID_PIVOT_X = -CASE_W / 2 + 1.22;
    const LID_W = CASE_W - 1.22;
    this.jewelLidPivot = new THREE.Group();
    this.jewelLidPivot.position.set(LID_PIVOT_X, 0, CASE_D / 2 - 0.06);

    const frontArt = new THREE.Mesh(new THREE.PlaneGeometry(12.05, 12.0), this.materials.front);
    frontArt.position.set(LID_W / 2 + 0.12, 0, -0.04);
    this.jewelLidPivot.add(frontArt);

    const insideFrontArt = new THREE.Mesh(
      new THREE.PlaneGeometry(12.05, 12.0),
      this.materials.insideFront
    );
    insideFrontArt.position.set(LID_W / 2 + 0.12, 0, -0.07);
    insideFrontArt.rotation.y = Math.PI;
    this.jewelLidPivot.add(insideFrontArt);

    const frontAcrylic = new THREE.Mesh(new THREE.BoxGeometry(LID_W, CASE_H, 0.07), this.acrylicMat);
    frontAcrylic.position.set(LID_W / 2, 0, 0.02);
    this.jewelLidPivot.add(frontAcrylic);

    for (const ty of [CASE_H / 2 - 0.25, -CASE_H / 2 + 0.25]) {
      for (const tx of [3.2, 9.8]) {
        const tab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.14), this.acrylicEdgeMat);
        tab.position.set(tx, ty, -0.10);
        this.jewelLidPivot.add(tab);
      }
    }
    this.jewelGroup.add(this.jewelLidPivot);
  }

  // =========================================================================
  // 2. CLEAR POLYPROPYLENE USB CLAMSHELL CASE (Matches Kenny's real USB case!)
  //    Square clear/frosted clamshell + double-sided wraparound sleeve +
  //    left booklet clips + molded clear USB snap cradle + swivel USB drive
  // =========================================================================
  _buildUsbCase() {
    // Compact square polypropylene clamshell (~4.25" x 4.25" x 0.55")
    const W = 11.4;
    const H = 11.4;
    const D = 1.45;
    const wallT = 0.16;

    this.usbCaseGroup = new THREE.Group();
    this.usbCaseGroup.visible = false;
    this.scene.add(this.usbCaseGroup);

    // --- RIGHT HALF (Stationary base holding the USB drive) ---
    // Back outer artwork (visible through clear outer sleeve)
    const usbBackArt = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.35, H - 0.35),
      this.materials.trayBack
    );
    usbBackArt.position.set(0, 0, -D / 2 + 0.07);
    usbBackArt.rotation.y = Math.PI;
    this.usbCaseGroup.add(usbBackArt);

    // Inside right artwork (visible behind the clear USB cradle!)
    const usbInsideRightArt = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.35, H - 0.35),
      this.materials.trayInside
    );
    usbInsideRightArt.position.set(0, 0, -D / 2 + 0.10);
    this.usbCaseGroup.add(usbInsideRightArt);

    // Spine wraparound artwork (left hinge edge of base)
    const usbSpineArt = new THREE.Mesh(
      new THREE.PlaneGeometry(D - 0.12, H - 0.35),
      this.materials.spineLeft
    );
    usbSpineArt.position.set(-W / 2 + 0.04, 0, 0);
    usbSpineArt.rotation.y = -Math.PI / 2;
    this.usbCaseGroup.add(usbSpineArt);

    // Clear frosted polypropylene back plate & raised perimeter rim walls
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.08), this.polyCaseMat);
    backWall.position.z = -D / 2;
    this.usbCaseGroup.add(backWall);

    for (const [bw, bh, bd, bx, by, bz] of [
      [W, wallT, D * 0.55, 0, H / 2 - wallT / 2, -D * 0.22],
      [W, wallT, D * 0.55, 0, -H / 2 + wallT / 2, -D * 0.22],
      [wallT, H, D * 0.55, W / 2 - wallT / 2, 0, -D * 0.22],
      [0.09, H, D, -W / 2, 0, 0], // living hinge spine
    ]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), this.polyClipMat);
      rim.position.set(bx, by, bz);
      this.usbCaseGroup.add(rim);
    }

    // Molded clear polypropylene dual-arm USB snap cradle (matches Photos 3 & 4!)
    const cradleZ = -D / 2 + 0.36;
    const cradleY = -0.75;
    for (const side of [-1, 1]) {
      // Curved outer finger-recess cradle wing
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.16, 10, 20, Math.PI * 1.1),
        this.polyClipMat
      );
      arc.position.set(side * 2.75, cradleY, cradleZ);
      arc.rotation.z = side === -1 ? Math.PI * 0.45 : -Math.PI * 0.55;
      this.usbCaseGroup.add(arc);

      // Vertical reinforcement post rising above cradle
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.34), this.polyClipMat);
      post.position.set(side * 2.55, cradleY + 1.45, cradleZ);
      this.usbCaseGroup.add(post);
    }
    // Top snap tab over USB body
    const topClip = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 0.48), this.polyClipMat);
    topClip.position.set(0, cradleY + 1.02, cradleZ + 0.08);
    this.usbCaseGroup.add(topClip);

    // --- CLASSIC SWIVEL USB FLASH DRIVE (seated in clear plastic cradle!) ---
    this.usbDriveGroup = new THREE.Group();
    this.usbDriveGroup.position.set(0, cradleY, cradleZ + 0.08);

    // Inner matte black rubberized drive core
    const innerCore = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.48, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.72, metalness: 0.1 })
    );
    innerCore.position.x = -0.15;
    this.usbDriveGroup.add(innerCore);

    // Metallic U-shaped swivel shield (customizable finish: Black / Silver / Gold / Navy)
    const shieldTop = new THREE.Mesh(new THREE.BoxGeometry(4.35, 1.56, 0.08), this.usbBodyMat);
    shieldTop.position.set(0.15, 0, 0.27);
    const shieldBot = new THREE.Mesh(new THREE.BoxGeometry(4.35, 1.56, 0.08), this.usbBodyMat);
    shieldBot.position.set(0.15, 0, -0.27);
    const shieldEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.62, 24), this.usbBodyMat);
    shieldEnd.rotation.x = Math.PI / 2;
    shieldEnd.position.set(2.3, 0, 0);
    this.usbDriveGroup.add(shieldTop, shieldBot, shieldEnd);

    // Circular swivel pivot rivet ring on right end (exact classic swivel USB detail!)
    const rivetRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.06, 12, 28),
      this.usbMetalMat
    );
    rivetRing.position.set(1.65, 0, 0.32);
    const rivetCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24),
      new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.55 })
    );
    rivetCenter.rotation.x = Math.PI / 2;
    rivetCenter.position.set(1.65, 0, 0.30);
    this.usbDriveGroup.add(rivetRing, rivetCenter);

    // Custom printed logo/artwork plate on the swivel shield
    const usbLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.15, 1.24),
      this.materials.usbFace
    );
    usbLabel.position.set(-0.35, 0, 0.32);
    this.usbDriveGroup.add(usbLabel);

    const usbLabelBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.15, 1.24),
      this.materials.usbFace
    );
    usbLabelBack.position.set(-0.35, 0, -0.32);
    usbLabelBack.rotation.y = Math.PI;
    this.usbDriveGroup.add(usbLabelBack);

    // USB-A Metal Connector Plug peeking slightly on left end
    const plug = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.12, 0.32), this.usbMetalMat);
    plug.position.x = -2.45;
    this.usbDriveGroup.add(plug);

    this.usbCaseGroup.add(this.usbDriveGroup);

    // --- LEFT HINGED LID (Clear polypropylene + Front Cover + Inside Left Art + 2 Booklet Clips) ---
    this.usbLidPivot = new THREE.Group();
    this.usbLidPivot.position.set(-W / 2, 0, D / 2 - 0.04);

    // Clear polypropylene front lid wall + perimeter rim
    const lidWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.08), this.polyCaseMat);
    lidWall.position.set(W / 2, 0, 0.02);
    this.usbLidPivot.add(lidWall);

    for (const [bw, bh, bd, bx, by, bz] of [
      [W, wallT, D * 0.45, W / 2, H / 2 - wallT / 2, -D * 0.20],
      [W, wallT, D * 0.45, W / 2, -H / 2 + wallT / 2, -D * 0.20],
      [wallT, H, D * 0.45, W - wallT / 2, 0, -D * 0.20],
    ]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), this.polyClipMat);
      rim.position.set(bx, by, bz);
      this.usbLidPivot.add(rim);
    }

    // Outside Front Cover artwork
    const usbFrontArt = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.35, H - 0.35),
      this.materials.front
    );
    usbFrontArt.position.set(W / 2, 0, -0.04);
    this.usbLidPivot.add(usbFrontArt);

    // Inside Left artwork (visible when lid opens, behind the two booklet clips!)
    const usbInsideLidArt = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.35, H - 0.35),
      this.materials.insideFront
    );
    usbInsideLidArt.position.set(W / 2, 0, -0.07);
    usbInsideLidArt.rotation.y = Math.PI;
    this.usbLidPivot.add(usbInsideLidArt);

    // Two molded clear plastic booklet-retention clips on the inside left lid (Photos 3 & 4!)
    for (const cy of [3.2, -3.2]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.16), this.polyClipMat);
      clip.position.set(W - 1.25, cy, -0.18);
      this.usbLidPivot.add(clip);
    }

    this.usbCaseGroup.add(this.usbLidPivot);
  }

  // =========================================================================
  // 3. STANDALONE INTERACTIVE BOOKLET (supports 2-Panel, 4-Panel, 6-Panel)
  // =========================================================================
  _buildBooklet() {
    this.bookletRoot = new THREE.Group();
    this.bookletRoot.visible = false;
    this.scene.add(this.bookletRoot);

    const P_W = 12.0;
    const P_H = 12.0;
    const P_T = 0.035;

    const makeLeaf = (frontMat, backMat, w) => {
      const g = new THREE.Group();
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, P_H), frontMat);
      f.position.z = P_T / 2;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, P_H), backMat);
      b.position.z = -P_T / 2;
      b.rotation.y = Math.PI;
      g.add(f, b);
      return g;
    };

    // 2-Panel (single sheet: Front + Inside Front)
    this.booklet2 = makeLeaf(this.materials.front, this.materials.insideFront, P_W);
    this.bookletRoot.add(this.booklet2);

    // 4-Panel Bifold — anchored on Right Front Cover (+P_W/2), Left Back panel folds behind it (-Z)
    this.booklet4 = new THREE.Group();
    const b4Front = makeLeaf(this.materials.front, this.materials.insideFront, P_W);
    b4Front.position.x = P_W / 2;
    this.b4LeftPivot = new THREE.Group();
    const b4Left = makeLeaf(this.materials.bookletBack, this.materials.insideBack, P_W);
    b4Left.position.x = -P_W / 2;
    this.b4LeftPivot.add(b4Left);
    this.booklet4.add(b4Front, this.b4LeftPivot);
    this.bookletRoot.add(this.booklet4);

    // 6-Panel Booklet — anchored on Right Front Cover (F3/I1 at +P_W), kinematic chain:
    // F3 (stationary) -> b6MidPivot (at +P_W/2, holds F2/I2) -> b6FarLeftPivot (at local -P_W, holds F1/I3)
    this.booklet6 = new THREE.Group();
    const b6Front = makeLeaf(this.materials.front, this.materials.insideFront, P_W);
    b6Front.position.x = P_W;

    this.b6MidPivot = new THREE.Group();
    this.b6MidPivot.position.set(P_W / 2, 0, 0);
    const b6Center = makeLeaf(this.materials.bookletBack, this.materials.insideBack, P_W);
    b6Center.position.x = -P_W / 2;
    this.b6MidPivot.add(b6Center);

    this.b6FarLeftPivot = new THREE.Group();
    this.b6FarLeftPivot.position.set(-P_W, 0, 0);
    const b6Left = makeLeaf(this.materials.rollFlapOut, this.materials.rollFlapIn, P_W * 0.989);
    b6Left.position.x = -(P_W * 0.989) / 2;
    this.b6FarLeftPivot.add(b6Left);
    this.b6MidPivot.add(this.b6FarLeftPivot);

    this.booklet6.add(b6Front, this.b6MidPivot);
    this.bookletRoot.add(this.booklet6);
  }

  // =========================================================================
  // 4. 5" x 7" GREETING CARD (with optional Inside CD Disc!)
  // =========================================================================
  _buildGreetingCard() {
    // 5" x 7" folded -> 10.0 x 14.0 units per panel (1 unit = 0.5 in, crisp scale)
    const PW = 10.0;
    const PH = 14.0;
    const PT = 0.055;

    this.greetingGroup = new THREE.Group();
    this.greetingGroup.visible = false;
    this.scene.add(this.greetingGroup);

    const makeCardLeaf = (outMat, inMat) => {
      const g = new THREE.Group();
      const outM = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), outMat);
      outM.position.z = PT / 2;
      const inM = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), inMat);
      inM.position.z = -PT / 2;
      inM.rotation.y = Math.PI;
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(PW, PH, PT * 0.92),
        new THREE.MeshStandardMaterial({ color: 0xeae6df, roughness: 0.8 })
      );
      g.add(edge, outM, inM);
      return g;
    };

    // Left panel: Back (facing +Z when flat outside) / Inside Right (facing -Z)
    // Wait: standard greeting card folded opens from right to left like a book:
    // Outside spread (flat, facing +Z): Left = Back Cover, Right = Front Cover
    // Inside spread (flat, facing -Z): Left (behind Front) = Inside Left, Right (behind Back) = Inside Right
    // Let's orient the open card facing +Z (Inside Left on -X, Inside Right on +X) so when closed,
    // Front Cover faces +Z!
    // Right stationary base: Inside Right (+Z), Back Cover (-Z)
    this.cardBase = makeCardLeaf(this.materials.cardInRight, this.materials.cardBack);
    this.cardBase.position.x = PW / 2;
    this.greetingGroup.add(this.cardBase);

    // Optional CD Disc seated on Inside Right panel (center of right panel x = PW/2, y = 0)
    this.cardDiscGroup = new THREE.Group();
    this.cardDiscGroup.position.set(PW / 2, -0.3, 0.08);
    // Small clear foam spider hub dot
    const spiderDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.14, 24),
      this.trayMat
    );
    spiderDot.rotation.x = Math.PI / 2;
    spiderDot.position.set(PW / 2, -0.3, 0.05);
    this.cardSpiderDot = spiderDot;
    this.greetingGroup.add(spiderDot);

    // 120mm CD = 4.72" -> at 2 units/inch, diameter = 9.45 units (fits right inside 10-unit 5" panel!)
    const cdFront = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), this.materials.discFace);
    cdFront.position.z = 0.03;
    const cdBack = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 4.58, 64),
      new THREE.MeshPhysicalMaterial({
        color: 0xd0d8e8,
        metalness: 0.92,
        roughness: 0.14,
        iridescence: 1.0,
        clearcoat: 1.0,
      })
    );
    cdBack.rotation.y = Math.PI;
    cdBack.position.z = -0.03;
    this.cardDiscGroup.add(cdFront, cdBack);
    this.greetingGroup.add(this.cardDiscGroup);

    // Hinged Front Cover flap pivoted at spine x = 0:
    // When closed (rot.y = +PI), Front Cover faces +Z and Inside Left faces -Z (toward Inside Right).
    // When open flat (rot.y = 0), Inside Left faces +Z and Front Cover faces -Z!
    this.cardLidPivot = new THREE.Group();
    const frontLeaf = makeCardLeaf(this.materials.cardInLeft, this.materials.cardFront);
    frontLeaf.position.x = -PW / 2;
    this.cardLidPivot.add(frontLeaf);
    this.greetingGroup.add(this.cardLidPivot);
  }

  // =========================================================================
  // 5. 8.5" x 11" TRI-FOLD BROCHURE (3 vertical panels: 3.67" x 8.5" each)
  // =========================================================================
  _buildBrochure() {
    // 11" wide x 8.5" tall -> each panel 7.33 x 17.0 units (2 units per inch)
    const PW = 7.33;
    const PH = 17.0;
    const PT = 0.035;

    this.brochureGroup = new THREE.Group();
    this.brochureGroup.visible = false;
    this.scene.add(this.brochureGroup);

    const makePanel = (frontMat, backMat, w) => {
      const g = new THREE.Group();
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, PH), frontMat);
      f.position.z = PT / 2;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, PH), backMat);
      b.position.z = -PT / 2;
      b.rotation.y = Math.PI;
      g.add(f, b);
      return g;
    };

    // Anchored on Right Front Cover (+PW), kinematic chain folds Center & Left panels cleanly behind it
    const broFront = makePanel(this.materials.broOutRight, this.materials.broInLeft, PW);
    broFront.position.x = PW;

    this.broMidPivot = new THREE.Group();
    this.broMidPivot.position.set(PW / 2, 0, 0);
    const broCenter = makePanel(this.materials.broOutCenter, this.materials.broInCenter, PW);
    broCenter.position.x = -PW / 2;
    this.broMidPivot.add(broCenter);

    this.broFarLeftPivot = new THREE.Group();
    this.broFarLeftPivot.position.set(-PW, 0, 0);
    const broLeft = makePanel(this.materials.broOutLeft, this.materials.broInRight, PW * 0.985);
    broLeft.position.x = -(PW * 0.985) / 2;
    this.broFarLeftPivot.add(broLeft);
    this.broMidPivot.add(this.broFarLeftPivot);

    this.brochureGroup.add(broFront, this.broMidPivot);
  }

  // =========================================================================
  // 6. 2" x 3.5" HORIZONTAL BUSINESS CARD
  // =========================================================================
  _buildBusinessCard() {
    const W = 14.0;
    const H = 8.0;
    const T = 0.14;

    this.bizCardGroup = new THREE.Group();
    this.bizCardGroup.visible = false;
    this.scene.add(this.bizCardGroup);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, T),
      new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.75 })
    );
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.materials.bizFront);
    front.position.z = T / 2 + 0.005;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.materials.bizBack);
    back.position.z = -T / 2 - 0.005;
    back.rotation.y = Math.PI;
    this.bizCardGroup.add(core, front, back);
  }

  // =========================================================================
  // PUBLIC CONTROLS & CUSTOMIZATIONS
  // =========================================================================
  setConfig(cfg) {
    this.config = cfg;
    const hasBooklet = cfg.startsWith('jewel-') || cfg === 'usb-case';
    if (!hasBooklet && this.viewMode === 'booklet') {
      this.viewMode = 'case';
    }
    this._syncVisibility();
    if (cfg === 'brochure') {
      this.flyTo([0, 1.5, 38], [0, 0, 0]);
    } else if (cfg === 'greeting-card') {
      this.flyTo([2.5, 1.5, 29], [2.5, 0, 0]);
    } else if (cfg === 'business-card') {
      this.flyTo([0, 1.0, 22], [0, 0, 0]);
    } else {
      this.flyTo(this.viewMode === 'booklet' ? [0, 2, (cfg === 'jewel-6' || cfg === 'usb-case') ? 42 : 30] : [0, 1.5, 25]);
    }
  }

  setViewMode(mode) {
    const hasBooklet = this.config.startsWith('jewel-') || this.config === 'usb-case';
    if (!hasBooklet && mode === 'booklet') return;
    this.viewMode = mode;
    this._syncVisibility();
    if (mode === 'booklet') {
      const z = (this.config === 'jewel-6' || this.config === 'usb-case') ? 42 : this.config === 'jewel-4' ? 32 : 22;
      this.flyTo([0, 1.5, z], [0, 0, 0]);
    } else {
      this.flyTo([0, 1.5, 25], [0, 0, 0]);
    }
  }

  setFoldStyle(style) {
    this.foldStyle = style === 'zfold' ? 'zfold' : 'roll';
  }

  _syncVisibility() {
    const isJewel = this.config.startsWith('jewel-');
    const isUsb = this.config === 'usb-case';
    this.jewelGroup.visible = this.viewMode === 'case' && isJewel;
    this.usbCaseGroup.visible = this.viewMode === 'case' && isUsb;
    this.bookletRoot.visible = this.viewMode === 'booklet' && (isJewel || isUsb);
    this.greetingGroup.visible = this.config === 'greeting-card';
    this.brochureGroup.visible = this.config === 'brochure';
    this.bizCardGroup.visible = this.config === 'business-card';

    this.booklet2.visible = this.config === 'jewel-2';
    this.booklet4.visible = this.config === 'jewel-4';
    this.booklet6.visible = this.config === 'jewel-6' || isUsb;

    this.cardDiscGroup.visible = this.showGreetingDisc && !this.mediaHidden;
    this.cardSpiderDot.visible = this.showGreetingDisc;
    this.discGroup.visible = !this.mediaHidden;
    this.usbDriveGroup.visible = !this.mediaHidden;
  }

  setMediaHidden(hidden) {
    this.mediaHidden = hidden;
    this.discGroup.visible = !hidden;
    this.usbDriveGroup.visible = !hidden;
    this.cardDiscGroup.visible = this.showGreetingDisc && !hidden;
  }

  setPaperFinish(finish) {
    this.paperFinish = finish;
    const rough = finish === 'glossy' ? 0.16 : finish === 'satin' ? 0.36 : 0.68;
    const metal = finish === 'glossy' ? 0.08 : 0.02;
    for (const [k, m] of Object.entries(this.materials)) {
      if (k === 'discFace') continue;
      m.roughness = rough;
      m.metalness = metal;
      m.needsUpdate = true;
    }
  }

  setShowGreetingDisc(show) {
    this.showGreetingDisc = show;
    this.cardDiscGroup.visible = show;
    this.cardSpiderDot.visible = show;
  }

  setTrayColor(color) {
    this.trayColor = color;
    if (color === 'clear') {
      this.trayMat.color.setHex(0xd8e2ee);
      this.trayMat.transparent = true;
      this.trayMat.opacity = 0.34;
      this.trayMat.roughness = 0.18;
      this.opaqueTrayBed.visible = false;
      this.insideTrayArtMesh.visible = true;
    } else if (color === 'black') {
      this.trayMat.color.setHex(0x16181d);
      this.trayMat.transparent = false;
      this.trayMat.opacity = 1.0;
      this.trayMat.roughness = 0.45;
      this.opaqueTrayBed.visible = true;
      this.insideTrayArtMesh.visible = false;
    } else if (color === 'white') {
      this.trayMat.color.setHex(0xeef0f4);
      this.trayMat.transparent = false;
      this.trayMat.opacity = 1.0;
      this.trayMat.roughness = 0.38;
      this.opaqueTrayBed.visible = true;
      this.insideTrayArtMesh.visible = false;
    }
    this.trayMat.needsUpdate = true;
  }

  setCaseFinish(finish) {
    this.caseFinish = finish;
    if (finish === 'crystal') {
      this.acrylicMat.color.setHex(0xffffff);
      this.acrylicMat.opacity = 0.20;
      this.acrylicMat.roughness = 0.08;
    } else if (finish === 'smoked') {
      this.acrylicMat.color.setHex(0x4a5568);
      this.acrylicMat.opacity = 0.34;
      this.acrylicMat.roughness = 0.10;
    } else if (finish === 'frosted') {
      this.acrylicMat.color.setHex(0xe8eef6);
      this.acrylicMat.opacity = 0.32;
      this.acrylicMat.roughness = 0.36;
    }
    this.acrylicMat.needsUpdate = true;
  }

  setUsbFinish(finish) {
    this.usbFinish = finish;
    const map = {
      'matte-black': { color: 0x1c1f24, rough: 0.48, metal: 0.25 },
      silver: { color: 0xcfd6e0, rough: 0.24, metal: 0.85 },
      gold: { color: 0xd4ad62, rough: 0.28, metal: 0.82 },
      navy: { color: 0x1a2a42, rough: 0.40, metal: 0.35 },
    };
    const p = map[finish] || map['matte-black'];
    this.usbBodyMat.color.setHex(p.color);
    this.usbBodyMat.roughness = p.rough;
    this.usbBodyMat.metalness = p.metal;
    this.usbBodyMat.needsUpdate = true;
  }

  flyTo(camPos, lookAt = [0, 0, 0]) {
    this._camTarget = new THREE.Vector3(...camPos);
    this._ctrlTarget = new THREE.Vector3(...lookAt);
  }

  captureSnapshot() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    // Smooth lid open/close
    const targetLid = this.lidOpen ? -Math.PI * 0.66 : 0;
    this._curLid += (targetLid - this._curLid) * 0.09;
    this.jewelLidPivot.rotation.y = this._curLid;
    this.usbLidPivot.rotation.y = this._curLid;

    // Smooth media lift (CD or USB Drive)
    const targetLift = this.mediaLifted ? 1.0 : 0.0;
    this._curLift += (targetLift - this._curLift) * 0.08;

    // CD disc animation (moves far to the right when lifted so full under-tray art is visible)
    this.discGroup.position.x = this.hubX + this._curLift * 10.2;
    this.discGroup.position.y = this.hubY + this._curLift * 0.8;
    this.discGroup.position.z = -0.5 + 0.34 + this._curLift * 4.2;
    this.discGroup.rotation.y = this._curLift * -0.28;
    this.discGroup.rotation.x = this._curLift * -0.06;
    if (this.mediaSpinning && this.config !== 'usb-case') {
      this.discGroup.rotation.z -= 0.015;
    }

    // USB Drive animation (lifts out of clear cradle to the right so full inside-right art is visible)
    this.usbDriveGroup.position.x = this._curLift * 8.6;
    this.usbDriveGroup.position.y = -0.75 + this._curLift * 0.85;
    this.usbDriveGroup.position.z = -0.28 + this._curLift * 4.5;
    if (this.mediaSpinning && this.config === 'usb-case') {
      this.usbDriveGroup.rotation.y += 0.016;
      this.usbDriveGroup.rotation.x = 0.22;
    } else {
      this.usbDriveGroup.rotation.y += (this._curLift * 0.35 - this.usbDriveGroup.rotation.y) * 0.08;
      this.usbDriveGroup.rotation.x += (this._curLift * -0.18 - this.usbDriveGroup.rotation.x) * 0.08;
    }

    // Booklet folding animations — Front Cover (right panel) stays anchored facing viewer (+Z)
    if (this.config === 'jewel-4') {
      const f = this.foldAmount;
      this.b4LeftPivot.rotation.y = -f * Math.PI;
      this.b4LeftPivot.position.z = -f * 0.10;
      this.booklet4.position.x = -f * 6.0;
    } else if (this.config === 'jewel-6' || this.config === 'usb-case') {
      const f = this.foldAmount;
      if (this.foldStyle === 'zfold') {
        this.b6MidPivot.rotation.y = -f * Math.PI;
        this.b6MidPivot.position.z = -f * 0.10;
        this.b6FarLeftPivot.rotation.y = f * Math.PI;
        this.b6FarLeftPivot.position.z = f * 0.10;
      } else {
        // Roll-Fold: left flap tucks inward first, then center+left fold behind Front Cover (F3)
        const fLeft = Math.min(1.0, f * 1.35);
        const fMid = Math.max(0.0, (f - 0.18) / 0.82);
        this.b6MidPivot.rotation.y = -fMid * Math.PI;
        this.b6MidPivot.position.z = -fMid * 0.20;
        this.b6FarLeftPivot.rotation.y = -fLeft * Math.PI;
        this.b6FarLeftPivot.position.z = -fLeft * 0.10;
      }
      this.booklet6.position.x = -f * 12.0;
    } else if (this.config === 'jewel-2') {
      this.booklet2.rotation.y = this.foldAmount * Math.PI;
    } else if (this.config === 'greeting-card') {
      const targetAngle = this.lidOpen ? 0.25 : Math.PI - 0.04;
      this.cardLidPivot.rotation.y += (targetAngle - this.cardLidPivot.rotation.y) * 0.09;
      this.cardLidPivot.position.z = (this.cardLidPivot.rotation.y / Math.PI) * 0.16;
      this.cardDiscGroup.position.x = 5.0 + this._curLift * 8.5;
      this.cardDiscGroup.position.y = -0.3 + this._curLift * 0.5;
      this.cardDiscGroup.position.z = 0.08 + this._curLift * 3.8;
      if (this.mediaSpinning) this.cardDiscGroup.rotation.z -= 0.015;
    } else if (this.config === 'brochure') {
      const f = this.foldAmount;
      if (this.foldStyle === 'zfold') {
        this.broMidPivot.rotation.y = -f * Math.PI;
        this.broMidPivot.position.z = -f * 0.10;
        this.broFarLeftPivot.rotation.y = f * Math.PI;
        this.broFarLeftPivot.position.z = f * 0.10;
      } else {
        const fLeft = Math.min(1.0, f * 1.35);
        const fMid = Math.max(0.0, (f - 0.18) / 0.82);
        this.broMidPivot.rotation.y = -fMid * Math.PI;
        this.broMidPivot.position.z = -fMid * 0.20;
        this.broFarLeftPivot.rotation.y = -fLeft * Math.PI;
        this.broFarLeftPivot.position.z = -fLeft * 0.10;
      }
      this.brochureGroup.position.x = -f * 7.33;
    } else if (this.config === 'business-card') {
      if (this.mediaSpinning) {
        this.bizCardGroup.rotation.y += 0.012;
      }
    }

    // Smooth camera flyTo
    if (this._camTarget && this._ctrlTarget) {
      this.camera.position.lerp(this._camTarget, 0.08);
      this.controls.target.lerp(this._ctrlTarget, 0.08);
      if (this.camera.position.distanceTo(this._camTarget) < 0.08) {
        this._camTarget = null;
        this._ctrlTarget = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  zoomBy(factor = 1.0) {
    this._camTarget = null;
    this._ctrlTarget = null;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const dist = offset.length();
    const nextDist = Math.max(this.controls.minDistance, Math.min(this.controls.maxDistance, dist * factor));
    offset.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }
}
