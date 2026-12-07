// portraits.js: one pre-rendered portrait per site (planets are
// drawn once to offscreen canvases at build time, so the frame
// loop only blits them). Split out of world.js in R4 so the
// outline shows site painting as its own job; the painting code
// itself is verbatim — per-site rng streams are untouched, so a
// seed rebuilds the same sector byte for byte.

import { mulberry32, randRange } from './random.js';
import { makeCanvas, glowBlob, glowDot } from './nebula.js';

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


export function paintSitePortrait(site, seed, index) {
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