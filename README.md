# Mended Heart Music / 221 Street — 3D Proof Studio

Interactive 3D CD Jewel Case & USB Media Case Client Proof Studio built with **Vite** and **Three.js**.

Designed for **WayDownLow / Kenny** (`mendedheartmusic.com` & `221street.com`) to drag-and-drop client packaging artwork, customize hardware finishes, and export a **single self-contained interactive 3D HTML proof** to send directly to clients for approval.

## Supported Packaging & Print Templates
- **2-Panel Jewel Case:** Single double-sided front insert, CD disc, back & inside tray card, left/right spines.
- **4-Panel Jewel Case:** Bifold booklet (with one-click 2-panel spread auto-slicer), CD disc, tray card, spines.
- **6-Panel Roll-Fold Jewel Case:** 3-panel roll-fold booklet (with one-click 3-panel spread auto-slicer), CD disc, tray card, spines.
- **USB Presentation Case:** Clamshell wraparound sleeve (front, back, spine), inside lid pocket insert, molded dark EVA foam recess, and a 3D custom-printed USB flash drive that lifts out & spins.
- **5" × 7" Greeting Card (w/ Optional Inside CD Disc):** Portrait bifold card with 2-panel Outside/Inside spread auto-slicer, optional seated 120mm CD preview inside, open/close animation, and Matte/Satin/Glossy cardstock finishes.
- **8.5" × 11" Tri-Fold Brochure:** 6-panel letter tri-fold with 3-panel Front/Back spread auto-slicer, real-time 3D fold/unfold slider, and paper finish selector.
- **2" × 3.5" Horizontal Business Card:** Double-sided thick card stock proof with 360° orbit and spin.

## Customizations & Client Sharing
- **Hardware:** Clear / Black / White CD trays; Crystal / Smoked / Frosted acrylic; Black / Silver / Gold / Navy USB drive bodies; Dark / Warm / Light studio backdrops.
- **Share with Client:**
  1. **Download Standalone 3D Proof (`.html`):** Exports one self-contained HTML file with all uploaded artwork embedded—ready to email, drop in Discord, or upload to `mendedheartmusic.com/proofs/`.
  2. **Download Studio Snapshot (`.png`):** Instant high-res screenshot of the current 3D angle.
  3. **Client Preview Mode:** Hides the editor sidebar so you can preview the exact client experience.

## Quick Start

```bash
npm install
npm run dev
```

## Production Build (Vercel / Netlify / Cloudflare Pages / GitHub Pages)

```bash
npm run build
```

Deploy the `dist/` folder directly—zero backend or database required.
