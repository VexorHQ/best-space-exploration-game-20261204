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
    // Engine trail: three particles per step, sprayed behind the nozzle.
    // R4: denser than the old two, so a burn reads as a burn at contact
    // sheet scale; the burn rate and physics are unchanged.
    for (let i = 0; i < 3; i++) {
      const back = ship.angle + Math.PI + (rng() - 0.5) * 0.5;
      const spread = 12 + rng() * 8;
      ship.trail.push({
        x: ship.x + Math.cos(back) * spread,
        y: ship.y + Math.sin(back) * spread,
        vx: -ship.vx * 0.1 + (rng() - 0.5) * 20,
        vy: -ship.vy * 0.1 + (rng() - 0.5) * 20,
        life: 0.5 + rng() * 0.3,
        maxLife: 0.8,
      });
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
