// daynight.js — the island's clock. t runs 0..1 per day; 0 is 06:00.
// Phases: day to 0.50, dusk to 0.64, night to 0.90, dawn to 1.00.

import { DAY_LENGTH } from "./config.js";

export function createCycle() {
  return { t: 0.05, day: 1 };
}

// Advances the clock; returns "dawn" on the tick a new day begins.
export function advanceCycle(cycle, dt) {
  cycle.t += dt / DAY_LENGTH;
  if (cycle.t >= 1) {
    cycle.t -= 1;
    cycle.day += 1;
    return "dawn";
  }
  return null;
}

export function phaseAt(t) {
  if (t < 0.5) return "day";
  if (t < 0.64) return "dusk";
  if (t < 0.9) return "night";
  return "dawn";
}

export function isNight(t) {
  return t >= 0.62;
}

export function clockText(t) {
  const mins = Math.floor(((t * 24 + 6) % 24) * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

const DARK_KEYS = [
  [0.0, 0.0], [0.46, 0.02], [0.56, 0.3], [0.64, 0.74],
  [0.78, 0.9], [0.9, 0.84], [0.96, 0.26], [1.0, 0.0],
];

export function darknessAt(t) {
  for (let i = 1; i < DARK_KEYS.length; i++) {
    const [t1, v1] = DARK_KEYS[i];
    if (t <= t1) {
      const [t0, v0] = DARK_KEYS[i - 1];
      return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
    }
  }
  return 0;
}

// Night falls as a blue-black wash, but the biologist's storm lamp
// holds a pool of light around the player so the dark stays readable.
// Day gets a warm wash so noon reads as noon. A red vignette closes
// in with the local fog density.
export function drawLighting(ctx, cycle, w, h, localFog, px, py) {
  const dark = darknessAt(cycle.t);
  if (dark > 0.01) {
    const a = dark * 0.8;
    const g = ctx.createRadialGradient(px, py, 70, px, py, 430);
    g.addColorStop(0, `rgba(6,10,34,${(a * 0.25).toFixed(3)})`);
    g.addColorStop(0.55, `rgba(6,10,34,${(a * 0.72).toFixed(3)})`);
    g.addColorStop(1, `rgba(6,10,34,${a.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // The lamp's warm heart.
    const warm = ctx.createRadialGradient(px, py, 8, px, py, 120);
    warm.addColorStop(0, `rgba(255,196,110,${(dark * 0.20).toFixed(3)})`);
    warm.addColorStop(1, "rgba(255,196,110,0)");
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = "rgba(255,205,120,0.06)";
    ctx.fillRect(0, 0, w, h);
  }
  if (localFog > 0) {
    const a = [0, 0.08, 0.2, 0.38][localFog];
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, h * 0.78);
    g.addColorStop(0, "rgba(160,20,20,0)");
    g.addColorStop(1, `rgba(160,20,20,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}
