// Audio: everything is synthesised with WebAudio, no sound files. The
// context is created only after the first key or click (autoplay policy),
// and every sound is a short function so the game loop just calls a name.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.thrustNodes = null; // {src, noise, gain, filter}
    this.alarmFiredAt = new Set(); // thresholds already sounded this run
  }

  ensure() {
    if (this.ctx) {
      // Iteration 8: resume() on a suspended context returns a promise
      // that only settles later — and closing the context (restart)
      // rejects every pending one at once. Without a handler that was
      // a burst of ~20 unhandled rejections on every R restart. So:
      // (a) every resume() gets a .catch, (b) resume is retried at most
      // once a second instead of every frame.
      if (this.ctx.state === 'suspended') {
        const now = performance.now();
        if (now - (this._lastResumeTry || 0) > 1000) {
          this._lastResumeTry = now;
          this.ctx.resume().catch(() => { /* autoplay policy: stays suspended, fine */ });
        }
      }
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // Shut the engine down: stop the thrust loop and close the context, so
  // a restart does not leave a dead AudioContext (and its nodes) behind.
  close() {
    if (this.thrustNodes) {
      try { this.thrustNodes.noise.stop(); } catch (_) { /* already stopped */ }
      try { this.thrustNodes.osc.stop(); } catch (_) { /* already stopped */ }
      this.thrustNodes = null;
    }
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.master = null;
      ctx.close().catch(() => { /* closing a suspended context is fine */ });
    }
  }

  // --- one-shot helpers -------------------------------------------------

  _tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noiseBurst(dur, filterFreq, gain, when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  // --- the game's sounds -----------------------------------------------

  // Scan ping: a sine sweep falling from 880 to 220 Hz.
  ping() {
    this._tone(880, 0.5, 'sine', 0.22, 0, 220);
  }

  // Discovery chime: three notes, C5 E5 G5, staggered.
  chime() {
    this._tone(523.25, 0.5, 'sine', 0.22, 0);
    this._tone(659.25, 0.5, 'sine', 0.22, 0.09);
    this._tone(783.99, 0.7, 'sine', 0.22, 0.18);
  }

  // Collision thud: a low noise burst.
  thud() {
    this._noiseBurst(0.22, 220, 0.5);
  }

  // UI blip.
  blip() {
    this._tone(1200, 0.06, 'sine', 0.12);
  }

  // Storm alarm: two low beeps. Fires once per threshold per run.
  alarm(threshold) {
    if (this.alarmFiredAt.has(threshold)) return;
    this.alarmFiredAt.add(threshold);
    this._tone(440, 0.18, 'square', 0.1, 0);
    this._tone(440, 0.18, 'square', 0.1, 0.28);
  }

  // Win fanfare: a short rising arpeggio.
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, 0.55, 'triangle', 0.2, i * 0.11));
  }

  // --- continuous thrust -----------------------------------------------
  // Filtered noise plus a low oscillator; gain follows whether the ship
  // is thrusting. Started on first thrust, stopped on mute/unload.

  setThrust(on) {
    if (!this.ctx) return;
    if (on && !this.thrustNodes) {
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0.05;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      noise.connect(filter);
      filter.connect(gain);
      osc.connect(oscGain);
      oscGain.connect(gain);
      gain.connect(this.master);
      noise.start();
      osc.start();
      this.thrustNodes = { noise, osc, gain };
    }
    if (this.thrustNodes) {
      const target = on ? 0.16 : 0;
      this.thrustNodes.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }
}
