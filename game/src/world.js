// buildWorld: everything in the sector that is not the ship. Stars in three
// parallax layers, the nebula from nebula.js, one pre-rendered portrait per site
// (painted in portraits.js, drawn once to offscreen canvases at build time, so the
// loop only blits them), and the asteroids of the Shatter belt. All random
// choices come from the seeded rng, so a seed rebuilds the same sector.

import { WORLD, SITES, BELT, PALETTE } from './config.js';
import { mulberry32, randInt, randRange } from './random.js';
import { makeCanvas, paintNebula, paintNebulaExtra } from './nebula.js';


import { paintSitePortrait } from './portraits.js';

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
