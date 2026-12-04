// render.js: everything drawn on canvas. The world (nebula, stars with
// parallax, site portraits, asteroids, ship, scan ring, siphon stream) and
// the minimap. HUD text lives in the DOM (log.js); the canvas carries only
// the world itself, so it stays readable when the camera moves.

import { WORLD, PALETTE, SCAN, HARVEST } from './config.js';
import { revealedSites } from './world.js';

const TAU = Math.PI * 2;

// v6 "No Man's Sky" grade (theme-factory NMS palette, replacing the v4
// "Ember Reaches" grade as the dominant look): warm amber engine light,
// teal data, saturated pink/violet/teal nebula depth, deep violet
// shadows. Defined here, NOT in config.js — config.js is gameplay-only
// and must not change. The grade is one palette used consistently by
// nebula, sites, HUD and ship; the full token list is in BUILD-V6.md.
const GRADE = {
  trailCore: '#FFE9B8', // warm white-hot engine core
  trailMid: 'rgba(255,178,48,0.85)',
  trailEdge: 'rgba(255,140,20,0)',
  beaconPulse: '#FFD24A',
};

// v6 (theme-factory NMS palette): each site's own saturated accent
// colour — the same values as SITE_AURA in world.js. Uncharted sites
// wear their own colour (ring, label, minimap dot); charted sites stay
// teal, so done and to-do are still told apart at a glance.
const SITE_ACCENT = {
  rock: '#FF8A2E', ice: '#4DE8FF', station: '#FF5AA0', gas: '#FF9E2E',
  monument: '#FF4AD8', ocean: '#8AE84A', beacon: '#FFD24A',
};
// Translucent versions for the minimap's faint ring around uncharted sites.
const SITE_ACCENT_SOFT = {
  rock: 'rgba(255,138,46,0.4)', ice: 'rgba(77,232,255,0.4)', station: 'rgba(255,90,160,0.4)',
  gas: 'rgba(255,158,46,0.4)', monument: 'rgba(255,74,216,0.4)', ocean: 'rgba(138,232,74,0.4)',
  beacon: 'rgba(255,210,74,0.4)',
};

// The SSV Lentera herself, pre-rendered once at 2x: a survey ship, not
// an arrowhead. Junes, 4 Des: "masa kapalnya kaya mata panah".
// Root cause (systematic-debugging): the v3 hull was one perfect
// triangle with a single dome dot — a cursor. The v4 silhouette breaks
// the triangle four ways (Gemini consult 4 Des, verified by rendering):
// twin engine pods (double-point rear), a swallowtail notch between
// them, swept mid-hull fins that break the straight nose-to-tail
// diagonal, and a blunted nose with a rounded cockpit bulb. Local
// coords, nose +x, 46 long x 32 wide — the same footprint as v3, so
// shot framing and the collision radius (13) are untouched.
function paintShipSprite() {
  // 2.5x supersampled canvas: the ship is painted at 1.25x its local
  // size (the v3 sizing choice — a survey ship must read at a glance)
  // and blitted back down to 72x54, so the edges stay crisp.
  const c = document.createElement('canvas');
  c.width = 144;
  c.height = 108;
  const ctx = c.getContext('2d');
  ctx.scale(2.5, 2.5);
  ctx.translate(36, 27);
  ctx.lineJoin = 'round';

  // Swept fins first (behind the fuselage): mid-hull shoulders that
  // break the straight diagonal from nose to tail.
  // v6: fins in vivid orange — NMS ships wear bold paint, not grey.
  for (const s of [1, -1]) {
    ctx.fillStyle = '#FF7A1E';
    ctx.beginPath();
    ctx.moveTo(-2, 6 * s);
    ctx.lineTo(-14, 16 * s);
    ctx.lineTo(-16.5, 16 * s);
    ctx.lineTo(-9, 6.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,232,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, 6 * s);
    ctx.lineTo(-14, 16 * s);
    ctx.stroke();
  }

  // Engine pods: two rounded blocks at the rear corners — the
  // double-point rear. The open space between them is the swallowtail
  // notch; a cursor never has one.
  // v6: pods darkened so the orange paint and amber nozzles pop.
  for (const s of [1, -1]) {
    const py = 9 * s;
    ctx.fillStyle = '#3A3E4E';
    ctx.strokeStyle = '#232838';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-22, py - 3, 10, 6, 3);
    ctx.fill();
    ctx.stroke();
    // Nozzle: amber mouth + hot dot at the very rear of each pod.
    ctx.fillStyle = '#FF7A1E';
    ctx.fillRect(-23, py - 2, 2, 4);
    ctx.fillStyle = '#FFE9A0';
    ctx.beginPath();
    ctx.arc(-23, py, 1.6, 0, TAU);
    ctx.fill();
  }

  // Fuselage: elongated body, blunted rounded nose, a waist that
  // narrows mid-ship, and a V-notch at the rear centre.
  // v6: bold NMS paint — cream white melting into vivid orange along
  // the hull, instead of the old cool grey. Same silhouette, same
  // footprint, same collision radius.
  const hull = ctx.createLinearGradient(20, 0, -14, 0);
  hull.addColorStop(0, '#FFF6E8');
  hull.addColorStop(0.55, '#FFC46B');
  hull.addColorStop(1, '#FF7A1E');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(17, -5);
  ctx.quadraticCurveTo(24, 0, 17, 5); // blunted nose, not a point
  ctx.lineTo(2, 7);
  ctx.lineTo(-10, 6.5);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-9, 0); // swallowtail notch
  ctx.lineTo(-13, -4);
  ctx.lineTo(-10, -6.5);
  ctx.lineTo(2, -7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,232,0.95)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Hull panel lines.
  ctx.strokeStyle = 'rgba(40,48,64,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(14, -3);
  ctx.lineTo(-8, -3.5);
  ctx.moveTo(14, 3);
  ctx.lineTo(-8, 3.5);
  ctx.moveTo(2, -6.5);
  ctx.lineTo(2, 6.5);
  ctx.stroke();
  // v5: darker underside — a translucent wash over the lower half of
  // the hull, so the body has depth instead of reading flat.
  ctx.fillStyle = 'rgba(40,48,64,0.25)';
  ctx.beginPath();
  ctx.moveTo(17, 5);
  ctx.lineTo(2, 7);
  ctx.lineTo(-10, 6.5);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-9, 0);
  ctx.lineTo(17, 0);
  ctx.closePath();
  ctx.fill();

  // Cockpit canopy: a rounded teal bulb, not a sharp tip.
  // v6: brighter electric teal, so the canopy reads against the orange hull.
  const canopy = ctx.createRadialGradient(9, -2, 1, 11, 0, 8);
  canopy.addColorStop(0, '#6FF5E2');
  canopy.addColorStop(1, '#1EC8B0');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(11, 0, 7, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,237,247,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(12.5, -1.5, 3, 1.6, 0, 0, TAU);
  ctx.fill();

  // Antenna mast + dish on the dorsal side.
  ctx.strokeStyle = '#FFE9C9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(2, -6);
  ctx.lineTo(5, -11);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(6.5, -12, 3, -0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // v6: magenta tip on the antenna — the ship's third paint colour.
  ctx.fillStyle = '#FF4AD8';
  ctx.beginPath();
  ctx.arc(2, -6, 1.2, 0, TAU);
  ctx.fill();

  // Nav lights: red port, green starboard, on the wingtips.
  for (const [y, color] of [[-16, '#FF5A4A'], [16, '#4AFF9A']]) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-15, y, 1.8, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // White position light on the nose.
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(23, 0, 1.2, 0, TAU);
  ctx.fill();
  // v6: cheatlines (magenta dorsal, electric teal ventral), a rear
  // observation window, a ventral sensor blister, and nose sensor dots
  // — surface detail that reads at cover scale. The two cheatlines are
  // now the ship's bold paint lines: magenta against the orange hull
  // on top, teal underneath. Footprint unchanged.
  ctx.strokeStyle = 'rgba(255,74,216,0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(13, -4.2);
  ctx.lineTo(-9, -5.4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(46,232,216,0.9)';
  ctx.beginPath();
  ctx.moveTo(13, 4.2);
  ctx.lineTo(-9, 5.4);
  ctx.stroke();
  ctx.fillStyle = '#1EC8B0';
  ctx.beginPath();
  ctx.ellipse(-3, 0, 3.5, 2.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(-2, -0.8, 1.4, 0.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FF7A1E';
  ctx.beginPath();
  ctx.roundRect(-8, 6.8, 8, 3, 1.5);
  ctx.fill();
  ctx.fillStyle = '#FFD24A';
  ctx.beginPath();
  ctx.arc(-4, 8.3, 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(40,48,64,0.8)';
  for (const nx of [15, 17.5, 20]) {
    ctx.beginPath();
    ctx.arc(nx, 0, 0.7, 0, TAU);
    ctx.fill();
  }

  return c;
}

// ease-out cubic: entrances (scan ring, banner handled in CSS).
export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
// ease-out expo: the fast, bright part of the discovery ring.
export function easeOutExpo(t) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export class Renderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.viewW = 0;
    this.viewH = 0;
    this.dpr = 1;
    // Engine-trail glow dot, pre-rendered once: a soft amber core fading
    // to transparent, blitted per trail point (no per-frame gradients).
    // v4: warmer (white-hot core, orange edge) to match the grade.
    const dot = document.createElement('canvas');
    dot.width = 16;
    dot.height = 16;
    const dctx = dot.getContext('2d');
    const dg = dctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    dg.addColorStop(0, GRADE.trailCore);
    dg.addColorStop(0.35, GRADE.trailMid);
    dg.addColorStop(1, GRADE.trailEdge);
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 16, 16);
    this.trailDot = dot;
    // v5: a second, teal trail dot — the cooling tail of the exhaust
    // turns teal as it ages (motion-design: colour as secondary motion,
    // amber head -> teal tail).
    const teal = document.createElement('canvas');
    teal.width = 16;
    teal.height = 16;
    const tctx = teal.getContext('2d');
    const tg = tctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    tg.addColorStop(0, 'rgba(160,245,225,0.9)');
    tg.addColorStop(0.4, 'rgba(94,234,212,0.55)');
    tg.addColorStop(1, 'rgba(94,234,212,0)');
    tctx.fillStyle = tg;
    tctx.fillRect(0, 0, 16, 16);
    this.trailDotTeal = teal;
    // v5: a soft halo behind the ship herself — the hero element gets a
    // glow so she reads against any background, even at contact-sheet
    // size. Pre-rendered once, no per-frame cost.
    // v6: the halo is magenta-cored now — the ship glows with the
    // nebula's colour, not plain amber.
    const halo = document.createElement('canvas');
    halo.width = 64;
    halo.height = 64;
    const hctx = halo.getContext('2d');
    const hg = hctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    hg.addColorStop(0, 'rgba(255,90,200,0.25)');
    hg.addColorStop(0.5, 'rgba(46,232,216,0.12)');
    hg.addColorStop(1, 'rgba(46,232,216,0)');
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, 64, 64);
    this.shipHalo = halo;
    // v6: one pre-rendered glow sprite per site accent colour — the
    // breathing halo behind each uncharted site. Seven small canvases,
    // no per-frame gradients, no per-frame cost.
    this.siteGlows = {};
    for (const [kind, color] of Object.entries(SITE_ACCENT)) {
      const g = document.createElement('canvas');
      g.width = 64;
      g.height = 64;
      const gctx = g.getContext('2d');
      const gg = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gg.addColorStop(0, color);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = gg;
      gctx.fillRect(0, 0, 64, 64);
      this.siteGlows[kind] = g;
    }
    // The ship herself, pre-rendered once (see paintShipSprite).
    this.shipSprite = paintShipSprite();
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.viewW = this.canvas.clientWidth;
    this.viewH = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  // Camera: world coords of the viewport centre, lagging behind the ship.
  camOf(ship, cam, dt) {
    const k = 1 - Math.exp(-3.2 * dt); // smooth lag, never linear
    cam.x += (ship.x - cam.x) * k;
    cam.y += (ship.y - cam.y) * k;
    return cam;
  }

  toScreen(wx, wy, cam) {
    return {
      x: wx - cam.x + this.viewW / 2,
      y: wy - cam.y + this.viewH / 2,
    };
  }

  draw(game) {
    const { ctx, dpr, viewW, viewH } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, viewW, viewH);
    const { world, ship, cam, time } = game;

    // Nebula: pre-rendered, drifts slowly with game time (ambient layer).
    // v4 (systematic-debugging): the v2/v3 formula subtracted WORLD.w/2
    // and WORLD.h/2 as well, which shifted the whole nebula up-left by
    // (1300, 900) — most of the screen showed bare ink, which is why
    // the background always read "dark and empty" no matter how bright
    // the clouds were painted. The correct 0.9-parallax mapping is
    // screen = view/2 + (world - cam) * 0.9, so the canvas origin goes
    // at view/2 - cam * 0.9. Pure background: no gameplay, no rng.
    const nebX = -cam.x * 0.9 + viewW / 2 + Math.sin(time * 0.02) * 12;
    const nebY = -cam.y * 0.9 + viewH / 2 + Math.cos(time * 0.017) * 10;
    ctx.globalAlpha = 1;
    ctx.drawImage(world.nebula, nebX, nebY);
    ctx.globalAlpha = 1;

    // Stars, three parallax layers, gentle twinkle from game time.
    // A star's offset from the sector centre is scaled by its depth, so
    // the far layer barely moves while the near layer drifts with the ship.
    // v3: each star keeps its own colour (warm/cool/white) and the
    // brightest near stars get a cross sparkle.
    for (const s of world.stars) {
      const sx = viewW / 2 + (s.x - WORLD.w / 2 - (cam.x - WORLD.w / 2) * s.depth);
      const sy = viewH / 2 + (s.y - WORLD.h / 2 - (cam.y - WORLD.h / 2) * s.depth);
      if (sx < -4 || sx > viewW + 4 || sy < -4 || sy > viewH + 4) continue;
      const tw = 0.8 + 0.2 * Math.sin(time * s.twinkle + s.phase);
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillStyle = s.color || PALETTE.star;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, TAU);
      ctx.fill();
      if (s.spike) {
        ctx.globalAlpha = s.alpha * tw * 0.7;
        ctx.strokeStyle = s.color || PALETTE.star;
        ctx.lineWidth = 1;
        const L = s.r * 4.5;
        ctx.beginPath();
        ctx.moveTo(sx - L, sy);
        ctx.lineTo(sx + L, sy);
        ctx.moveTo(sx, sy - L);
        ctx.lineTo(sx, sy + L);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    const inView = (x, y, pad) => {
      const p = this.toScreen(x, y, cam);
      return p.x > -pad && p.x < viewW + pad && p.y > -pad && p.y < viewH + pad;
    };

    // Site portraits.
    // Sites whose portrait centre sits behind an opaque HUD panel are
    // not drawn at all: the panel already hides the portrait, and
    // drawing the label anyway leaves a stray label poking out from
    // behind the panel edge (v3 cover: "Pale Garden" under the minimap;
    // v3 end: Choir Stones under the Data panel). The minimap still
    // shows their dots, and the site reappears as the camera moves.
    const occluded = (p) =>
      (p.x < 280 && p.y < 195) || // top-left instruments
      (p.x > 1035 && p.y < 220) || // minimap + nav estimate
      (p.x > 880 && p.y > 385); // ship's log (tallest, 5 entries)
    for (const site of world.sites) {
      if (!site.revealed && !site.charted) continue;
      if (!inView(site.x, site.y, site.radius + 90)) continue;
      const p = this.toScreen(site.x, site.y, cam);
      if (occluded(p)) continue;
      // v6: the site breathes — its own accent glow behind the portrait,
      // pulsing slowly on game time (a pure function of time, so shot
      // mode stays byte-identical). Uncharted sites only; charted ones
      // have already given up their light.
      if (!site.charted) {
        const breathe = 0.18 + 0.07 * Math.sin(time * 1.5 + site.x * 0.01);
        const gs = site.radius * 4.4;
        ctx.globalAlpha = breathe;
        ctx.drawImage(this.siteGlows[site.kind], p.x - gs / 2, p.y - gs / 2, gs, gs);
        ctx.globalAlpha = 1;
      }
      const size = site.portrait.width;
      ctx.drawImage(site.portrait, p.x - size / 2, p.y - size / 2);
      // Charted sites get a teal ring; uncharted revealed ones wear
      // their own accent colour, not generic amber.
      ctx.strokeStyle = site.charted ? PALETTE.teal : SITE_ACCENT[site.kind];
      ctx.globalAlpha = site.charted ? 0.9 : 0.45;
      ctx.lineWidth = site.charted ? 2.5 : 1.5;
      ctx.setLineDash(site.charted ? [] : [6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius + 10, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      // Name label under the site, in the site's own colour.
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = site.charted ? PALETTE.teal : SITE_ACCENT[site.kind];
      ctx.fillText(site.name, p.x, p.y + site.radius + 26);
      if (site.charted) {
        ctx.fillStyle = PALETTE.teal;
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText('charted', p.x, p.y + site.radius + 42);
      }
    }

    // The Last Beacon, once revealed, breathes: two slow pulse rings on
    // a 2 s cycle (motion-design ambient layer). Pure function of game
    // time, so shot mode stays byte-identical.
    const beaconSite = world.sites.find((s) => s.id === 'beacon');
    if (beaconSite && beaconSite.revealed && inView(beaconSite.x, beaconSite.y, 140)) {
      const p = this.toScreen(beaconSite.x, beaconSite.y, cam);
      const phase = (time % 2) / 2;
      for (let k = 0; k < 2; k++) {
        const ph = (phase + k * 0.5) % 1;
        ctx.strokeStyle = GRADE.beaconPulse;
        ctx.globalAlpha = 0.3 * (1 - ph);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 40 + ph * 40, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Vesper's dropped fuel tank.
    if (world.cache.revealed && !world.cache.taken && inView(world.cache.x, world.cache.y, 60)) {
      const p = this.toScreen(world.cache.x, world.cache.y, cam);
      const pulse = 0.6 + 0.4 * Math.sin(time * 3);
      ctx.strokeStyle = PALETTE.amber;
      ctx.globalAlpha = 0.5 + 0.3 * pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16 + pulse * 3, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.amber;
      ctx.fillRect(p.x - 8, p.y - 5, 16, 10);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`+${HARVEST.cacheFuel}`, p.x, p.y + 3);
    }

    // Asteroids of the Shatter. v3: pre-rendered shaded sprites (radial
    // light, craters, rim light), blitted rotated by the fixed build-time
    // angle — same silhouette, same position, same collision radius as v2.
    for (const a of world.asteroids) {
      if (!inView(a.x, a.y, a.r + 10)) continue;
      const p = this.toScreen(a.x, a.y, cam);
      if (a.sprite) {
        const s = a.sprite.width;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(a.rot);
        ctx.drawImage(a.sprite, -s / 2, -s / 2);
        ctx.restore();
        continue;
      }
      // Fallback flat fill (only if a sprite failed to build). Six
      // entries now, matching ASTEROID_SHADES — shade 4 and 5 are the
      // v6 teal-grey and mauve-grey.
      const shades = ['#6B6470', '#5A5260', '#7A6E78', '#7A5A4A', '#4A6E68', '#6E4A68'];
      ctx.fillStyle = shades[a.shade];
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i++) {
        const [vx, vy] = a.verts[i];
        const rx = vx * Math.cos(a.rot) - vy * Math.sin(a.rot);
        const ry = vx * Math.sin(a.rot) + vy * Math.cos(a.rot);
        if (i === 0) ctx.moveTo(p.x + rx, p.y + ry);
        else ctx.lineTo(p.x + rx, p.y + ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,237,247,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Nav marker: crosshair + dotted line from the ship.
    if (game.navMarker) {
      const p = this.toScreen(game.navMarker.x, game.navMarker.y, cam);
      const sp = this.toScreen(ship.x, ship.y, cam);
      ctx.strokeStyle = PALETTE.amber;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 15, p.y);
      ctx.lineTo(p.x + 15, p.y);
      ctx.moveTo(p.x, p.y - 15);
      ctx.lineTo(p.x, p.y + 15);
      ctx.stroke();
    }

    // Scan pulses: expanding rings, ease-out cubic over 600 ms.
    // v4: softer — a glowing ring that fades outward instead of a hard
    // flat circle dominating the frame (same radius, same timing) — plus
    // a delayed echo ring (follow-through, Disney principle): the scan
    // answers twice, the second fainter and 0.2 s behind.
    for (const pulse of game.pulses) {
      const age = (time - pulse.start) / (SCAN.pulseMs / 1000);
      if (age < 0 || age > 1) continue;
      const p = this.toScreen(pulse.x, pulse.y, cam);
      const r = SCAN.pulseRadius * easeOutCubic(age);
      ctx.strokeStyle = PALETTE.teal;
      ctx.globalAlpha = 0.5 * (1 - age);
      ctx.shadowColor = PALETTE.teal;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.2 * (1 - age);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.55, 0, TAU);
      ctx.stroke();
      const age2 = age - 0.2;
      if (age2 > 0) {
        const r2 = SCAN.pulseRadius * easeOutCubic(age2);
        ctx.globalAlpha = 0.22 * (1 - age2);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r2, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Discovery rings: fast ease-out-expo flash at the site just charted.
    for (const ring of game.discoveryRings) {
      const age = (time - ring.start) / 0.3;
      if (age < 0 || age > 1) continue;
      const p = this.toScreen(ring.x, ring.y, cam);
      const r = (ring.radius + 60) * easeOutExpo(age);
      ctx.strokeStyle = PALETTE.teal;
      ctx.globalAlpha = 0.65 * (1 - age);
      ctx.shadowColor = PALETTE.teal;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // Siphon stream while harvesting: bright teal flecks flowing to the ship.
    if (game.harvesting) {
      const target = game.harvestTarget;
      for (const f of game.siphonFlecks) {
        const p = this.toScreen(f.x, f.y, cam);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = target === 'gas' ? PALETTE.teal : '#BFE8FF';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Engine trail: pre-rendered glow dots, fading as they age.
    // v4 (motion-design): the fade follows an ease-out curve, not a
    // straight line — the dots shrink and dim fast, then linger faint,
    // like a real exhaust cooling.
    // v5: bigger dots (4 + eased*9) and a teal cooling tail — the
    // exhaust's colour tells its age (amber head -> teal tail).
    for (const pt of ship.trail) {
      const p = this.toScreen(pt.x, pt.y, cam);
      const a = Math.max(0, pt.life / pt.maxLife);
      const eased = Math.pow(a, 1.5);
      const size = 4 + eased * 9;
      ctx.globalAlpha = eased * 0.85;
      ctx.drawImage(this.trailDot, p.x - size / 2, p.y - size / 2, size, size);
      if (a < 0.55) {
        ctx.globalAlpha = (0.55 - a) * 0.9;
        ctx.drawImage(this.trailDotTeal, p.x - size / 2, p.y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;

    // The ship: SSV Lentera, pre-rendered sprite (see paintShipSprite).
    // Shot presets may scale the ship up for framing (game.shipScale);
    // gameplay always draws it at scale 1. The collision radius in
    // config.js is untouched.
    // v5: the ship herself is drawn 1.35x larger (Junes, 5 Des 00:52:
    // "still too small at cover scale 1x"). Visual only — physics,
    // collision radius and trail emission are unchanged. Shot presets
    // compensate (scan 1.5 -> 1.1 in game.js) so scan framing stays.
    const sp = this.toScreen(ship.x, ship.y, cam);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    const shipScale = (game.shipScale || 1) * 1.35;
    ctx.scale(shipScale, shipScale);
    ctx.rotate(ship.angle);
    // v5: the halo rides with the ship (drawn in ship-local space, so
    // it turns with her) — 120 px across at scale 1, centred on her.
    ctx.drawImage(this.shipHalo, -60, -60, 120, 120);
    // Twin engine flames, one per pod nozzle, flickering on two
    // harmonics so the flame never looks mechanical. Drawn behind the
    // sprite, in ship-local space.
    // v5: longer (16 + flick, was 12) and brighter, with a white-hot
    // core line down each flame.
    if (ship.thrusting) {
      const flick = Math.sin(time * 40) * 2 + Math.sin(time * 63) * 1.5;
      for (const s of [1, -1]) {
        const ny = 9 * s;
        const L = 16 + flick * 1.2;
        const fg = ctx.createLinearGradient(-22, ny, -22 - L, ny);
        fg.addColorStop(0, 'rgba(255,210,138,0.95)');
        fg.addColorStop(1, 'rgba(255,140,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-22, ny - 3);
        ctx.lineTo(-22 - L, ny);
        ctx.lineTo(-22, ny + 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-22, ny);
        ctx.lineTo(-22 - L * 0.7, ny);
        ctx.stroke();
        const gg = ctx.createRadialGradient(-23, ny, 0, -23, ny, 11 + flick * 0.6);
        gg.addColorStop(0, 'rgba(255,176,32,0.8)');
        gg.addColorStop(1, 'rgba(255,176,32,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(-23, ny, 11 + flick * 0.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.drawImage(this.shipSprite, -36, -27, 72, 54);
    ctx.restore();

    // Screen shake after a collision: applied by translating the whole
    // frame, decayed in game.js. (Shake offset is baked into cam.)
    this.drawMinimap(game);
  }

  drawMinimap(game) {
    const { mctx, minimap } = this;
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
      mctx.arc(px(site.x), py(site.y), site.charted ? 4.5 : 3.5, 0, TAU);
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
}
