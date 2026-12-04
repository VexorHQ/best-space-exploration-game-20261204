// main.js: thin boot. Parses the query (?seed=, ?shot=), builds the game,
// and starts it. No game logic lives here.

import { Game } from './game.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game-canvas');
const minimap = document.getElementById('minimap');

const game = new Game({ seed, canvas, minimap, shot });
game.run();

// Debug handle for playtesting only: the playtest drives the ship through
// it (teleport + real key events) so the win path can be exercised in a
// headless browser. It changes no rules and ships in the game.
window.__lentera = game;
