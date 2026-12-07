// Log + HUD: the ship's log is DOM, not canvas, so the text stays sharp
// in screenshots. This module owns every DOM node the game updates and the
// discovery banner. game.js calls addLog / updateHud / showBanner and
// never touches the DOM itself.

import { FUEL_MAX, HULL_MAX } from './config.js';

function fmtClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export class ShipLog {
  constructor(doc) {
    this.doc = doc;
    this.entries = []; // {t, text} newest last
    this.el = {
      fuelBar: doc.getElementById('fuel-bar'),
      fuelNum: doc.getElementById('fuel-num'),
      hullBar: doc.getElementById('hull-bar'),
      hullNum: doc.getElementById('hull-num'),
      dataNum: doc.getElementById('data-num'),
      timer: doc.getElementById('timer'),
      logList: doc.getElementById('log-list'),
      objective: doc.getElementById('objective'),
      banner: doc.getElementById('banner'),
      bannerTitle: doc.getElementById('banner-title'),
      bannerSub: doc.getElementById('banner-sub'),
      harvest: doc.getElementById('harvest'),
      navEstimate: doc.getElementById('nav-estimate'),
      fuelPanel: doc.getElementById('fuel-panel'),
      hullPanel: doc.getElementById('hull-panel'),
    };
    this.bannerUntil = -1; // game time when the banner should hide
  }

  addLog(elapsed, text) {
    this.entries.push({ t: elapsed, text });
    this.renderLog();
  }

  renderLog() {
    const last = this.entries.slice(-3);
    this.el.logList.innerHTML = last
      .map((e) => `<div class="log-entry"><span class="log-time">T+${fmtClock(e.t)}</span><span class="log-text">${e.text}</span></div>`)
      .join('');
  }

  showBanner(title, sub, now) {
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub;
    this.el.banner.classList.add('show');
    this.bannerUntil = now + 2.5;
  }

  hideBanner() {
    this.el.banner.classList.remove('show');
    this.bannerUntil = -1;
  }

  updateHud(state) {
    // state: {fuel, hull, charted, sites, data, timeLeft, elapsed,
    //         objective, harvesting, navEstimate, lowFuel, lowHull}
    const fuelPct = (state.fuel / FUEL_MAX) * 100;
    const hullPct = (state.hull / HULL_MAX) * 100;
    this.el.fuelBar.style.width = `${fuelPct}%`;
    this.el.fuelNum.textContent = `${Math.floor(state.fuel)} / ${FUEL_MAX}`;
    this.el.hullBar.style.width = `${hullPct}%`;
    this.el.hullNum.textContent = `${Math.floor(state.hull)} / ${HULL_MAX}`;
    this.el.dataNum.textContent = `${state.charted} / ${state.sites} sites · ${state.data} data`;
    this.el.timer.textContent = `T-${fmtClock(state.timeLeft)}`;
    this.el.timer.classList.toggle('urgent', state.timeLeft <= 60);
    this.el.objective.textContent = state.objective;
    this.el.harvest.style.display = state.harvesting ? 'block' : 'none';
    if (state.harvesting) this.el.harvest.textContent = state.harvesting;
    this.el.navEstimate.style.display = state.navEstimate ? 'block' : 'none';
    if (state.navEstimate) this.el.navEstimate.textContent = state.navEstimate;
    this.el.fuelPanel.classList.toggle('low', state.fuel <= 25);
    this.el.hullPanel.classList.toggle('low', state.hull <= 30);
  }
}

export { fmtClock };
