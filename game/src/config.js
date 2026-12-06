// LENTERA config: every tuning number lives here so a playtest can retune
// the game without touching the rules in game.js or the drawing in render.js.

export const WORLD = { w: 2600, h: 1800 };

export const TIMER_START = 180; // three minutes before the storm front arrives

export const SHIP = {
  startX: 300,
  startY: 900,
  startAngle: -0.32, // nose already turned toward Kestrel's Rest
  radius: 13,
  thrustAccel: 165, // px/s^2 while W is held
  thrustFuel: 2, // fuel per second of thrust
  turnRate: 2.7, // rad/s
  brakeDecel: 190, // px/s^2 while S is held
  drag: 0.10, // velocity *= exp(-drag * dt)
  maxSpeed: 300,
};

export const SCAN = {
  cost: 2, // fuel per scan
  chartRadius: 230, // ship must be this close to a site to chart it
  pulseRadius: 420, // how far the visible ring expands
  pulseMs: 600, // ring expansion time
  cooldown: 0.8, // seconds between scans
};

export const HARVEST = {
  gasRate: 9, // fuel per second siphoned at the Ashen Giant
  iceRate: 6, // fuel per second drilled at the Salt Flats
  gasRadius: 300, // how close to the Giant's centre siphoning works
  iceRadius: 230, // how close to the Flats drilling works
  cacheRadius: 90, // pickup radius of the dropped Vesper fuel tank (v2: 70 was unforgiving on a braking approach)
  cacheFuel: 25,
};

export const ASTEROID_HIT = 10; // hull lost per collision
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const DRIFT_LOSE_SECONDS = 5; // fuel 0 + near-still this long = lost
export const DRIFT_SPEED = 15; // px/s counts as near-still
export const ALARM_AT = 60; // seconds left when the storm alarm sounds

// The storm is a front, not only a clock. It crosses the sector from west
// to east over the same three minutes, so lingering over an early site is
// a route decision: the front reaches the start at about 0:37, the Giant
// at about 2:04, and the Beacon just before the timer ends. Flying inside
// it damages the hull and pushes the ship east, out of the worst of it.
export const STORM = {
  startX: -300,
  endX: WORLD.w,
  hullDrain: 6, // hull per second while behind the front
  pushAccel: 55, // px/s^2 eastward while behind the front
  warningGap: 520, // px ahead of the front where the objective warns
};

// The seven sites, in the order a sensible route visits them. Distance from
// the start grows down the list, and so does the data each one is worth.
export const SITES = [
  {
    id: 'kestrel',
    name: "Kestrel's Rest",
    kind: 'rock',
    x: 580, y: 800, radius: 46,
    data: 10,
    log: "Kestrel's Rest: basalt plains, old survey markers from the first expedition. Someone was here 40 years ago and left the markers standing.",
  },
  {
    id: 'ilya',
    name: 'Salt Flats of Ilya',
    kind: 'ice',
    x: 980, y: 540, radius: 38,
    data: 15,
    log: "Ilya's flats are water ice under a salt crust. The drill takes it slow, but it takes it.",
  },
  {
    id: 'vesper',
    name: 'Vesper Derelict',
    kind: 'station',
    x: 1290, y: 1180, radius: 34,
    data: 20,
    log: "Vesper's docking ring is still warm. No one answers the hail. Her log points to a beacon further out, and a fuel tank she dropped on the way.",
  },
  {
    id: 'ashen',
    name: 'Ashen Giant',
    kind: 'gas',
    x: 1700, y: 640, radius: 92,
    data: 25,
    log: "The Giant's upper bands are thin enough to siphon. The ship drinks, the tanks fill. Don't stay in the deep bands.",
  },
  {
    id: 'choir',
    name: 'Choir Stones',
    kind: 'monument',
    x: 1980, y: 1280, radius: 40,
    data: 30,
    log: 'The stones hum when the scan passes over them. Not a signal, exactly. More like something clearing its throat.',
  },
  {
    id: 'pale',
    name: 'Pale Garden',
    kind: 'ocean',
    x: 2280, y: 480, radius: 52,
    data: 40,
    log: 'Pale Garden has open water and a green shoreline. No settlements, no wrecks. Just weather, doing its own thing.',
  },
  {
    id: 'beacon',
    name: 'The Last Beacon',
    kind: 'beacon',
    x: 2440, y: 1500, radius: 30,
    data: 60,
    hiddenUntilCharts: 3, // only appears on the map after 3 sites are charted
    log: 'The Last Beacon is still lit. Whoever built this network wanted the next ship to find it.',
  },
];

// The Shatter: an asteroid annulus between the inner and outer sites.
export const BELT = {
  cx: 1400, cy: 900,
  inner: 470, outer: 860,
  count: 48,
  minR: 10, maxR: 22,
  clearOfSite: 170, // no rock this close to a site (v2: 130 left rocks sitting on departure/arrival corridors)
  clearOfStart: 170,
};

export const LOG_COPY = {
  start: 'Lentera is on station at the edge of the Reaches. Storm front in three minutes. Chart what you can.',
  win: 'Sector charted. Seven sites, one log, and a ship that still flies. The storm can have the Reaches now.',
  loseFuel: 'Tanks dry. Lentera is a very expensive piece of debris with a very good logbook.',
  loseTime: 'The storm front arrived on schedule. The chart is partial, but it is real.',
  loseHull: 'Hull gave out in the Shatter. The log survives. Lentera does not.',
};

// Palette (frontend-design): instrument-panel colours of a survey ship,
// not a generic dark theme.
export const PALETTE = {
  ink: '#0A0E1A',
  panel: '#101827',
  panelEdge: '#24344D',
  amber: '#FFB020', // fuel, warnings
  teal: '#5EEAD4', // data, charted
  rust: '#E0654A', // hull danger
  star: '#E8EDF7', // star white
  muted: '#8FA0B8',
};
