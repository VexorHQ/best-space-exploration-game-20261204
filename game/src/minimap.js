// minimap.js: the sector minimap — storm shade, journey trail,
// route dash, site dots, nav marker, ship dot. Split out of
// render.js in R4; it reads the renderer for its canvas context
// and the game for state, and draws nothing else.

import { WORLD, PALETTE } from './config.js';
import { SITE_ACCENT, SITE_ACCENT_SOFT } from './sprites.js';
import { revealedSites } from './world.js';

const TAU = Math.PI * 2;

export function drawMinimap(renderer, game) {
  const { mctx, minimap } = renderer;
  const W = minimap.width;
  const H = minimap.height;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(10,14,26,0.9)';
  mctx.fillRect(0, 0, W, H);
  const scale = Math.min(W / WORLD.w, H / WORLD.h);
  const ox = (W - WORLD.w * scale) / 2;
  const oy = (H - WORLD.h * scale) / 2;
  const px = (x) => ox + x * scale;
  const py = (y) => oy + y * scale;

  mctx.strokeStyle = PALETTE.panelEdge;
  mctx.lineWidth = 1;
  mctx.strokeRect(ox, oy, WORLD.w * scale, WORLD.h * scale);

  const stormX = Math.max(ox, Math.min(ox + WORLD.w * scale, px(game.stormFrontX())));
  // Iteration 7: rust 0.34 -> 0.40 and a 2 px amber edge — the storm
  // must read on the minimap at contact-sheet size, matching the
  // stronger world wash in render.js.
  mctx.fillStyle = 'rgba(224,101,74,0.40)';
  mctx.fillRect(ox, oy, Math.max(0, stormX - ox), WORLD.h * scale);
  mctx.strokeStyle = 'rgba(255,176,32,0.9)';
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(stormX, oy);
  mctx.lineTo(stormX, oy + WORLD.h * scale);
  mctx.stroke();

  // The journey so far: charted sites joined in survey order, so
  // the minimap shows a route taken, not only dots collected.
  const chartedSites = game.world.sites.filter((site) => site.charted);
  if (chartedSites.length > 1) {
    mctx.strokeStyle = 'rgba(94,234,212,0.6)';
    mctx.lineWidth = 2;
    mctx.beginPath();
    chartedSites.forEach((site, i) => {
      if (i === 0) mctx.moveTo(px(site.x), py(site.y));
      else mctx.lineTo(px(site.x), py(site.y));
    });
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

  // The Shatter as a faint dotted band.
  mctx.fillStyle = 'rgba(143,160,184,0.35)';
  for (const a of game.world.asteroids) {
    mctx.fillRect(px(a.x) - 0.5, py(a.y) - 0.5, 1, 1);
  }

  const charted = game.chartedCount();
  for (const site of revealedSites(game.world, charted)) {
    // v3: bigger dots, and a faint ring around uncharted sites so they
    // read as destinations, not dust.
    // v6: the ring and dot wear the site's own accent colour.
    if (!site.charted) {
      mctx.strokeStyle = SITE_ACCENT_SOFT[site.kind];
      mctx.lineWidth = 1;
      mctx.beginPath();
      mctx.arc(px(site.x), py(site.y), 6.5, 0, TAU);
      mctx.stroke();
    }
    mctx.fillStyle = site.charted ? PALETTE.teal : SITE_ACCENT[site.kind];
    mctx.beginPath();
    // Iteration 7: dots 4.5/3.5 -> 5/4 px — destinations must survive
    // the contact sheet's small bottom frames.
    mctx.arc(px(site.x), py(site.y), site.charted ? 5 : 4, 0, TAU);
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
  mctx.strokeStyle = 'rgba(232,237,247,0.9)';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.moveTo(sx + Math.cos(game.ship.angle) * 4, sy + Math.sin(game.ship.angle) * 4);
  mctx.lineTo(sx + Math.cos(game.ship.angle) * 9, sy + Math.sin(game.ship.angle) * 9);
  mctx.stroke();
}