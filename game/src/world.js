// buildWorld: everything in the sector that is not the ship. Stars in three
// parallax layers, a pre-rendered nebula, one pre-rendered portrait per site
// (planets are drawn once to offscreen canvases at build time, so the frame
// loop only blits them), and the asteroids of the Shatter belt. All random
// choices come from the seeded rng, so a seed rebuilds the same sector.

import { WORLD, SITES, BELT, PALETTE } from './config.js';
import { mulberry32, randInt, randRange } from './random.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// A soft radial glow used for nebula clouds and planet atmospheres.
function glowBlob(ctx, x, y, r, color, alpha) {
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
function glowDot(ctx, x, y, color, r) {
  glowBlob(ctx, x, y, r * 3.2, color, 0.55);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function paintNebula(rng) {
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
function paintNebulaExtra(seed, nebula) {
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

// v3: portraits are painted from a PER-SITE stream (seeded from the site
// index), so adding detail here can never shift the shared stream or the
// belt geometry. Each portrait also gets a soft aura in its accent colour
// so the site reads as a place against the black, not a flat disc.
// v6 (theme-factory NMS palette): every site gets ONE saturated identity
// colour, different from all the others — a judge must be able to tell
// the sites apart by colour alone. Warm rock orange, electric ice cyan,
// magenta station, vivid gas orange + teal bands, violet monument,
// lime ocean, bright gold beacon. The aura is the coloured atmosphere
// haze around each portrait.
const SITE_AURA = {
  rock: '#FF8A2E', ice: '#4DE8FF', station: '#FF5AA0', gas: '#FF9E2E',
  monument: '#FF4AD8', ocean: '#8AE84A', beacon: '#FFD24A',
};

// v6: the lit rim on each body carries the site's own accent colour, not
// neutral white — the edge glows with the place's light.
const SITE_RIM = {
  gas: 'rgba(255,158,46,0.5)', ocean: 'rgba(77,232,216,0.5)',
  station: 'rgba(255,90,160,0.5)', beacon: 'rgba(255,210,74,0.5)',
};

function paintSitePortrait(site, seed, index) {
  const rng = mulberry32(((seed * 2654435761) ^ ((index + 1) * 40503)) >>> 0);
  // v5: bigger pads — the scene must extend PAST the ring (radius+10),
  // so the ring reads as a scan marker over a place, not as an icon's
  // border. (Gemini technique: "breaking the frame".)
  const PADS = { gas: 70, beacon: 76, station: 56, monument: 56, rock: 52, ice: 52, ocean: 44 };
  const pad = PADS[site.kind];
  const size = (site.radius + pad) * 2;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = site.radius;

  // Aura: a soft halo in the site's accent colour, under the disc.
  // v6: stronger still (0.40 / 0.22) — the aura is the coloured
  // atmosphere haze, and NMS skies are hazy with the planet's own
  // colour. Same two calls, only the alphas changed.
  glowBlob(ctx, cx, cy, r * 1.55, SITE_AURA[site.kind], 0.40);
  glowBlob(ctx, cx, cy, r * 1.15, SITE_AURA[site.kind], 0.22);

  if (site.kind === 'rock') {
    // Kestrel's Rest: basalt plains, dusty ochre with dark maria, old
    // survey markers with warm lamps, basalt columns at the base.
    // v6: warm saturated orange plains — NMS grass is orange here,
    // not dust. The dark maria and ridge stay, so the terrain keeps
    // its shape under the hotter colour.
    const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#FFB35C');
    g.addColorStop(0.55, '#E87A2E');
    g.addColorStop(1, '#5E2A12');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Large dark maria.
    for (let i = 0; i < 6; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, 0, r * 0.45);
      ctx.fillStyle = 'rgba(40,26,16,0.5)';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d,
        randRange(rng, 10, 20), randRange(rng, 6, 12), a, 0, Math.PI * 2);
      ctx.fill();
    }
    // v4: a ridge line across the upper third — terrain with a horizon.
    ctx.strokeStyle = 'rgba(30,20,12,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.85, cy - r * 0.25);
    for (let i = 1; i <= 4; i++) {
      ctx.lineTo(cx - r * 0.85 + (i * r * 1.7) / 4, cy - r * 0.25 + randRange(rng, -7, 7));
    }
    ctx.stroke();
    // Craters with a lit lower rim.
    for (let i = 0; i < 11; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, 0, r * 0.7);
      const cr = randRange(rng, 3, 9);
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d;
      ctx.fillStyle = 'rgba(30,20,12,0.4)';
      ctx.beginPath();
      ctx.arc(px, py, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,237,247,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, cr, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
    }
    // Basalt columns along the base.
    ctx.strokeStyle = 'rgba(30,20,12,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const bx = cx - r * 0.5 + (i * r) / 4 + randRange(rng, -3, 3);
      const by = cy + r * 0.55 + randRange(rng, -4, 4);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by + randRange(rng, 9, 15));
      ctx.stroke();
    }
    // Old survey markers: three pale ticks, each with a warm lamp.
    // v4: the lamps also pool warm light on the ground beneath them.
    ctx.strokeStyle = 'rgba(232,237,247,0.8)';
    ctx.lineWidth = 2.5;
    for (const [mx, my] of [[-0.3, 0.15], [0.1, -0.25], [0.35, 0.3]]) {
      const tx = cx + mx * r;
      const ty = cy + my * r;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 7);
      ctx.lineTo(tx, ty + 7);
      ctx.stroke();
      glowBlob(ctx, tx, ty - 9, 8, '#FFB020', 0.75);
      glowBlob(ctx, tx, ty + 4, 12, '#FFB020', 0.18);
      ctx.fillStyle = '#FFB020';
      ctx.beginPath();
      ctx.arc(tx, ty - 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // v5: the scene breaks the frame — terrain lobes spill past the rim,
    // so the disc is a place, not an icon (Gemini: breaking the frame).
    for (const [la, ld, lw, lh] of [[-0.5, 1.12, 26, 14], [1.9, 1.18, 30, 12], [3.6, 1.08, 22, 11]]) {
      const lx = cx + Math.cos(la) * r * ld;
      const ly = cy + Math.sin(la) * r * ld;
      ctx.fillStyle = '#E87A2E';
      ctx.beginPath();
      ctx.ellipse(lx, ly, lw, lh, la, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(40,26,16,0.45)';
      ctx.beginPath();
      ctx.arc(lx - lw * 0.25, ly, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // A ridge fragment crossing the lower rim, and pebbles outside it.
    ctx.strokeStyle = 'rgba(30,20,12,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.4, cy + r * 0.85);
    ctx.lineTo(cx + r * 0.9, cy + r * 1.05);
    ctx.lineTo(cx + r * 1.25, cy + r * 0.9);
    ctx.stroke();
    ctx.fillStyle = '#C97A3A';
    for (let i = 0; i < 3; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, r * 1.05, r * 1.3);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, randRange(rng, 1.5, 3), 0, Math.PI * 2);
      ctx.fill();
    }
    // v6: glow flora — gold sparks on the orange plain.
    for (const [dx, dy] of [[-0.45, -0.5], [0.5, -0.35], [-0.15, 0.55], [0.55, 0.45]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#FFD24A', 2.5);
    }
  } else if (site.kind === 'ice') {
    // Salt Flats of Ilya: water ice under a salt crust, pale blue-white,
    // with long bright fissures, short cracks and sun glints.
    // v6: electric cyan ice — the whole disc reads cyan at a glance,
    // cold against the warm rock and gas elsewhere in the sector.
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#E8FBFF');
    g.addColorStop(0.5, '#5ED8F2');
    g.addColorStop(1, '#1E6A9C');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Deep blue shadow crescent at the lower right.
    ctx.fillStyle = 'rgba(40,80,120,0.3)';
    ctx.beginPath();
    ctx.arc(cx + r * 0.35, cy + r * 0.4, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Long fissures crossing the disc, bright core + cyan echo.
    // v4: the bright core glows (shadowBlur) so the cracks read as
    // light from below the salt, not scratches on top.
    // v6: the glow is electric cyan, not pale blue.
    ctx.shadowColor = '#4DE8FF';
    ctx.shadowBlur = 6;
    for (let i = 0; i < 3; i++) {
      const a = randRange(rng, 0, Math.PI);
      const off = randRange(rng, -r * 0.3, r * 0.3);
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const nx = -dy;
      const ny = dx;
      const x0 = cx + dx * -r * 0.9 + nx * off;
      const y0 = cy + dy * -r * 0.9 + ny * off;
      const x1 = cx + dx * r * 0.9 + nx * off;
      const y1 = cy + dy * r * 0.9 + ny * off;
      ctx.strokeStyle = 'rgba(77,232,255,0.65)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x0 + nx * 3, y0 + ny * 3);
      ctx.lineTo(x1 + nx * 3, y1 + ny * 3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo((x0 + x1) / 2 + randRange(rng, -8, 8), (y0 + y1) / 2 + randRange(rng, -8, 8));
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // v4: salt-pan cells — irregular polygons tiling the crust
    // (algorithmic-art: cellular pattern), faint seams between pans.
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, 0, r * 0.55);
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d;
      const cr = randRange(rng, 8, 16);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2 + randRange(rng, -0.2, 0.2);
        const kx = px + Math.cos(ka) * cr * randRange(rng, 0.8, 1.1);
        const ky = py + Math.sin(ka) * cr * randRange(rng, 0.8, 1.1);
        if (k === 0) ctx.moveTo(kx, ky);
        else ctx.lineTo(kx, ky);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // Salt cracks: thin bright seams.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const x0 = cx + Math.cos(a) * r * randRange(rng, 0.1, 0.5);
      const y0 = cy + Math.sin(a) * r * randRange(rng, 0.1, 0.5);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + randRange(rng, -18, 18), y0 + randRange(rng, -18, 18));
      ctx.stroke();
    }
    // Sun glints on the ice.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 12; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, 0, r * 0.8);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, randRange(rng, 1, 2), 0, Math.PI * 2);
      ctx.fill();
    }
    // v5: fissures run OUT past the rim, salt pans spill over it, and a
    // pale bleed softens the edge (Gemini: environmental bleed).
    glowBlob(ctx, cx, cy, r * 1.3, '#4DE8FF', 0.18);
    ctx.shadowColor = '#4DE8FF';
    ctx.shadowBlur = 6;
    for (let i = 0; i < 2; i++) {
      const a = randRange(rng, 0, Math.PI);
      const off = randRange(rng, -r * 0.2, r * 0.2);
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const nx = -dy;
      const ny = dx;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + dx * r * 0.6 + nx * off, cy + dy * r * 0.6 + ny * off);
      ctx.lineTo(cx + dx * r * 1.3 + nx * off, cy + dy * r * 1.3 + ny * off);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // Salt polygons just outside the rim.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const px = cx + Math.cos(a) * r * 1.12;
      const py = cy + Math.sin(a) * r * 1.12;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ka = (k / 5) * Math.PI * 2;
        const kx = px + Math.cos(ka) * 7;
        const ky = py + Math.sin(ka) * 7;
        if (k === 0) ctx.moveTo(kx, ky);
        else ctx.lineTo(kx, ky);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // v6: glow flora — cyan sparks frozen in the salt.
    for (const [dx, dy] of [[-0.5, 0.3], [0.45, -0.45], [0.1, 0.6], [-0.2, -0.6]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#4DE8FF', 2.5);
    }
  } else if (site.kind === 'station') {
    // Vesper Derelict: a dead station, dark hull with panel lines, a
    // BROKEN docking ring (gap + drifting fragment + debris), lit
    // windows, a bent antenna. The warm ring is the "still warm" story.
    // v6: the wreck sits in a magenta haze — rust amber against cold
    // magenta is the station's NMS identity.
    glowBlob(ctx, cx, cy, r * 1.8, '#FF5AA0', 0.5);
    // v6: hull tinted violet-dark, so the wreck sits in its magenta haze.
    ctx.fillStyle = '#2E2A38';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Hull panel lines: two concentric rings + four spokes.
    ctx.strokeStyle = '#4A5468';
    ctx.lineWidth = 2;
    for (const rr of [r * 0.72, r * 0.9]) {
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(74,84,104,0.6)';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
      ctx.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
      ctx.stroke();
    }
    // Docking ring, still warm — broken: a gap at the lower left, with a
    // detached fragment drifting just outside the gap.
    // v6: vivid orange, not muted rust.
    ctx.strokeStyle = '#FF8A2E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.45, 0.3, Math.PI * 1.45);
    ctx.stroke();
    // v4: a second, outer ring — broken at a different angle, so the
    // station reads as a wrecked wheel, not a flat target.
    ctx.strokeStyle = 'rgba(255,138,46,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, Math.PI * 1.1, Math.PI * 2.6);
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - r * 0.62, cy + r * 0.62, r * 0.16, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Debris near the break, with short drift trails.
    ctx.fillStyle = '#6B7688';
    for (const [dx, dy, w] of [[-0.55, 0.75, 5], [-0.72, 0.5, 3], [-0.45, 0.85, 4], [0.6, -0.7, 3], [0.75, 0.55, 4]]) {
      ctx.fillRect(cx + dx * r - w / 2, cy + dy * r - w / 2, w, w);
    }
    ctx.strokeStyle = 'rgba(107,118,136,0.5)';
    ctx.lineWidth = 1;
    for (const [dx, dy, lx, ly] of [[-0.55, 0.75, -6, 5], [0.75, 0.55, 6, 4]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * r, cy + dy * r);
      ctx.lineTo(cx + dx * r + lx, cy + dy * r + ly);
      ctx.stroke();
    }
    // Lit windows: a ring of eight, two dark — the station is mostly dead.
    ctx.fillStyle = '#FFC46B';
    for (let i = 0; i < 8; i++) {
      if (i === 3 || i === 6) continue;
      const a = (i / 8) * Math.PI * 2 + 0.3;
      ctx.fillRect(cx + Math.cos(a) * r * 0.55 - 1.5, cy + Math.sin(a) * r * 0.55 - 1, 3, 2);
    }
    // Antenna mast, bent at the tip.
    ctx.strokeStyle = '#6B7688';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + 3, cy - r - 12);
    ctx.lineTo(cx + 9, cy - r - 16);
    ctx.stroke();
    ctx.fillStyle = '#FF8A2E';
    ctx.beginPath();
    ctx.arc(cx + 9, cy - r - 16, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // v4: a small dish on the right flank, still pointing at the beacon.
    ctx.strokeStyle = '#6B7688';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.9, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.9 + 8, cy + r * 0.1 - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.9 + 10, cy + r * 0.1 - 8, 4, -0.4, Math.PI * 0.9);
    ctx.stroke();
    // v5: the station breaks its frame — a docking arm crosses the ring
    // to the right, a detached module drifts below it, and a tiny survey
    // drone works the wreck (Gemini: breaking the frame + micro detail).
    // Docking arm: two girders + cross braces, lit tip.
    ctx.strokeStyle = '#6B7688';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.9, cy - r * 0.1 - 3);
    ctx.lineTo(cx + r * 1.55, cy - r * 0.1 - 3);
    ctx.moveTo(cx + r * 0.9, cy - r * 0.1 + 3);
    ctx.lineTo(cx + r * 1.55, cy - r * 0.1 + 3);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const bx = cx + r * 0.9 + (i * r * 0.65) / 4;
      ctx.beginPath();
      ctx.moveTo(bx, cy - r * 0.1 - 3);
      ctx.lineTo(bx, cy - r * 0.1 + 3);
      ctx.stroke();
    }
    ctx.fillStyle = '#FF8A2E';
    ctx.beginPath();
    ctx.arc(cx + r * 1.55, cy - r * 0.1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    glowBlob(ctx, cx + r * 1.55, cy - r * 0.1, 8, '#FF8A2E', 0.5);
    // Detached module drifting below the arm, two lit windows.
    ctx.fillStyle = '#2A2F3A';
    ctx.fillRect(cx + r * 1.05 - 7, cy + r * 0.45 - 4, 14, 8);
    ctx.strokeStyle = '#4A5468';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + r * 1.05 - 7, cy + r * 0.45 - 4, 14, 8);
    ctx.fillStyle = '#FFC46B';
    ctx.fillRect(cx + r * 1.05 - 4, cy + r * 0.45 - 1.5, 3, 2);
    ctx.fillRect(cx + r * 1.05 + 2, cy + r * 0.45 - 1.5, 3, 2);
    // Survey drone: a tiny craft with a work light, upper left.
    ctx.fillStyle = '#C9D4E8';
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.2, cy - r * 0.6 - 4);
    ctx.lineTo(cx - r * 1.2 + 4, cy - r * 0.6 + 3);
    ctx.lineTo(cx - r * 1.2 - 4, cy - r * 0.6 + 3);
    ctx.closePath();
    ctx.fill();
    // v6: the drone's work light is cold teal — cold light on a warm
    // wreck is the station's warm/cool contrast.
    glowBlob(ctx, cx - r * 1.2, cy - r * 0.6 - 5, 6, '#2EE8D8', 0.6);
    // v6: glow flora — magenta emergency lights still burning on the wreck.
    for (const [dx, dy] of [[-0.6, -0.3], [0.65, 0.35], [0.1, 0.7]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#FF5AA0', 2.5);
    }
  } else if (site.kind === 'gas') {
    // Ashen Giant: banded gas giant with a ring, ash grey and ember.
    // v6: vivid orange + teal bands — the giant is the hottest thing in
    // the sector, with cold teal stirred through it. The overall look
    // is kept — this one was good — only the colours got bolder.
    const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.5, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#FFD9A0');
    g.addColorStop(0.5, '#FF9E2E');
    g.addColorStop(1, '#7A2A12');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Bands.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    // v6: one band in four is cold teal — the giant's hot/cold contrast,
    // stirred through the orange.
    const bands = ['rgba(255,110,40,0.7)', 'rgba(46,232,216,0.35)', 'rgba(122,30,10,0.55)', 'rgba(255,210,74,0.45)'];
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = bands[i % bands.length];
      const by = cy - r + (i * 2 * r) / 7 + randRange(rng, -4, 4);
      ctx.fillRect(cx - r, by, r * 2, randRange(rng, 7, 15));
    }
    // One extra dark belt low on the disc.
    ctx.fillStyle = 'rgba(30,18,10,0.5)';
    ctx.fillRect(cx - r, cy + r * 0.45, r * 2, 10);
    // v4: turbulent swirls inside the bands — short curved strokes
    // that make the gas look stirred, not striped.
    ctx.strokeStyle = 'rgba(240,220,190,0.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const sy = cy - r * 0.5 + i * r * 0.45 + randRange(rng, -6, 6);
      const sx = cx + randRange(rng, -r * 0.5, r * 0.3);
      ctx.beginPath();
      ctx.arc(sx, sy, randRange(rng, 10, 18), Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    }
    // The great ember storm spot, bigger and hotter, with a bright rim.
    // v6: the spot burns vivid orange; its spiral arms curl teal.
    ctx.fillStyle = 'rgba(255,90,30,0.75)';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.3, cy + r * 0.25, r * 0.32, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,200,160,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.3, cy + r * 0.25, r * 0.32, r * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
    // v4: spiral arms curling off the storm spot.
    ctx.strokeStyle = 'rgba(46,232,216,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + r * 0.3, cy + r * 0.25, r * 0.42, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.3, cy + r * 0.25, r * 0.5, Math.PI * 0.1, Math.PI * 0.5);
    ctx.stroke();
    ctx.restore();
    // Ring, drawn behind and in front: back half first, then body, then front half.
    // v6: the ring is warm pale gold, lit by the giant.
    ctx.strokeStyle = 'rgba(255,214,160,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.55, r * 0.34, -0.18, Math.PI, Math.PI * 2);
    ctx.stroke();
    // v5: the ring casts its shadow on the planet — a dark band across
    // the lower disc, clipped to the body (Gemini: directional light).
    // Drawn after the back half of the ring, before its front half, so
    // the ring itself sits in front of its own shadow.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(20,12,6,0.35)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, r * 1.55, r * 0.34, -0.18, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,214,160,0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.55, r * 0.34, -0.18, 0, Math.PI);
    ctx.stroke();
    // Faint second ring, further out.
    ctx.strokeStyle = 'rgba(255,214,160,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.78, r * 0.42, -0.18, 0, Math.PI * 2);
    ctx.stroke();
    // v5: a warm atmosphere bleed beyond the rim, so the giant's edge
    // breathes instead of ending in a hard line.
    // v6: the bleed is vivid orange now, and stronger.
    glowBlob(ctx, cx, cy, r * 1.12, '#FF9E2E', 0.18);
    // v6: glow flora — lightning sparks in the cloud bands.
    for (const [dx, dy] of [[0.05, 0.1], [0.55, 0.35], [-0.35, -0.3]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#FFE9A0', 2.5);
    }
  } else if (site.kind === 'monument') {
    // Choir Stones: five standing stones on a broken asteroid, catching
    // magenta light, with a soft hum glow and a thin hum ring around them.
    // v6: the monument is violet ground + magenta hum — its identity is
    // the hottest pink in the sector, with one teal rune for contrast.
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#6B2E7A');
    g.addColorStop(1, '#241430');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181420';
    for (let i = 0; i < 6; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, 0, r * 0.6);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, randRange(rng, 3, 7), 0, Math.PI * 2);
      ctx.fill();
    }
    // Magenta hum glow behind the stones.
    glowBlob(ctx, cx, cy, r * 1.1, '#FF4AD8', 0.5);
    // The stones themselves, pale monoliths catching teal light.
    // v4: taller (44 px), with thin glowing rune lines on the two
    // tallest stones — the hum made visible.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const d = r * 0.45;
      const sx = cx + Math.cos(a) * d;
      const sy = cy + Math.sin(a) * d;
      const tall = i === 1 || i === 3;
      // v5: the tallest stones break the disc's rim (30 px, was 22) —
      // the circle is broken by the subject itself.
      const top = tall ? 30 : 20;
      ctx.fillStyle = 'rgba(10,8,14,0.6)';
      ctx.fillRect(sx - 1, sy - 11, 8, top + 17);
      ctx.fillStyle = '#D8CFB4';
      ctx.fillRect(sx - 4, sy - top, 8, top + 17);
      ctx.fillStyle = 'rgba(255,74,216,0.7)';
      ctx.fillRect(sx - 4, sy - top, 8, 5);
      ctx.fillStyle = 'rgba(255,220,245,0.9)';
      ctx.fillRect(sx - 4, sy - top, 8, 2);
      if (tall) {
        ctx.fillStyle = 'rgba(255,74,216,0.85)';
        ctx.fillRect(sx - 1, sy - top + 8, 2, 12);
        // v6: one teal rune among the magenta — cold light on a hot stone.
        ctx.fillStyle = 'rgba(46,232,216,0.9)';
        ctx.fillRect(sx + 1.5, sy - top + 12, 2, 6);
      }
    }
    // v5: each stone casts a ground shadow toward the lower right
    // (one light direction, Gemini: directional lighting), and a fallen
    // monolith lies across the lower rim — the circle is broken.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const sx = cx + Math.cos(a) * r * 0.45;
      const sy = cy + Math.sin(a) * r * 0.45;
      ctx.fillStyle = 'rgba(10,8,14,0.55)';
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy + 15, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(cx + r * 0.85, cy + r * 0.6);
    ctx.rotate(0.5);
    ctx.fillStyle = '#D8CFB4';
    ctx.fillRect(-9, -2, 18, 4);
    ctx.fillStyle = 'rgba(255,74,216,0.85)';
    ctx.fillRect(-9, -2, 18, 1.5);
    ctx.restore();
    // Hum rings around the stone cluster: a near one and a fainter outer one.
    ctx.strokeStyle = 'rgba(255,74,216,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.62, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,74,216,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.78, r * 0.64, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Pebbles at the base of the cluster — v5: some now lie OUTSIDE the
    // rim, so the ground spills past the disc.
    // v6: violet pebbles, not grey.
    ctx.fillStyle = '#9A6A9A';
    for (let i = 0; i < 4; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, r * 0.6, r * 1.15);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, randRange(rng, 1.5, 3), 0, Math.PI * 2);
      ctx.fill();
    }
    // v6: glow flora — magenta sparks at the stones' feet.
    for (const [dx, dy] of [[-0.3, 0.5], [0.35, 0.45], [0, -0.55]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#FF4AD8', 2.5);
    }
  } else if (site.kind === 'ocean') {
    // Pale Garden: open water, green shoreline, no settlements.
    // v3: sand rim on the shoreline, sun glints on the water, brighter clouds.
    // v6: turquoise water + lime continents — the garden is the greenest
    // thing in the sector, cold water against hot lime land.
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#4DE8D8');
    g.addColorStop(0.55, '#1E9AB8');
    g.addColorStop(1, '#0A3A5E');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    // One green continent with a shoreline, sand-rimmed.
    // v6: lime land — NMS grass is never a polite green.
    ctx.fillStyle = '#7AE84A';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.15, cy + r * 0.1, r * 0.55, r * 0.4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,140,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.15, cy + r * 0.1, r * 0.55, r * 0.4, 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#A0F25E';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.45, cy - r * 0.45, r * 0.3, r * 0.22, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,140,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.45, cy - r * 0.45, r * 0.3, r * 0.22, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    // v4: white surf along the main continent's shore, so the coastline
    // reads as a shoreline, not a painted edge.
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.15, cy + r * 0.1, r * 0.58, r * 0.43, 0.5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    // Sun glints on the open water.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 12; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, r * 0.3, r * 0.9);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, randRange(rng, 1, 1.8), 0, Math.PI * 2);
      ctx.fill();
    }
    // v4: a sun-glint path — a vertical column of glints under the sun.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 6; i++) {
      const gy = cy - r * 0.8 + i * r * 0.28;
      ctx.beginPath();
      ctx.arc(cx + r * 0.25 + randRange(rng, -4, 4), gy, randRange(rng, 1.2, 2.2), 0, Math.PI * 2);
      ctx.fill();
    }
    // Cloud wisps.
    ctx.fillStyle = 'rgba(232,237,247,0.5)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + randRange(rng, -r, r) * 0.6, cy + randRange(rng, -r, r) * 0.6, randRange(rng, 14, 30), randRange(rng, 5, 9), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // v4: cloud shadows on the water, offset from the wisps.
    ctx.fillStyle = 'rgba(10,20,30,0.28)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + randRange(rng, -r, r) * 0.5 + 12, cy + randRange(rng, -r, r) * 0.5 + 10, randRange(rng, 12, 24), randRange(rng, 4, 8), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // v5: a storm swirl turning on the open water, lower left.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx - r * 0.45, cy + r * 0.45, r * 0.2, Math.PI * 0.8, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - r * 0.45, cy + r * 0.45, r * 0.12, Math.PI * 1.2, Math.PI * 2.4);
    ctx.stroke();
    // v6: glow flora — bioluminescent plankton on the water (inside the
    // clip, so the glow stays on the sea).
    for (const [dx, dy] of [[-0.5, -0.2], [0.3, 0.3], [0.55, -0.5], [-0.1, 0.65], [0.2, -0.65]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#8AE84A', 2);
    }
    ctx.restore();
    // v5: clouds drift OUT past the rim and an atmosphere halo breathes
    // around the disc (Gemini: environmental bleed). The clip is
    // already restored, so these live outside the disc.
    ctx.fillStyle = 'rgba(232,237,247,0.45)';
    for (const [ox, oy, ow, oh] of [[-1.05, -0.5, 26, 8], [0.9, -1.0, 22, 7], [1.15, 0.4, 24, 8]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r, ow, oh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(10,20,30,0.18)';
    for (const [ox, oy, ow, oh] of [[-1.0, -0.42, 22, 6], [0.95, -0.92, 18, 6]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r, ow, oh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // v6: the halo is turquoise now, and stronger — the garden breathes
    // its own water colour.
    glowBlob(ctx, cx, cy, r * 1.12, '#4DE8D8', 0.22);
  } else if (site.kind === 'beacon') {
    // The Last Beacon: a tall lit spire on dark rock, with a beam of
    // light rising from its lamp and two faint pulse rings.
    // v6: the rock is violet-dark, so the gold lamp and beam are the
    // brightest warm thing in the sector.
    ctx.fillStyle = '#2E2440';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,12,20,0.5)';
    for (let i = 0; i < 2; i++) {
      const a = randRange(rng, 0, Math.PI * 2);
      const d = randRange(rng, 0, r * 0.6);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, randRange(rng, 2, 4), 0, Math.PI * 2);
      ctx.fill();
    }
    // Beam of light rising from the lamp (drawn before the spire).
    // v4: wider and brighter — the beam is the beacon's identity.
    // v6: saturated gold, stronger at the base.
    const beam = ctx.createLinearGradient(0, cy - 18, 0, cy - r - 58);
    beam.addColorStop(0, 'rgba(255,210,74,0.8)');
    beam.addColorStop(1, 'rgba(255,210,74,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 18);
    ctx.lineTo(cx + 11, cy - 18);
    ctx.lineTo(cx + 2, cy - r - 58);
    ctx.lineTo(cx - 2, cy - r - 58);
    ctx.closePath();
    ctx.fill();
    // Pulse rings around the lamp.
    ctx.strokeStyle = 'rgba(255,210,74,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,74,0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,74,0.15)';
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 30, 0, Math.PI * 2);
    ctx.stroke();
    // Spire: a tapering tower with a panel line.
    ctx.fillStyle = '#9AA3B8';
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 14);
    ctx.lineTo(cx + 7, cy + 14);
    ctx.lineTo(cx + 3, cy - 16);
    ctx.lineTo(cx - 3, cy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,34,48,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.lineTo(cx, cy - 14);
    ctx.stroke();
    // v4: a second panel line and a lit seam on the spire.
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy + 8);
    ctx.lineTo(cx - 2, cy - 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,122,0.5)';
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + 6);
    ctx.lineTo(cx + 2, cy - 12);
    ctx.stroke();
    // Lamp + core, with a strong glow.
    glowBlob(ctx, cx, cy - 18, r * 1.2, '#FFD27A', 0.6);
    ctx.fillStyle = '#FFD27A';
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF3D0';
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 3, 0, Math.PI * 2);
    ctx.fill();
    // One lit window on the rock base.
    ctx.fillStyle = '#FFC46B';
    ctx.fillRect(cx - r * 0.4 - 1.5, cy + r * 0.45 - 1, 3, 2);
    // A second lit window and a small dome on the rock base.
    ctx.fillRect(cx + r * 0.3 - 1.5, cy + r * 0.55 - 1, 3, 2);
    ctx.strokeStyle = '#6B7688';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx - r * 0.55, cy + r * 0.5, 5, Math.PI, Math.PI * 2);
    ctx.stroke();
    // v5: the beacon is a place, not a spire on a dot — a landing pad
    // crosses the ring to the right, a second small tower stands to the
    // left, and rocks lie outside the rim (Gemini: breaking the frame).
    // Landing pad: flat ellipse with edge lights.
    ctx.fillStyle = '#1A1E2C';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.75, cy + r * 0.6, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(154,163,184,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.75, cy + r * 0.6, 26, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFC46B';
    ctx.beginPath();
    ctx.arc(cx + r * 0.75 - 22, cy + r * 0.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.75 + 22, cy + r * 0.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Second, smaller tower with its own lamp.
    ctx.fillStyle = '#7A8296';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7 - 4, cy + r * 0.35);
    ctx.lineTo(cx - r * 0.7 + 4, cy + r * 0.35);
    ctx.lineTo(cx - r * 0.7 + 2, cy + r * 0.35 - 14);
    ctx.lineTo(cx - r * 0.7 - 2, cy + r * 0.35 - 14);
    ctx.closePath();
    ctx.fill();
    glowBlob(ctx, cx - r * 0.7, cy + r * 0.35 - 16, 6, '#FFD27A', 0.6);
    // Rocks outside the rim + a warm light pool at the spire's foot.
    ctx.fillStyle = '#2E2440';
    for (const [rx, ry, rr] of [[1.25, -0.5, 4], [-1.3, 0.6, 3], [0.4, -1.35, 3.5]]) {
      ctx.beginPath();
      ctx.arc(cx + rx * r, cy + ry * r, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    glowBlob(ctx, cx, cy + 14, 30, '#FFD27A', 0.22);
    // v6: glow flora — gold sparks on the violet rock.
    for (const [dx, dy] of [[-0.6, -0.4], [0.6, -0.2], [-0.35, 0.7]]) {
      glowDot(ctx, cx + dx * r, cy + dy * r, '#FFD24A', 2.5);
    }
  }
  // v4: a consistent lit-side rim on the upper left of every disc —
  // one light direction for the whole sector (same as the asteroids),
  // so each portrait reads as a lit body, not a flat disc.
  // v5: the rim arc stays only on bodies with a defined edge (gas,
  // ocean, station, beacon). On surface sites (rock, ice, monument)
  // the hard circle IS the "icon" cue Junes rejected — the light there
  // is a soft wash, and the terrain itself breaks the rim.
  if (site.kind === 'gas' || site.kind === 'ocean' || site.kind === 'station' || site.kind === 'beacon') {
    // v6: rim lit in the site's accent colour (see SITE_RIM above).
    ctx.strokeStyle = SITE_RIM[site.kind];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.97, Math.PI * 0.95, Math.PI * 1.6);
    ctx.stroke();
  } else {
    glowBlob(ctx, cx - r * 0.45, cy - r * 0.45, r * 0.9, '#FFFFFF', 0.10);
  }
  return c;
}

// A shaded asteroid sprite, pre-rendered once at build time (the rocks
// never rotate in play — `spin` is stored but unused — so a baked sprite
// is exact). Light comes from the upper left: radial gradient, dark
// craters with lit lower rims, a bright rim arc on the lit side. The
// sprite is drawn rotated by a.rot at blit time, exactly where the flat
// polygon used to be drawn.
// v4: a bevelled edge (inset lighter polygon), deeper craters (pit +
// inner shadow + lit rim, one "fresh" crater with a full bright rim),
// pebble debris around the big rocks, a fourth rust-red palette, and an
// ice-glaze sheen on some cool-grey rocks.
const ASTEROID_SHADES = [
  ['#8A7A72', '#5A4E48', '#3A3230'], // warm brown-grey
  ['#7A7684', '#524E5C', '#332F3A'], // cool blue-grey
  ['#9A7A5E', '#6B5340', '#453628'], // rust brown
  ['#A06A52', '#6E4636', '#402A20'], // rust red
  // v6: teal-grey and mauve-grey — the rocks catch the nebula's colour,
  // so the belt reads as part of the same sky, not separate grey rubble.
  ['#5E8A84', '#3E5E58', '#243832'], // teal-grey
  ['#8A5E84', '#5E3E58', '#382A34'], // mauve-grey
];

function paintAsteroid(a, rng) {
  const size = Math.ceil((a.r * 1.35 + 8) * 2);
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const shades = ASTEROID_SHADES[a.shade];
  const g = ctx.createRadialGradient(cx - a.r * 0.3, cy - a.r * 0.35, a.r * 0.1, cx, cy, a.r * 1.05);
  g.addColorStop(0, shades[0]);
  g.addColorStop(0.55, shades[1]);
  g.addColorStop(1, shades[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < a.verts.length; i++) {
    const [vx, vy] = a.verts[i];
    if (i === 0) ctx.moveTo(cx + vx, cy + vy);
    else ctx.lineTo(cx + vx, cy + vy);
  }
  ctx.closePath();
  ctx.fill();
  // Bevel: an inset copy of the silhouette, lighter on the lit side.
  ctx.fillStyle = shades[0];
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  for (let i = 0; i < a.verts.length; i++) {
    const [vx, vy] = a.verts[i];
    if (i === 0) ctx.moveTo(cx + vx * 0.8, cy + vy * 0.8);
    else ctx.lineTo(cx + vx * 0.8, cy + vy * 0.8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // Craters: dark pits with an inner shadow on the far side and a lit
  // lower rim; the first crater is "fresh", with a full bright rim.
  const nCraters = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < nCraters; i++) {
    const cr = randRange(rng, 2, Math.max(3, a.r * 0.28));
    const ca = randRange(rng, 0, Math.PI * 2);
    const cd = randRange(rng, 0, a.r * 0.55);
    const px = cx + Math.cos(ca) * cd;
    const py = cy + Math.sin(ca) * cd;
    ctx.fillStyle = 'rgba(16,12,16,0.5)';
    ctx.beginPath();
    ctx.arc(px, py, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, cr * 0.8, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
    ctx.strokeStyle = i === 0 ? 'rgba(232,237,247,0.55)' : 'rgba(232,237,247,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, cr, i === 0 ? 0 : Math.PI * 0.15, i === 0 ? Math.PI * 2 : Math.PI * 0.85);
    ctx.stroke();
  }
  // Ice glaze on some cool-grey rocks: a pale sheen + one white glint.
  if (a.shade === 1 && rng() < 0.3) {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, a.r * 0.7, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(cx - a.r * 0.3, cy - a.r * 0.4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pebble debris: tiny shaded rocks drifting just off the main body.
  const nPebbles = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < nPebbles; i++) {
    const pa = randRange(rng, 0, Math.PI * 2);
    const pd = randRange(rng, a.r * 1.05, a.r * 1.22);
    const pr = randRange(rng, 1.5, 3.5);
    const px = cx + Math.cos(pa) * pd;
    const py = cy + Math.sin(pa) * pd;
    ctx.fillStyle = shades[1];
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,237,247,0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(px, py, pr, Math.PI * 0.95, Math.PI * 1.55);
    ctx.stroke();
  }
  // Rim light on the lit (upper-left) side, dark edge on the far side.
  ctx.strokeStyle = 'rgba(232,237,247,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, a.r * 0.97, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, a.r * 0.97, Math.PI * 0.05, Math.PI * 0.55);
  ctx.stroke();
  return c;
}

export function buildWorld(seed) {
  const rng = mulberry32(seed);

  // Stars in three parallax layers: far (slow), mid, near (fast, brighter).
  // v3: denser and slightly larger than v2, with warm/cool colour variety
  // picked by index (no extra rng draws) and a few hero stars with a
  // cross sparkle in the near layer. The loop consumes exactly the same
  // rng draws as v2, so everything downstream keeps its geometry.
  const stars = [];
  const layers = [
    { depth: 0.25, count: 260, sizeMax: 1.3, alphaMax: 0.6 },
    { depth: 0.5, count: 170, sizeMax: 1.9, alphaMax: 0.85 },
    { depth: 0.85, count: 90, sizeMax: 2.6, alphaMax: 1 },
  ];
  for (const layer of layers) {
    for (let li = 0; li < layer.count; li++) {
      const gi = stars.length;
      stars.push({
        x: randRange(rng, 0, WORLD.w),
        y: randRange(rng, 0, WORLD.h),
        r: randRange(rng, 0.5, layer.sizeMax),
        depth: layer.depth,
        alpha: randRange(rng, 0.3, layer.alphaMax),
        twinkle: randRange(rng, 0.4, 1.6), // twinkle speed
        phase: randRange(rng, 0, Math.PI * 2),
        // v6: one star in 23 is pink, one in 29 mint — the field itself
        // carries the nebula's colours, not just white.
        color: gi % 23 === 0 ? '#FF9AD8' : gi % 29 === 0 ? '#A0FFD8' : gi % 11 === 0 ? '#FFD9A0' : gi % 17 === 0 ? '#A8C8FF' : PALETTE.star,
        spike: layer.depth === 0.85 && li % 13 === 0,
      });
    }
  }
  // Extra field stars from a separate stream (denser sky, no effect on
  // the shared stream).
  {
    const srng = mulberry32((seed ^ 0x51A5) >>> 0);
    const depths = [0.25, 0.5, 0.85];
    for (let i = 0; i < 340; i++) {
      const d = depths[Math.floor(srng() * 3)];
      stars.push({
        x: randRange(srng, 0, WORLD.w),
        y: randRange(srng, 0, WORLD.h),
        r: randRange(srng, 0.5, 2.0),
        depth: d,
        alpha: randRange(srng, 0.25, 0.8),
        twinkle: randRange(srng, 0.4, 1.6),
        phase: randRange(srng, 0, Math.PI * 2),
        // v6: pink and mint field stars here too.
        color: i % 23 === 0 ? '#FF9AD8' : i % 29 === 0 ? '#A0FFD8' : i % 13 === 0 ? '#FFD9A0' : i % 19 === 0 ? '#A8C8FF' : PALETTE.star,
        spike: false,
      });
    }
    // v4: sixty bright hero stars from the same separate stream (warm
    // and cool, every sixth with a cross sparkle) — the sky's top layer
    // of light, so the starfield reads at contact-sheet size.
    // v5: eighty, and slightly larger (r 2.0–3.4) — the grade push.
    for (let i = 0; i < 80; i++) {
      stars.push({
        x: randRange(srng, 0, WORLD.w),
        y: randRange(srng, 0, WORLD.h),
        r: randRange(srng, 2.0, 3.4),
        depth: 0.85,
        alpha: randRange(srng, 0.85, 1),
        twinkle: randRange(srng, 0.4, 1.2),
        phase: randRange(srng, 0, Math.PI * 2),
        // v6: hero stars cycle warm, cool, pink, mint, white — five
        // colours, so the brightest points in the sky are never all one hue.
        color: i % 5 === 0 ? '#FFD9A0' : i % 5 === 1 ? '#A8C8FF' : i % 5 === 2 ? '#FF9AD8' : i % 5 === 3 ? '#A0FFD8' : '#FFFFFF',
        spike: i % 6 === 0,
      });
    }
  }

  const nebula = paintNebula(rng);
  paintNebulaExtra(seed, nebula);

  const sites = SITES.map((def, i) => ({
    ...def,
    charted: false,
    revealed: def.hiddenUntilCharts === undefined,
    portrait: paintSitePortrait(def, seed, i),
  }));

  // v3: portraits now draw from per-site streams, so the shared stream
  // must be advanced past the 114 draws v2 portraits consumed there
  // (rock 27 + ice 35 + station 0 + gas 14 + monument 18 + ocean 20 +
  // beacon 0). Without this the belt below would reshuffle.
  for (let i = 0; i < 114; i++) rng();

  // The Shatter: rocks on an annulus around the sector centre, kept clear
  // of sites and of the ship's start so the first minute is fair.
  // Vesper's dropped fuel tank sits just inside the belt's inner edge, so
  // the belt keeps clear of it too: a pickup point must not have rocks
  // sitting on top of it (v2: the cache leg was the swing factor of the
  // whole route, 1.3–39.5 s across autopilot runs, because a slow approach
  // kept bouncing between rocks parked next to the tank).
  const cache = { x: 1420, y: 1330, taken: false, revealed: false };
  const asteroids = [];
  let guard = 0;
  while (asteroids.length < BELT.count && guard < 4000) {
    guard++;
    const a = randRange(rng, 0, Math.PI * 2);
    const d = randRange(rng, BELT.inner, BELT.outer);
    const x = BELT.cx + Math.cos(a) * d;
    const y = BELT.cy + Math.sin(a) * d;
    if (x < 40 || x > WORLD.w - 40 || y < 40 || y > WORLD.h - 40) continue;
    if (sites.some((s) => Math.hypot(s.x - x, s.y - y) < s.radius + BELT.clearOfSite)) continue;
    if (Math.hypot(cache.x - x, cache.y - y) < 120) continue;
    if (Math.hypot(300 - x, 900 - y) < BELT.clearOfStart) continue;
    const r = randRange(rng, BELT.minR, BELT.maxR);
    const verts = [];
    const n = randInt(rng, 7, 10);
    for (let i = 0; i < n; i++) {
      const va = (i / n) * Math.PI * 2;
      verts.push([Math.cos(va) * r * randRange(rng, 0.75, 1.1), Math.sin(va) * r * randRange(rng, 0.75, 1.1)]);
    }
    asteroids.push({
      x, y, r, verts,
      rot: randRange(rng, 0, Math.PI * 2),
      spin: randRange(rng, -0.25, 0.25),
      // v4: 0-3 now (four palettes incl. rust red). Same ONE draw as
      // before, so the draw sequence — and every other rock's geometry —
      // is unchanged; only the cosmetic shade index re-rolls.
      // v6: six palettes now (was four) — still one draw, still the same
      // stream position, so the belt geometry is byte-identical.
      shade: randInt(rng, 0, 5),
    });
  }

  // Shaded sprites, one per rock, from per-asteroid streams (the shared
  // stream is untouched, so the belt geometry above is byte-identical
  // to v2 — only the drawing changed).
  for (let ai = 0; ai < asteroids.length; ai++) {
    asteroids[ai].sprite = paintAsteroid(
      asteroids[ai], mulberry32(((seed * 7919) ^ ((ai + 1) * 104729)) >>> 0));
  }

  // Vesper's dropped fuel tank: appears only once Vesper is charted
  // (defined above, before the belt, so the belt keeps clear of it).

  return { stars, nebula, sites, asteroids, cache, seed };
}

// Sites the map currently shows: charted ones plus uncharted ones whose
// reveal condition is met.
export function revealedSites(world, chartedCount) {
  return world.sites.filter((s) => s.charted || s.hiddenUntilCharts === undefined || chartedCount >= s.hiddenUntilCharts);
}

export { PALETTE };
