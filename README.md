# LENTERA — A Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/VexorHQ/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/VexorHQ/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A small survey ship, SSV Lentera of the Meridian Cartographic Society, has three minutes to chart seven sites in the Ember Reaches before a solar storm arrives.
Fuel is the only resource that matters: thrust burns it, scans cost it, and the
only way back is to siphon it from a gas giant or drill it from an ice moon.
The storm is a front that crosses the sector from west to east; flying behind
it drains the hull and shoves the ship east, so every route is priced in fuel
and in distance from the front. The objective line names the next site, its
data value, the estimated fuel to reach it, and how far behind the storm is.

## How to play

Serve the `game/` folder with any static server and open `game/index.html` in
desktop Chrome. No network is needed; everything is local files.

- **W / Up** — thrust
- **A / D or Left / Right** — turn
- **S / Down** — brake
- **Space** — scan (2 fuel, charts a site within range)
- **E (hold)** — harvest fuel near the Ashen Giant (+9/s) or the Salt Flats (+6/s)
- **Click the map** — set a nav marker and see the estimated fuel cost to reach it
- **P / Esc** — pause · **R** — restart · **M** — mute · **Enter** — launch

## The sector

Seven sites, further out and worth more as you go: Kestrel's Rest, the Salt
Flats of Ilya, the Vesper Derelict, the Ashen Giant, the Choir Stones, the Pale
Garden, and the Last Beacon, which only appears on the map after three sites
are charted. Charting the Vesper also reveals a dropped fuel tank (+25, one
pickup). Between the inner and outer sites lies the Shatter, an asteroid belt:
a hit costs 10 hull.

Win by charting all seven before the front crosses the sector. Lose if the
timer runs out, the hull gives out, or the tanks run dry while the ship drifts.

## Notes

- Plain Canvas 2D and synthesised WebAudio; no libraries, no network requests.
- Deterministic: `?seed=` rebuilds the same sector (default 7), and
  `?shot=cover|scan|refuel|end&seed=7` opens a fixed scene for screenshots.
