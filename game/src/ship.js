// Ship physics: inertia, light drag, thrust/turn/brake, engine trail.
// updateShip is pure arithmetic on the ship object so the game loop and the
// deterministic shot runner can both drive it with a fixed dt.

import { SHIP, FUEL_MAX } from './config.js';

export function createShip() {
  return {
    x: SHIP.startX,
    y: SHIP.startY,
    vx: 0,
    vy: 0,
    angle: SHIP.startAngle,
    thrusting: false,
    braking: false,
    turning: 0, // -1 left, 0 none, +1 right
    trail: [], // {x, y, life} engine particles, newest last
    invulnerable: 0, // seconds of post-collision grace
  };
}

// Returns events the caller should react to: { burned } fuel used this step.
export function updateShip(ship, controls, dt, rng) {
  const events = { burned: 0 };
  ship.thrusting = false;
  ship.braking = false;
  ship.turning = 0;

  if (controls.left) ship.turning -= 1;
  if (controls.right) ship.turning += 1;
  ship.angle += ship.turning * SHIP.turnRate * dt;

  if (controls.thrust && controls.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    events.burned = SHIP.thrustFuel * dt;
    // Engine trail: mirrored PAIRS from the two pod nozzles, so the
    // exhaust reads as two symmetric streams, not one lopsided blob.
    // Iteration 8 (Junes, 7 Des: "api pesawatnya ga simetris"): the old
    // code sprayed 3 particles from the ship CENTRE with an independent
    // random angle/spread/velocity each, so the whole plume landed on
    // one side whenever the ship turned. Now each pair draws ONE set of
    // random values and mirrors it across the ship's axis: same
    // back-distance, same life, same along-track jitter, and the
    // perpendicular jitter with flipped sign, emitted from the nozzle
    // mouths (local x -22, y +/-9 — the same coords as the twin flames
    // in render.js). The rng call order per step is fixed, so the
    // seeded stream — and the byte-identical screenshots — survive.
    // Burn rate and physics are unchanged; 2 pairs/step (4 particles)
    // replaces 3 singles, near-identical density.
    const ux = Math.cos(ship.angle);
    const uy = Math.sin(ship.angle);
    const vxPerp = -uy;
    const vyPerp = ux;
    for (let i = 0; i < 2; i++) {
      const back = rng() * 8; // drift behind the nozzle mouth
      const perpJit = (rng() - 0.5) * 6; // sideways scatter, mirrored
      const alongJit = (rng() - 0.5) * 10; // along-track scatter, shared
      const perpVel = (rng() - 0.5) * 20; // sideways drift, mirrored
      const life = 0.5 + rng() * 0.3; // shared: both dots fade together
      for (const s of [1, -1]) {
        const ox = -22 - back;
        const oy = s * 9 + s * perpJit;
        ship.trail.push({
          x: ship.x + ux * ox + vxPerp * oy,
          y: ship.y + uy * ox + vyPerp * oy,
          vx: -ship.vx * 0.1 - ux * alongJit + vxPerp * (s * perpVel),
          vy: -ship.vy * 0.1 - uy * alongJit + vyPerp * (s * perpVel),
          life,
          maxLife: 0.8,
        });
      }
    }
  }

  if (controls.brake) {
    ship.braking = true;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const cut = Math.min(speed, SHIP.brakeDecel * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }

  // Light drag, then clamp to top speed.
  const dragK = Math.exp(-SHIP.drag * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World bounds: the sector edge is a soft wall, not a cliff.
  const m = SHIP.radius;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > 2600 - m) { ship.x = 2600 - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > 1800 - m) { ship.y = 1800 - m; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Trail ages out; cap the list so a long burn stays cheap.
  for (const p of ship.trail) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  ship.trail = ship.trail.filter((p) => p.life > 0);
  if (ship.trail.length > 220) ship.trail.splice(0, ship.trail.length - 220);

  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  return events;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function clampFuel(fuel) {
  return Math.max(0, Math.min(FUEL_MAX, fuel));
}
