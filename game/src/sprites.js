// sprites.js: the pre-rendered art — the NMS grade palette, each
// site's accent colour, and the SSV Lentera sprite herself. Split
// out of render.js in R4 so the outline shows sprite painting as
// its own job; the painting code itself is verbatim.

const TAU = Math.PI * 2;

// v6 "No Man's Sky" grade (theme-factory NMS palette, replacing the v4
// "Ember Reaches" grade as the dominant look): warm amber engine light,
// teal data, saturated pink/violet/teal nebula depth, deep violet
// shadows. Defined here in sprites.js, NOT in config.js — config.js is gameplay-only
// and must not change. The grade is one palette used consistently by
// nebula, sites, HUD and ship; the full token list is in BUILD-V6.md.
export const GRADE = {
  trailCore: '#FFE9B8', // warm white-hot engine core
  trailMid: 'rgba(255,178,48,0.85)',
  trailEdge: 'rgba(255,140,20,0)',
  beaconPulse: '#FFD24A',
};

// v6 (theme-factory NMS palette): each site's own saturated accent
// colour — the same values as SITE_AURA in world.js. Uncharted sites
// wear their own colour (ring, label, minimap dot); charted sites stay
// teal, so done and to-do are still told apart at a glance.
export const SITE_ACCENT = {
  rock: '#FF8A2E', ice: '#4DE8FF', station: '#FF5AA0', gas: '#FF9E2E',
  monument: '#FF4AD8', ocean: '#8AE84A', beacon: '#FFD24A',
};
// Translucent versions for the minimap's faint ring around uncharted sites.
export const SITE_ACCENT_SOFT = {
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
export function paintShipSprite() {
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