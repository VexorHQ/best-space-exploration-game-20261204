// Input: keyboard + mouse, kept in one place so game.js never touches
// event listeners directly. Exposes a plain state object the loop reads,
// plus one-shot flags (scanPressed, pausePressed...) that the loop consumes.

export function createInput(canvas) {
  const state = {
    keys: new Set(),
    thrust: false,
    left: false,
    right: false,
    brake: false,
    harvest: false,
    scanQueued: false, // Space only: consumed by the loop once
    pauseQueued: false,
    restartQueued: false,
    muteQueued: false,
    startQueued: false, // Enter on the title screen
    mouseX: 0,
    mouseY: 0,
    clickWorld: null, // {x, y} in world coords, set on canvas click
    interacted: false, // first key/click: unlocks WebAudio
  };

  const KEYMAP = {
    KeyW: 'thrust', ArrowUp: 'thrust',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyS: 'brake', ArrowDown: 'brake',
    KeyE: 'harvest',
  };

  function onKeyDown(e) {
    state.interacted = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    state.keys.add(e.code);
    const mapped = KEYMAP[e.code];
    if (mapped) state[mapped] = true;
    if (e.code === 'Space') state.scanQueued = true;
    if (e.code === 'KeyP' || e.code === 'Escape') state.pauseQueued = true;
    if (e.code === 'KeyR') state.restartQueued = true;
    if (e.code === 'KeyM') state.muteQueued = true;
    if (e.code === 'Enter') state.startQueued = true;
  }

  function onKeyUp(e) {
    state.keys.delete(e.code);
    const mapped = KEYMAP[e.code];
    if (mapped) state[mapped] = false;
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
  }

  function onClick(e) {
    state.interacted = true;
    onMouseMove(e);
    // A click sets a nav marker only. Scanning is Space only: a click near
    // a site used to scan as well, burning 2 fuel when the player only
    // meant to drop a marker.
    state.clickWorld = { sx: state.mouseX, sy: state.mouseY };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  // Detach every listener this input attached, so a restart (which builds
  // a fresh input) does not leave the old one listening on the same
  // window/canvas and pointing at a discarded game state.
  state.destroy = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('click', onClick);
  };

  // Test hooks: the playtest drives these instead of synthesising keys.
  state.setKey = (code, down) => {
    if (down) onKeyDown({ code, repeat: false, preventDefault: () => {} });
    else onKeyUp({ code });
  };

  return state;
}
