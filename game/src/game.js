// game.js: the loop and the rules. State machine: title -> playing ->
// paused -> won / lost. Scan, harvest, chart, collision, fuel cache,
// nav marker, win/lose checks, and the deterministic ?shot= presets all
// live here. Everything random comes from the seeded rng; the loop runs on
// a fixed dt in shot mode so screenshots are byte-identical.

import { WORLD, TIMER_START, SHIP, SCAN, HARVEST, STORM, ASTEROID_HIT, FUEL_MAX, HULL_MAX, DRIFT_LOSE_SECONDS, DRIFT_SPEED, LOG_COPY } from './config.js';
import { buildWorld, revealedSites } from './world.js';
import { createShip, updateShip, shipSpeed, clampFuel } from './ship.js';
import { createInput } from './input.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './render.js';
import { ShipLog } from './log.js';
import { mulberry32 } from './random.js';

const DT = 1 / 60;

export class Game {
  constructor(opts) {
    this.seed = opts.seed;
    this.rng = mulberry32(this.seed);
    this.world = buildWorld(this.seed);
    this.ship = createShip();
    this.input = createInput(opts.canvas);
    this.audio = new AudioEngine();
    this.renderer = new Renderer(opts.canvas, opts.minimap);
    this.log = new ShipLog(document);
    this.state = 'title'; // title | playing | paused | won | lost
    this.time = 0; // game clock, seconds; fixed in shot mode
    this.elapsed = 0; // seconds since launch (drives log timestamps)
    this.timeLeft = TIMER_START;
    this.fuel = FUEL_MAX;
    this.hull = HULL_MAX;
    this.data = 0;
    this.scanCooldown = 0;
    this.pulses = []; // {x, y, start}
    this.discoveryRings = []; // {x, y, radius, start}
    this.navMarker = null; // {x, y}
    this.harvesting = null; // 'gas' | 'ice' | null
    this.harvestTarget = null;
    this.siphonFlecks = []; // {x, y} flowing to the ship while harvesting
    this.driftSeconds = 0;
    this.inStorm = false;
    this.shake = 0; // screen shake magnitude, decays
    this.cam = { x: this.ship.x, y: this.ship.y };
    this.loseReason = null;
    this.winStats = null;
    this.shot = opts.shot || null;
    this.titleEl = document.getElementById('title-screen');
    this.endEl = document.getElementById('end-screen');
    this.endTitle = document.getElementById('end-title');
    this.endText = document.getElementById('end-text');
    this.endStats = document.getElementById('end-stats');
    this.pauseEl = document.getElementById('pause-screen');
    this.shotMode = this.shot !== null;
    this.shipScale = 1; // shot presets may enlarge the ship for framing; gameplay stays 1
    this._lastFrame = 0;
    this._boundLoop = this._loop.bind(this);
  }

  chartedCount() {
    return this.world.sites.filter((s) => s.charted).length;
  }

  stormFrontX() {
    const t = Math.max(0, Math.min(1, this.elapsed / TIMER_START));
    return STORM.startX + (STORM.endX - STORM.startX) * t;
  }

  routeTarget() {
    const cache = this.world.cache;
    if (cache.revealed && !cache.taken && this.fuel < 45) {
      return { x: cache.x, y: cache.y, name: "Vesper's tank", cache: true };
    }
    const charted = this.chartedCount();
    const open = revealedSites(this.world, charted).filter((s) => !s.charted);
    if (open.length === 0) return null;
    let best = open[0];
    let bestD = Infinity;
    for (const s of open) {
      const d = Math.hypot(s.x - this.ship.x, s.y - this.ship.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  routeEstimateText(target) {
    const d = Math.hypot(target.x - this.ship.x, target.y - this.ship.y);
    const fuel = Math.ceil(d * 0.012) + (target.cache ? 0 : SCAN.cost);
    const gap = Math.round(this.ship.x - this.stormFrontX());
    const storm = gap < 0 ? 'inside storm' : `storm ${gap}px behind`;
    return `≈${fuel} fuel · ${storm}`;
  }

  nextObjective() {
    const target = this.routeTarget();
    if (!target) return 'Sector charted. Head home.';
    const action = target.cache ? `Recover ${target.name} (+${HARVEST.cacheFuel})` : `Next: ${target.name} (+${target.data} data)`;
    return `${action} · ${this.routeEstimateText(target)}`;
  }

  // --- starting ---------------------------------------------------------

  start() {
    this.state = 'playing';
    this.titleEl.classList.add('hidden');
    this.log.addLog(0, LOG_COPY.start);
    this.audio.ensure();
    this.audio.blip();
  }

  restart() {
    const seed = this.seed;
    const shot = this.shot;
    const wasMuted = this.audio ? this.audio.muted : false;
    // Detach the old input listeners and close the old AudioContext first,
    // or every restart would stack another set of window/canvas listeners
    // and another live audio context on top of the fresh Game below.
    if (this.input && this.input.destroy) this.input.destroy();
    if (this.audio && this.audio.close) this.audio.close();
    const fresh = new Game({ seed, canvas: this.renderer.canvas, minimap: this.renderer.minimap, shot });
    // Swap the fresh state in place so the running loop keeps its handle.
    Object.assign(this, fresh);
    this.audio.muted = wasMuted; // the fresh engine starts unmuted; keep the player's choice
    this._boundLoop = this._loop.bind(this); // Object.assign copied fresh's bound loop; rebind to this
    this._lastFrame = 0;
    this.endEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    this.titleEl.classList.remove('hidden');
    this.log.renderLog();
    if (this.shotMode) this.applyShot(this.shot);
    // Iteration 8: restart means "fly again", not "back to title".
    // The end screen promises "Press R to fly again", but the old code
    // left the fresh game on the title screen, so R then needed Enter
    // as well. A restart now starts the run at once (shot mode already
    // sets state playing inside applyShot above).
    else this.start();
  }

  // --- the frame loop ----------------------------------------------------

  run() {
    this.renderer.resize();
    window.addEventListener('resize', () => this.renderer.resize());
    if (this.shotMode) {
      this.applyShot(this.shot);
      return; // shot mode renders once, on a fixed clock, no rAF
    }
    requestAnimationFrame(this._boundLoop);
  }

  _loop(t) {
    const dt = Math.min(0.05, (t - this._lastFrame) / 1000 || DT);
    this._lastFrame = t;
    this.update(dt);
    this.renderer.draw(this);
    this.log.updateHud(this.hudState());
    // The loop keeps running after a win/loss: the end screen is live and
    // R must restart from it. update() itself is a no-op for the world
    // once the state is won or lost.
    requestAnimationFrame(this._boundLoop);
  }

  hudState() {
    return {
      fuel: this.fuel,
      hull: this.hull,
      charted: this.chartedCount(),
      sites: this.world.sites.length,
      data: this.data,
      timeLeft: this.timeLeft,
      elapsed: this.elapsed,
      objective: this.state === 'playing' ? this.nextObjective() : 'SSV Lentera, Meridian Cartographic Society',
      harvesting: this.harvesting === 'gas' ? 'Siphoning the Giant — tanks filling'
        : this.harvesting === 'ice' ? 'Drilling the flats — tanks filling' : null,
      navEstimate: this.navMarker ? this.navEstimateText() : null,
    };
  }

  // Fuel estimate to the nav marker: thrust burns ~2/s at ~180 px/s cruise,
  // so about 0.012 fuel per pixel, plus one scan at the far end.
  navEstimateText() {
    const d = Math.hypot(this.navMarker.x - this.ship.x, this.navMarker.y - this.ship.y);
    const est = Math.ceil(d * 0.012) + 2;
    return `Nav marker — ≈ ${est} fuel to reach`;
  }

  // --- update -------------------------------------------------------------

  update(dt) {
    const input = this.input;

    if (input.interacted) this.audio.ensure();
    if (input.muteQueued) {
      input.muteQueued = false;
      this.audio.setMuted(!this.audio.muted);
    }

    if (this.state === 'title') {
      // A key pressed on the title screen must not leak into the run that
      // follows it: R/P/Space/click queued here used to fire on the first
      // frame after launch, restarting or pausing the game at once.
      input.restartQueued = false;
      input.pauseQueued = false;
      input.scanQueued = false;
      input.clickWorld = null;
      if (input.startQueued) {
        input.startQueued = false;
        this.start();
      } else {
        // Title backdrop: slow drift across the sector.
        this.time += dt;
        this.cam.x = 900 + Math.sin(this.time * 0.03) * 500;
        this.cam.y = 900 + Math.cos(this.time * 0.021) * 260;
        return;
      }
    }

    if (input.restartQueued) {
      input.restartQueued = false;
      if (this.state !== 'title') this.restart();
      return;
    }

    if (this.state === 'paused') {
      if (input.pauseQueued) {
        input.pauseQueued = false;
        this.state = 'playing';
        this.pauseEl.classList.add('hidden');
      }
      this.audio.setThrust(false);
      return;
    }

    if (this.state === 'won' || this.state === 'lost') return;

    // Pause toggle.
    if (input.pauseQueued) {
      input.pauseQueued = false;
      this.state = 'paused';
      this.pauseEl.classList.remove('hidden');
      this.audio.setThrust(false);
      return;
    }

    this.time += dt;
    this.elapsed += dt;
    this.timeLeft = Math.max(0, TIMER_START - this.elapsed);

    // Storm alarm at the 60 s mark (and 30 s, and 10 s).
    for (const mark of [60, 30, 10]) {
      if (this.timeLeft <= mark && this.timeLeft + dt > mark) this.audio.alarm(mark);
    }

    // Click -> nav marker (screen coords to world coords).
    if (input.clickWorld) {
      const { sx, sy } = input.clickWorld;
      input.clickWorld = null;
      const wx = sx - this.renderer.viewW / 2 + this.cam.x;
      const wy = sy - this.renderer.viewH / 2 + this.cam.y;
      this.navMarker = { x: Math.max(0, Math.min(WORLD.w, wx)), y: Math.max(0, Math.min(WORLD.h, wy)) };
      this.audio.blip();
    }

    // Ship physics.
    const controls = {
      thrust: input.thrust,
      left: input.left,
      right: input.right,
      brake: input.brake,
      fuel: this.fuel,
    };
    const events = updateShip(this.ship, controls, dt, this.rng);
    this.fuel = clampFuel(this.fuel - events.burned);
    this.audio.setThrust(this.ship.thrusting && this.fuel > 0);

    // Camera follows with lag; collision shake decays on top of it.
    this.renderer.camOf(this.ship, this.cam, dt);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 26);
      this.cam.x += (this.rng() - 0.5) * this.shake;
      this.cam.y += (this.rng() - 0.5) * this.shake;
    }

    // Behind the storm front the hull takes damage and the wind shoves
    // Lentera east. The log line fires once per entry into the front.
    const behindStorm = this.ship.x < this.stormFrontX();
    if (behindStorm) {
      this.hull = Math.max(0, this.hull - STORM.hullDrain * dt);
      this.ship.vx += STORM.pushAccel * dt;
      this.shake = Math.max(this.shake, 3);
      if (!this.inStorm) {
        this.log.addLog(this.elapsed, 'Storm front on the hull. Lentera is being pushed east — fly out of it.');
        this.audio.alarm(30);
      }
    }
    this.inStorm = behindStorm;

    // Scan.
    if (this.scanCooldown > 0) this.scanCooldown -= dt;
    if (input.scanQueued) {
      input.scanQueued = false;
      this.tryScan();
    }

    // Harvest (hold E near the Giant or the Flats).
    this.updateHarvest(dt);

    // Fuel cache pickup.
    if (this.world.cache.revealed && !this.world.cache.taken) {
      const d = Math.hypot(this.world.cache.x - this.ship.x, this.world.cache.y - this.ship.y);
      if (d < HARVEST.cacheRadius) {
        this.world.cache.taken = true;
        this.fuel = clampFuel(this.fuel + HARVEST.cacheFuel);
        this.log.addLog(this.elapsed, `Recovered Vesper's dropped tank. +${HARVEST.cacheFuel} fuel, and it still smells like her engine room.`);
        this.audio.chime();
      }
    }

    // Asteroid collisions.
    if (this.ship.invulnerable <= 0) {
      for (const a of this.world.asteroids) {
        const d = Math.hypot(a.x - this.ship.x, a.y - this.ship.y);
        if (d < a.r + SHIP.radius) {
          this.hull = Math.max(0, this.hull - ASTEROID_HIT);
          this.ship.invulnerable = 1;
          this.shake = 14;
          this.audio.thud();
          // Bounce off the rock.
          const nx = (this.ship.x - a.x) / (d || 1);
          const ny = (this.ship.y - a.y) / (d || 1);
          const dot = this.ship.vx * nx + this.ship.vy * ny;
          this.ship.vx -= 2 * dot * nx;
          this.ship.vy -= 2 * dot * ny;
          this.ship.vx *= 0.5;
          this.ship.vy *= 0.5;
          this.ship.x = a.x + nx * (a.r + SHIP.radius + 1);
          this.ship.y = a.y + ny * (a.r + SHIP.radius + 1);
          this.log.addLog(this.elapsed, 'Hull strike in the Shatter. Lentera bounces off the rock and keeps flying.');
          break;
        }
      }
    }

    // Banner expiry.
    if (this.log.bannerUntil > 0 && this.time > this.log.bannerUntil) this.log.hideBanner();

    // Old pulses and rings drop out.
    this.pulses = this.pulses.filter((p) => this.time - p.start < SCAN.pulseMs / 1000 + 0.1);
    this.discoveryRings = this.discoveryRings.filter((r) => this.time - r.start < 0.35);

    // Win / lose.
    if (this.chartedCount() === this.world.sites.length) return this.win();
    if (this.timeLeft <= 0) return this.lose('time');
    if (this.hull <= 0) return this.lose('hull');
    if (this.fuel <= 0 && shipSpeed(this.ship) < DRIFT_SPEED) {
      this.driftSeconds += dt;
      if (this.driftSeconds >= DRIFT_LOSE_SECONDS) return this.lose('fuel');
    } else {
      this.driftSeconds = 0;
    }
  }

  tryScan() {
    if (this.fuel < SCAN.cost || this.scanCooldown > 0) return;
    this.fuel = clampFuel(this.fuel - SCAN.cost);
    this.scanCooldown = SCAN.cooldown;
    this.pulses.push({ x: this.ship.x, y: this.ship.y, start: this.time });
    this.audio.ping();

    // Chart the nearest uncharted revealed site inside the chart radius.
    const charted = this.chartedCount();
    let best = null;
    let bestD = Infinity;
    for (const site of revealedSites(this.world, charted)) {
      if (site.charted) continue;
      const d = Math.hypot(site.x - this.ship.x, site.y - this.ship.y);
      if (d < SCAN.chartRadius && d < bestD) { best = site; bestD = d; }
    }
    if (best) this.chartSite(best);
  }

  chartSite(site) {
    site.charted = true;
    this.data += site.data;
    this.discoveryRings.push({ x: site.x, y: site.y, radius: site.radius, start: this.time });
    this.log.addLog(this.elapsed, site.log);
    this.log.showBanner(`${site.name} charted`, `+${site.data} data · ${this.chartedCount()} of ${this.world.sites.length} sites`, this.time);
    this.audio.chime();
    // The Beacon is revealed as soon as any three sites are charted, not
    // only when Vesper is the one charted: the map, the objective and the
    // canvas portrait must agree with each other.
    if (this.chartedCount() >= 3) {
      const beacon = this.world.sites.find((s) => s.id === 'beacon');
      if (beacon) beacon.revealed = true;
    }
    if (site.id === 'vesper') {
      // Vesper's discovery opens the Last Beacon and drops a fuel tank.
      this.world.cache.revealed = true;
      const beacon = this.world.sites.find((s) => s.id === 'beacon');
      beacon.revealed = true;
      this.log.addLog(this.elapsed, 'Beacon fix received. A new site is on the map, further out than the rest.');
    }
  }

  updateHarvest(dt) {
    const gas = this.world.sites.find((s) => s.id === 'ashen');
    const ice = this.world.sites.find((s) => s.id === 'ilya');
    let target = null;
    let rate = 0;
    if (Math.hypot(gas.x - this.ship.x, gas.y - this.ship.y) < HARVEST.gasRadius) {
      target = 'gas';
      rate = HARVEST.gasRate;
    } else if (Math.hypot(ice.x - this.ship.x, ice.y - this.ship.y) < HARVEST.iceRadius) {
      target = 'ice';
      rate = HARVEST.iceRate;
    }
    if (this.input.harvest && target && this.fuel < FUEL_MAX) {
      this.harvesting = target;
      this.harvestTarget = target;
      this.fuel = clampFuel(this.fuel + rate * dt);
      // Flecks stream from the site toward the ship, in a narrow
      // corridor — not a speckle across the whole planet face.
      // Iteration 8: the old code spawned flecks uniformly in a disc of
      // radius*0.8 around the site centre, so the refuel shot showed
      // ~40 teal dots scattered over the Giant like confetti. Now each
      // fleck starts on the site's near edge, on the line to the ship,
      // with only +/-18 px of sideways jitter: a visible stream being
      // drunk, not noise. Same count (3/step), same speed, same cap.
      const src = target === 'gas' ? gas : ice;
      const dxs = this.ship.x - src.x;
      const dys = this.ship.y - src.y;
      const ds = Math.hypot(dxs, dys) || 1;
      const ux = dxs / ds;
      const uy = dys / ds;
      for (let i = 0; i < 3; i++) {
        const along = src.radius * (0.45 + this.rng() * 0.25);
        const side = (this.rng() - 0.5) * 36;
        this.siphonFlecks.push({
          x: src.x + ux * along - uy * side,
          y: src.y + uy * along + ux * side,
          tx: this.ship.x,
          ty: this.ship.y,
        });
      }
    } else {
      this.harvesting = null;
    }
    // Flecks drift toward the ship and vanish on arrival.
    for (const f of this.siphonFlecks) {
      const dx = this.ship.x - f.x;
      const dy = this.ship.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const step = 420 * dt;
      f.x += (dx / d) * step;
      f.y += (dy / d) * step;
    }
    this.siphonFlecks = this.siphonFlecks.filter((f) => Math.hypot(this.ship.x - f.x, this.ship.y - f.y) > 16);
    if (this.siphonFlecks.length > 90) this.siphonFlecks.splice(0, this.siphonFlecks.length - 90);
  }

  // --- endings ------------------------------------------------------------

  win() {
    this.state = 'won';
    this.audio.fanfare();
    this.audio.setThrust(false);
    this.log.addLog(this.elapsed, LOG_COPY.win);
    this.winStats = {
      sites: this.chartedCount(),
      data: this.data,
      fuel: Math.floor(this.fuel),
      timeLeft: this.timeLeft,
    };
    this.endTitle.textContent = 'Sector charted';
    this.endTitle.className = 'end-title win';
    this.endText.textContent = LOG_COPY.win;
    this.endStats.innerHTML =
      `<div><span>${this.winStats.sites} / 7</span> sites charted</div>` +
      `<div><span>${this.winStats.data}</span> data points</div>` +
      `<div><span>${this.winStats.fuel}</span> fuel remaining</div>` +
      `<div><span>${Math.floor(this.winStats.timeLeft / 60)}:${String(Math.floor(this.winStats.timeLeft % 60)).padStart(2, '0')}</span> before the storm</div>`;
    this.endEl.classList.remove('hidden');
  }

  lose(kind) {
    this.state = 'lost';
    this.loseReason = kind;
    this.audio.setThrust(false);
    const text = kind === 'fuel' ? LOG_COPY.loseFuel : kind === 'time' ? LOG_COPY.loseTime : LOG_COPY.loseHull;
    this.log.addLog(this.elapsed, text);
    this.endTitle.textContent = kind === 'time' ? 'The storm arrived' : kind === 'fuel' ? 'Adrift' : 'Hull lost';
    this.endTitle.className = 'end-title lose';
    this.endText.textContent = text;
    this.endStats.innerHTML =
      `<div><span>${this.chartedCount()} / 7</span> sites charted</div>` +
      `<div><span>${this.data}</span> data points</div>` +
      `<div><span>${Math.floor(this.fuel)}</span> fuel remaining</div>`;
    this.endEl.classList.remove('hidden');
  }

  // --- deterministic screenshot presets ----------------------------------
  // Each shot sets an exact state, then steps the simulation a fixed
  // number of 1/60 s ticks (seeded rng, no wall clock), then renders once.
  // Nothing here reads Date.now or Math.random.

  applyShot(shot) {
    // Freeze every wall-clock CSS animation (launch pulse, banner ease,
    // bar transitions) so the screenshot depends only on the fixed game
    // state. Without this the pulsing "Press R to fly again" line alone
    // made the end shot differ by a few hundred pixels between takes.
    document.body.classList.add('shot-mode');
    this.shipScale = 1;
    this.titleEl.classList.add('hidden');
    this.state = 'playing';
    const S = this.world.sites;
    const byId = (id) => S.find((s) => s.id === id);
    const chart = (id) => {
      const s = byId(id);
      s.charted = true;
      this.data += s.data;
    };
    const logLine = (t, text) => this.log.entries.push({ t, text });

    if (shot === 'cover') {
      // Flying past the Ashen Giant, two sites charted, nav marker set for
      // the Choir Stones, fuel 64, storm clock at T-04:32.
      this.elapsed = 87.5;
      this.timeLeft = TIMER_START - 87.5;
      this.time = 87.5;
      chart('kestrel');
      chart('ilya');
      this.fuel = 64;
      logLine(0, LOG_COPY.start);
      logLine(41, byId('kestrel').log);
      logLine(79, byId('ilya').log);
      this.ship.x = 1560;
      this.ship.y = 800;
      this.ship.vx = 120;
      this.ship.vy = -40;
      this.ship.angle = -0.32;
      this.navMarker = { x: byId('choir').x, y: byId('choir').y };
      this.cam.x = this.ship.x;
      this.cam.y = this.ship.y;
      this.input.thrust = true;
      this._stepFixed(30); // half a second of burn: trail + glow settle
      this.input.thrust = false;
      // Frame the shot (v7): pull the camera back-left so the Salt Flats
      // portrait sits fully in frame upper-left, the Giant stays the hero
      // upper-right, and the ship reads bigger (shot-only scale 1.15, the
      // gameplay ship is unchanged). Two places in the cover, not one.
      this.shipScale = 1.15;
      this.cam.x = 1500;
      this.cam.y = 660;
    } else if (shot === 'scan') {
      // Mid-scan at the Choir Stones: pulse expanding, banner up, 3 log entries.
      // Storm clock at T-01:00 (119 s into the three-minute storm).
      this.elapsed = 119;
      this.timeLeft = TIMER_START - 119;
      this.time = 119;
      chart('kestrel');
      chart('ilya');
      chart('vesper');
      chart('choir');
      this.world.cache.revealed = true;
      byId('beacon').revealed = true;
      this.fuel = 58;
      logLine(0, LOG_COPY.start);
      logLine(35, byId('kestrel').log);
      logLine(65, byId('ilya').log);
      logLine(95, byId('vesper').log);
      logLine(119, byId('choir').log);
      this.ship.x = 1880;
      this.ship.y = 1180;
      this.ship.vx = 20;
      this.ship.vy = 10;
      this.ship.angle = 0.5;
      this.pulses.push({ x: this.ship.x, y: this.ship.y, start: this.time - 0.3 });
      this.discoveryRings.push({ x: byId('choir').x, y: byId('choir').y, radius: byId('choir').radius, start: this.time - 0.12 });
      this.log.showBanner('Choir Stones charted', '+30 data · 4 of 7 sites', this.time);
      // Frame the shot (v7): look up so the Choir Stones portrait sits
      // fully in frame bottom-right, clear of the log panel, Vesper stays
      // in frame at the left edge, and the ship reads bigger in the
      // middle with its pulse rings around it. v3: base ship drawn 1.25x
      // larger, so the shot scale drops 1.8 -> 1.5 to keep the same framing
      // as v2. v5: the base ship is now drawn 1.35x in render.js (v4: 1x),
      // so the shot scale drops 1.5 -> 1.1 to keep the same total framing
      // as v4 (1.5 vs 1.1 * 1.35 = 1.485).
      this.shipScale = 1.1;
      this._stepFixed(6); // 0.1 s: pulse mid-expansion, banner still up
      // Camera is set AFTER the steps: update() pulls the camera toward
      // the ship each tick (camOf), so an absolute framing set before the
      // steps would drift ~22 px toward the ship before the render.
      this.cam.x = 1800;
      this.cam.y = 1120;
    } else if (shot === 'refuel') {
      // Siphoning at the Ashen Giant, fuel 71 and rising, 3 log entries.
      // Storm clock at T-01:30 (89 s into the three-minute storm).
      this.elapsed = 89;
      this.timeLeft = TIMER_START - 89;
      this.time = 89;
      chart('kestrel');
      chart('ilya');
      chart('ashen');
      this.fuel = 65; // 0.75 s of siphon at 9/s below brings it to ~71 for the shot
      logLine(0, LOG_COPY.start);
      logLine(35, byId('kestrel').log);
      logLine(60, byId('ilya').log);
      logLine(89, byId('ashen').log);
      this.ship.x = 1700;
      this.ship.y = 860;
      this.ship.vx = 0;
      this.ship.vy = 0;
      this.ship.angle = -Math.PI / 2;
      this.input.harvest = true;
      this.cam.x = this.ship.x;
      this.cam.y = this.ship.y;
      this._stepFixed(45); // 0.75 s of siphon: flecks in flight, fuel ticking up
      this.input.harvest = false;
      // Frame the shot: look down-left so Pale Garden slips off the top
      // right edge and Vesper's ring slips off the bottom edge, while the
      // Giant stays fully in frame and Ilya sits clear below the HUD
      // panels instead of peeking out from behind them.
      this.cam.x = this.ship.x - 160;
      this.cam.y = this.ship.y - 220;
    } else if (shot === 'end') {
      // Sector charted: the win screen over a dimmed map, full log.
      // Won with 15 s to spare (164 s into the three-minute storm).
      this.elapsed = 164;
      this.timeLeft = TIMER_START - 164;
      this.time = 164;
      for (const s of S) chart(s.id);
      this.world.cache.revealed = true;
      this.world.cache.taken = true;
      this.fuel = 23;
      logLine(0, LOG_COPY.start);
      logLine(25, byId('kestrel').log);
      logLine(45, byId('ilya').log);
      logLine(75, byId('vesper').log);
      logLine(105, byId('choir').log);
      logLine(125, byId('ashen').log);
      logLine(145, byId('pale').log);
      logLine(164, byId('beacon').log);
      // Iteration 8: the ship no longer sits exactly on the beacon
      // (2440,1500) — in the old end shot she merged with the beacon
      // portrait and her lower half hid behind its label pill. She now
      // parks 150 px east and 90 px north of it, nose pointing up-right
      // into open sky, clear of the portrait ring, its label, the win
      // card and the log panel.
      this.ship.x = 2590;
      this.ship.y = 1410;
      this.ship.vx = 0;
      this.ship.vy = 0;
      this.ship.angle = -0.6;
      this.cam.x = this.ship.x;
      this.cam.y = this.ship.y;
      this._stepFixed(6);
      // All seven are charted, so the first fixed step already called win();
      // the overlay and stats are up. Frame the shot (v7): look up so the
      // Beacon and the ship sit fully visible lower-centre, clear of the
      // win card and the log panel, with the beam rising behind the card's
      // right edge — the v6 framing left the Beacon crowded against the
      // card and the bottom-centre empty.
      // Iteration 3: shift the frame west so the Beacon and ship sit
      // right of centre and fill the empty right side of the end frame,
      // clear of the win card on the left and the log at bottom right.
      this.cam.x = 2350;
      this.cam.y = 1280;
      // Nothing more to do here.
      this.log.renderLog();
    } else {
      throw new Error(`unknown shot: ${shot}`);
    }

    this.log.renderLog();
    this.log.updateHud(this.hudState());
    this.renderer.resize();
    this.renderer.draw(this);
  }

  // Run N fixed ticks of update() without the rAF loop. Input flags set by
  // the preset stay as they are; the loop's own queue consumption applies.
  _stepFixed(n) {
    for (let i = 0; i < n; i++) this.update(DT);
  }
}
