// nebula.js: the pre-rendered sky and the canvas glow helpers the site
// portraits share. Split out of world.js (iteration 4) so the source
// outline shows sky painting apart from sector construction; every
// rng draw is unchanged, so a seed rebuilds the identical sector.

import { WORLD } from './config.js';
import { mulberry32, randInt, randRange } from './random.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// A soft radial glow used for nebula clouds and planet atmospheres.
export function glowBlob(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// v6 (NMS glow flora): one bright accent dot — a white-hot core inside a
// coloured halo. Fixed positions only, no rng, so it can never shift the
// belt or any other portrait. Every site gets a few, in its own accent
// colour, so each place glows with its own light.
export function glowDot(ctx, x, y, color, r) {
  glowBlob(ctx, x, y, r * 3.2, color, 0.55);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

export function paintNebula(rng) {
  const c = makeCanvas(WORLD.w, WORLD.h);
  const ctx = c.getContext('2d');
  // v6 (theme-factory NMS grade): the sector sits on a saturated violet
  // base, not near-black — the sky itself is coloured, pink-violet above
  // and deep indigo below, so the clouds lift out of colour, not black.
  // No rng here — the wash cannot shift the belt.
  const base = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  base.addColorStop(0, '#3A1B5E');
  base.addColorStop(0.55, '#1E1B4E');
  base.addColorStop(1, '#0A0E2A');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // v6: same 26 blobs, same 5 draws each (belt geometry untouched) —
  // only the tints changed, from muted indigo/teal to saturated NMS
  // pink, violet, teal, ember and magenta. The sky is coloured
  // everywhere now, not a whisper on black.
  const tints = ['#E84AA0', '#7A2EE8', '#2EE8D8', '#FF7A1E', '#2E8AE8', '#FF4A5E', '#FF4AD8', '#2EE8A0'];
  for (let i = 0; i < 26; i++) {
    const x = randRange(rng, 0, WORLD.w);
    const y = randRange(rng, 0, WORLD.h);
    const r = randRange(rng, 240, 680);
    // v6: alpha 0.60–0.85 (was 0.55–0.80) — the clouds read at 1x.
    glowBlob(ctx, x, y, r, tints[randInt(rng, 0, tints.length - 1)], randRange(rng, 0.60, 0.85));
  }
  // A magenta ember wash along the storm side of the sector (far edge).
  glowBlob(ctx, WORLD.w - 120, WORLD.h / 2, 700, '#8A2E6B', 0.5);
  return c;
}

// Extra nebula clouds + bright star-forming knots, drawn onto the same
// pre-rendered canvas from a SEPARATE stream, so the shared stream (and
// therefore the belt geometry) stays exactly as in v2.
// v4 (algorithmic-art: layered fields, not random blobs): ten LARGE
// saturated clouds for structure, a distant spiral galaxy, dark dust
// lanes cutting across the bright clouds for depth, tight far star
// clusters, and more knots. Everything here is pre-rendered once —
// zero per-frame cost.
export function paintNebulaExtra(seed, nebula) {
  const rng = mulberry32((seed ^ 0x9E61) >>> 0);
  const ctx = nebula.getContext('2d');
  // v6: large structural clouds in saturated NMS pink, violet, teal,
  // ember and blue — the same 10 clouds, only the tints and alpha
  // changed (0.50–0.70, was 0.45–0.65).
  const bigTints = ['#7A2EE8', '#E84AA0', '#2EE8D8', '#FF7A1E', '#2E5AE8', '#FF4AD8'];
  for (let i = 0; i < 10; i++) {
    glowBlob(ctx, randRange(rng, 0, WORLD.w), randRange(rng, 0, WORLD.h),
      randRange(rng, 300, 700), bigTints[randInt(rng, 0, bigTints.length - 1)], randRange(rng, 0.50, 0.70));
  }
  const tints = ['#2EE8D8', '#E84AA0', '#FF7A1E', '#7A2EE8'];
  for (let i = 0; i < 14; i++) {
    glowBlob(ctx, randRange(rng, 0, WORLD.w), randRange(rng, 0, WORLD.h),
      randRange(rng, 120, 380), tints[randInt(rng, 0, tints.length - 1)], randRange(rng, 0.20, 0.35));
  }
  // A distant spiral galaxy: two logarithmic arms of tiny stars around
  // a bright core, far off the travelled routes. Placed at (2060, 520)
  // so it sits inside the cover and refuel shot viewports — a galaxy
  // nobody can see in a screenshot is a wasted galaxy.
  const gx = 2060;
  const gy = 520;
  glowBlob(ctx, gx, gy, 90, '#C9D4F2', 0.5);
  glowBlob(ctx, gx, gy, 34, '#FFFFFF', 0.65);
  // v6: one arm star in four is pink — the galaxy carries the same
  // magenta as the knots.
  const armColors = ['#E8EDF7', '#A8C8FF', '#FFD9A0', '#FF9AD8'];
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 70; i++) {
      const t = i / 70; // 0 at the core, 1 at the arm tip
      const rr = 12 + t * 120;
      const a = arm * Math.PI + t * 3.4 + randRange(rng, -0.12, 0.12);
      const sx = gx + Math.cos(a) * rr + randRange(rng, -6, 6);
      const sy = gy + Math.sin(a) * rr * 0.55 + randRange(rng, -4, 4);
      ctx.globalAlpha = randRange(rng, 0.35, 0.9) * (1 - t * 0.5);
      ctx.fillStyle = armColors[randInt(rng, 0, armColors.length - 1)];
      ctx.beginPath();
      ctx.arc(sx, sy, randRange(rng, 0.8, 2.0), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // v4: three fixed anchor clouds in the regions the screenshot
  // presets actually show (the south-east corner around the Beacon
  // and the centre-south around the scan shot are otherwise nearly
  // empty sky). Fixed positions use no rng, so the belt is untouched.
  // v6 anchors: the same three fixed clouds, now in NMS pink, teal and
  // ember — each one a different saturated hue, so the three regions the
  // screenshots actually show read as three different skies.
  glowBlob(ctx, 2300, 1300, 520, '#E84AA0', 0.65);
  glowBlob(ctx, 1500, 1600, 460, '#2EE8D8', 0.6);
  glowBlob(ctx, 1700, 1050, 450, '#FF7A1E', 0.55);
  // v5 — dust is translucent COLOURED haze, not a black cut. Each wisp
  // is a soft radial-gradient cloud in warm violet/brown at low alpha,
  // so stars stay visible through it and no hard edge ever forms. Junes
  // (5 Des 00:52): the v4 lane read as "a black wedge cut into the sky".
  // Same 5 rng draws per lane as v4 (x, y, len, wid, angle), so the
  // clusters and knots drawn after this keep their exact places.
  ctx.save();
  // v6: the dust is still translucent coloured haze, but the tints are
  // now saturated violet, blue-violet, steel blue and mauve — nebula
  // dust, not brown dust. Same draw counts as v5.
  const dustTints = ['#8A4A8A', '#7A5A9A', '#4A6A8A', '#9A5A6A'];
  for (let i = 0; i < 6; i++) {
    const dx = randRange(rng, 0, WORLD.w);
    const dy = randRange(rng, 0, WORLD.h);
    const len = randRange(rng, 260, 520);
    const wid = randRange(rng, 22, 48);
    const ang = randRange(rng, 0, Math.PI);
    // Stretched radial gradient = an elongated soft wisp. The tint is
    // the 40-px glow blob scaled to (len/2, wid/2) — no hard ellipse
    // edge anywhere, and the centre stays below 22% opacity.
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(ang);
    ctx.scale(len / 2 / 40, wid / 2 / 40);
    glowBlob(ctx, 0, 0, 40, dustTints[i % dustTints.length], 0.20);
    ctx.restore();
    // A fainter second wisp beside the first, for texture, plus a few
    // grains of light riding the dust (stars visible THROUGH the lane).
    ctx.save();
    ctx.translate(dx + Math.cos(ang) * len * 0.22, dy + Math.sin(ang) * len * 0.22);
    ctx.rotate(ang + 0.35);
    ctx.scale(len / 4 / 40, wid * 0.7 / 40);
    glowBlob(ctx, 0, 0, 40, dustTints[(i + 2) % dustTints.length], 0.14);
    ctx.restore();
    for (let g = 0; g < 4; g++) {
      const gx = dx + Math.cos(ang) * (g - 1.5) * len * 0.18;
      const gy = dy + Math.sin(ang) * (g - 1.5) * len * 0.18;
      ctx.globalAlpha = 0.5 + g * 0.08;
      ctx.fillStyle = '#E8E0C8';
      ctx.beginPath();
      ctx.arc(gx, gy, 0.9 + (g % 2) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // v6: the knots glow magenta now, and one star in five is pink or
  // mint — NMS hero stars carry colour, they are not all white.
  for (let i = 0; i < 4; i++) {
    const cx0 = randRange(rng, 150, WORLD.w - 150);
    const cy0 = randRange(rng, 150, WORLD.h - 150);
    glowBlob(ctx, cx0, cy0, randRange(rng, 22, 40), '#FF4AD8', 0.3);
    for (let j = 0; j < 10; j++) {
      ctx.globalAlpha = randRange(rng, 0.5, 1);
      ctx.fillStyle = j % 5 === 0 ? '#FF9AD8' : (j % 5 === 1 ? '#A0FFD8' : (j % 4 === 0 ? '#FFD9A0' : '#E8EDF7'));
      ctx.beginPath();
      ctx.arc(cx0 + randRange(rng, -26, 26), cy0 + randRange(rng, -26, 26),
        randRange(rng, 0.8, 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const knots = ['#7AD8C8', '#C9A0FF', '#FFB060'];
  for (let i = 0; i < 10; i++) {
    glowBlob(ctx, randRange(rng, 0, WORLD.w), randRange(rng, 0, WORLD.h),
      randRange(rng, 18, 48), knots[randInt(rng, 0, knots.length - 1)], randRange(rng, 0.45, 0.6));
  }
}
