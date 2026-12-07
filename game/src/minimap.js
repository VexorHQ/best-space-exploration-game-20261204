// minimap.js: the sector minimap — storm shade, journey trail,
// route dash, site dots, nav marker, ship dot. Split out of
// render.js in R4; it reads the renderer for its canvas context
// and the game for state, and draws nothing else.
//
// Iteration 9 (texture pass, Junes 7 Des 2026: "Buat minimap nya
// memiliki tekstur"): the minimap was the flattest element in the
// frame — a solid dark rect with a solid rust block for the storm.
// It now wears texture, all of it deterministic:
//   * background: the real nebula canvas downscaled into the world
//     rect (same sky as the world, same seed), darkened so the dots
//     stay legible, plus a faint grid and seeded grain;
//   * storm: a rust-to-amber gradient, a pre-rendered streak/blotch
//     tile (fixed seed), and a wavy edge — weather, not a block;
//   * journey trail: a dark underlay under the teal line, like the
//     world trail; site dots get a glow sprite and a white-hot core;
//   * ship: a faint outer ring around the glow dot.
// Every texture is pre-rendered once from a FIXED mulberry32 seed
// (never the game seed, never Math.random), so a screenshot is a
// pure function of the game state, exactly as before.

import { WORLD, PALETTE } from './config.js';
import { SITE_ACCENT, SITE_ACCENT_SOFT } from './sprites.js';
import { revealedSites } from './world.js';
import { mulberry32 } from './random.js';

const TAU = Math.PI * 2;

// Fixed seeds for the minimap's own textures. They must NOT depend on
// the game seed: the grain/grid/streak pattern is a property of the
// instrument, not of the sector, so it stays identical across seeds
// and can never shift the sector's own rng stream.
const GRAIN_SEED = 0x1A9A;
const STORM_SEED = 0x5704;
const STORM_TILE_W = 140;

// --- pre-rendered texture caches (built once, reused every frame) ---
let bgCache = null; // { world, w, h, canvas }
let stormTile = null; // { h, canvas }
let dotGlows = null; // { kind: canvas }

function buildBackground(game, W, H, ox, oy, scale) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,14,26,0.9)';
  g.fillRect(0, 0, W, H);
  const ww = WORLD.w * scale;
  const wh = WORLD.h * scale;
  // The real nebula, downscaled: the minimap shows the same sky the
  // ship flies in, so its colours always match the world frame.
  g.drawImage(game.world.nebula, ox, oy, ww, wh);
  // Darken it: the minimap is an instrument, the dots must win.
  g.fillStyle = 'rgba(10,14,26,0.55)';
  g.fillRect(ox, oy, ww, wh);
  // Faint survey grid, one line per 325 world px.
  g.strokeStyle = 'rgba(94,234,212,0.07)';
  g.lineWidth = 1;
  g.beginPath();
  for (let wx = 325; wx < WORLD.w; wx += 325) {
    g.moveTo(ox + wx * scale, oy);
    g.lineTo(ox + wx * scale, oy + wh);
  }
  for (let wy = 325; wy < WORLD.h; wy += 325) {
    g.moveTo(ox, oy + wy * scale);
    g.lineTo(ox + ww, oy + wy * scale);
  }
  g.stroke();
  // Fine grain: fixed-seed specks, so the background is never a flat
  // wash even where the nebula is dark. Star white, teal and amber,
  // all at whisper alpha — texture, not noise the eye trips on.
  const rng = mulberry32(GRAIN_SEED);
  const grainColors = ['#E8EDF7', '#5EEAD4', '#FFB020'];
  for (let i = 0; i < 240; i++) {
    g.globalAlpha = 0.04 + rng() * 0.08;
    g.fillStyle = grainColors[i % 3];
    g.fillRect(ox + rng() * ww, oy + rng() * wh, 1, 1);
  }
  for (let i = 0; i < 24; i++) {
    g.globalAlpha = 0.03 + rng() * 0.04;
    g.fillStyle = grainColors[(i + 1) % 3];
    g.fillRect(ox + rng() * ww, oy + rng() * wh, 2, 2);
  }
  g.globalAlpha = 1;
  return c;
}

function buildStormTile(H) {
  const c = document.createElement('canvas');
  c.width = STORM_TILE_W;
  c.height = Math.max(1, Math.round(H));
  const g = c.getContext('2d');
  const rng = mulberry32(STORM_SEED);
  // Dark rust blotches: the storm has weather inside it, not one tone.
  for (let i = 0; i < 8; i++) {
    const x = rng() * STORM_TILE_W;
    const y = rng() * H;
    const r = 12 + rng() * 20;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(120,40,30,0.20)');
    grad.addColorStop(1, 'rgba(120,40,30,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Diagonal ember streaks, the same language as the world storm's
  // streaks, so the two fronts read as one weather system.
  for (let i = 0; i < 16; i++) {
    const x = rng() * STORM_TILE_W;
    const y = rng() * H;
    const len = 26 + rng() * 34;
    g.strokeStyle = `rgba(255,210,138,${0.14 + rng() * 0.14})`;
    g.lineWidth = 1.5 + rng();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y - len * 0.24);
    g.stroke();
  }
  // A few bright ember flecks riding the front.
  for (let i = 0; i < 10; i++) {
    g.globalAlpha = 0.25 + rng() * 0.2;
    g.fillStyle = '#FFB020';
    g.fillRect(rng() * STORM_TILE_W, rng() * H, 1.5, 1.5);
  }
  g.globalAlpha = 1;
  return c;
}

function buildDotGlows() {
  const glows = {};
  const kinds = { ...SITE_ACCENT, teal: '#5EEAD4' };
  for (const [kind, color] of Object.entries(kinds)) {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    glows[kind] = c;
  }
  return glows;
}

export function drawMinimap(renderer, game) {
  const { mctx, minimap } = renderer;
  const W = minimap.width;
  const H = minimap.height;
  mctx.clearRect(0, 0, W, H);
  const scale = Math.min(W / WORLD.w, H / WORLD.h);
  const ox = (W - WORLD.w * scale) / 2;
  const oy = (H - WORLD.h * scale) / 2;
  const px = (x) => ox + x * scale;
  const py = (y) => oy + y * scale;
  const worldH = WORLD.h * scale;

  // Textured background (cached per world; a restart rebuilds the
  // world, so the cache keys on the world object itself).
  if (!bgCache || bgCache.world !== game.world || bgCache.w !== W || bgCache.h !== H) {
    bgCache = { world: game.world, w: W, h: H, canvas: buildBackground(game, W, H, ox, oy, scale) };
  }
  mctx.drawImage(bgCache.canvas, 0, 0);

  mctx.strokeStyle = PALETTE.panelEdge;
  mctx.lineWidth = 1;
  mctx.strokeRect(ox, oy, WORLD.w * scale, worldH);

  const stormX = Math.max(ox, Math.min(ox + WORLD.w * scale, px(game.stormFrontX())));
  const stormW = Math.max(0, stormX - ox);
  if (stormW > 0) {
    // Iteration 9: the storm is weather now, not a flat rust block.
    // A rust-to-amber gradient (deep rust west, hot amber at the
    // leading edge), the pre-rendered streak tile laid from the edge
    // westward, clipped to the storm region.
    if (!stormTile || stormTile.h !== Math.round(worldH)) {
      stormTile = { h: Math.round(worldH), canvas: buildStormTile(worldH) };
    }
    const grad = mctx.createLinearGradient(ox, 0, stormX, 0);
    grad.addColorStop(0, 'rgba(150,52,38,0.42)');
    grad.addColorStop(0.75, 'rgba(224,101,74,0.40)');
    grad.addColorStop(1, 'rgba(255,122,30,0.34)');
    mctx.fillStyle = grad;
    mctx.fillRect(ox, oy, stormW, worldH);
    mctx.save();
    mctx.beginPath();
    mctx.rect(ox, oy, stormW, worldH);
    mctx.clip();
    for (let tx = stormX; tx > ox; tx -= STORM_TILE_W) {
      mctx.drawImage(stormTile.canvas, tx - STORM_TILE_W, oy, STORM_TILE_W, worldH);
    }
    mctx.restore();
    // A wavy leading edge: a torn front, not a ruled line. The wave
    // is a static function of y (no game time), so the edge never
    // shimmers between frames at this scale.
    mctx.strokeStyle = 'rgba(255,176,32,0.9)';
    mctx.lineWidth = 2;
    mctx.beginPath();
    for (let y = oy; y <= oy + worldH; y += 10) {
      const xx = stormX + Math.sin(y * 0.09 + 1.7) * 2.2 + Math.sin(y * 0.031) * 1.5;
      if (y === oy) mctx.moveTo(xx, y);
      else mctx.lineTo(xx, y);
    }
    mctx.stroke();
  }

  // The journey so far: charted sites joined in survey order, so
  // the minimap shows a route taken, not only dots collected.
  // Iteration 9: a dark underlay under the teal line (the world
  // trail's own construction), so the route reads over the nebula
  // texture instead of sinking into it.
  const chartedSites = game.world.sites.filter((site) => site.charted);
  if (chartedSites.length > 1) {
    mctx.strokeStyle = 'rgba(10,14,26,0.6)';
    mctx.lineWidth = 4.5;
    mctx.beginPath();
    chartedSites.forEach((site, i) => {
      if (i === 0) mctx.moveTo(px(site.x), py(site.y));
      else mctx.lineTo(px(site.x), py(site.y));
    });
    mctx.stroke();
    mctx.strokeStyle = 'rgba(94,234,212,0.6)';
    mctx.lineWidth = 2;
    mctx.stroke();
  }

  const route = game.routeTarget();
  if (route && game.state === 'playing') {
    mctx.strokeStyle = route.cache ? 'rgba(255,176,32,0.85)' : 'rgba(94,234,212,0.75)';
    mctx.lineWidth = 2;
    mctx.setLineDash([4, 3]);
    mctx.beginPath();
    mctx.moveTo(px(game.ship.x), py(game.ship.y));
    mctx.lineTo(px(route.x), py(route.y));
    mctx.stroke();
    mctx.setLineDash([]);
  }

  // The Shatter as a faint dotted band. Iteration 9: each grain
  // carries its own alpha from a fixed index hash, so the band reads
  // as dust, not a punched dotted line.
  game.world.asteroids.forEach((a, i) => {
    const ah = ((i * 2654435761) >>> 0) / 4294967296;
    mctx.fillStyle = `rgba(143,160,184,${(0.22 + ah * 0.25).toFixed(2)})`;
    mctx.fillRect(px(a.x) - 0.5, py(a.y) - 0.5, 1, 1);
  });

  if (!dotGlows) dotGlows = buildDotGlows();
  const charted = game.chartedCount();
  for (const site of revealedSites(game.world, charted)) {
    const dx = px(site.x);
    const dy = py(site.y);
    // Iteration 9: every dot glows in its own colour (charted: teal)
    // and carries a white-hot core — a textured beacon, not a flat disc.
    const glow = dotGlows[site.charted ? 'teal' : site.kind];
    const gs = site.charted ? 20 : 24;
    mctx.globalAlpha = site.charted ? 0.4 : 0.55;
    mctx.drawImage(glow, dx - gs / 2, dy - gs / 2, gs, gs);
    mctx.globalAlpha = 1;
    // v3: bigger dots, and a faint ring around uncharted sites so they
    // read as destinations, not dust.
    // v6: the ring and dot wear the site's own accent colour.
    if (!site.charted) {
      mctx.strokeStyle = SITE_ACCENT_SOFT[site.kind];
      mctx.lineWidth = 1;
      mctx.beginPath();
      mctx.arc(dx, dy, 6.5, 0, TAU);
      mctx.stroke();
    }
    mctx.fillStyle = site.charted ? PALETTE.teal : SITE_ACCENT[site.kind];
    mctx.beginPath();
    // Iteration 7: dots 4.5/3.5 -> 5/4 px — destinations must survive
    // the contact sheet's small bottom frames.
    mctx.arc(dx, dy, site.charted ? 5 : 4, 0, TAU);
    mctx.fill();
    mctx.fillStyle = 'rgba(255,255,255,0.85)';
    mctx.beginPath();
    mctx.arc(dx, dy, 1.3, 0, TAU);
    mctx.fill();
  }

  if (game.navMarker) {
    mctx.strokeStyle = PALETTE.amber;
    mctx.lineWidth = 1.5;
    const mx = px(game.navMarker.x);
    const my = py(game.navMarker.y);
    mctx.beginPath();
    mctx.moveTo(mx - 5, my);
    mctx.lineTo(mx + 5, my);
    mctx.moveTo(mx, my - 5);
    mctx.lineTo(mx, my + 5);
    mctx.stroke();
  }

  // The ship: a bright glowing dot with a short direction tick.
  // v4 replaces the v3 white triangle, which read as a cursor at
  // minimap scale. A dot says "you are here"; the tick says which
  // way you are pointed.
  // Iteration 9: a faint outer ring, so the ship reads as an
  // instrument contact, not a lone pixel.
  const sx = px(game.ship.x);
  const sy = py(game.ship.y);
  mctx.save();
  mctx.shadowColor = '#5EEAD4';
  mctx.shadowBlur = 5;
  mctx.fillStyle = '#FFFFFF';
  mctx.beginPath();
  mctx.arc(sx, sy, 3.5, 0, TAU);
  mctx.fill();
  mctx.restore();
  mctx.strokeStyle = 'rgba(255,255,255,0.35)';
  mctx.lineWidth = 1;
  mctx.beginPath();
  mctx.arc(sx, sy, 6.5, 0, TAU);
  mctx.stroke();
  mctx.strokeStyle = 'rgba(232,237,247,0.9)';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.moveTo(sx + Math.cos(game.ship.angle) * 4, sy + Math.sin(game.ship.angle) * 4);
  mctx.lineTo(sx + Math.cos(game.ship.angle) * 9, sy + Math.sin(game.ship.angle) * 9);
  mctx.stroke();
}
