// fog.js — the red fog: a density grid over the island that spreads
// from the crater every dawn. Density 0 clear, 1 trace, 2 thin, 3 dense.
// At night every infected cell breathes one step thicker.

import { FOG_CELL, FOG_COLS, FOG_ROWS, CRATER, FOG_SPREAD, PALETTE } from "./config.js";

const WINDS = [
  { x: 1, y: 0, name: "Timur" }, { x: 1, y: 1, name: "Tenggara" },
  { x: 0, y: 1, name: "Selatan" }, { x: -1, y: 1, name: "Barat Daya" },
  { x: -1, y: 0, name: "Barat" }, { x: -1, y: -1, name: "Barat Laut" },
  { x: 0, y: -1, name: "Utara" }, { x: 1, y: -1, name: "Timur Laut" },
];

export function createFog(rng) {
  const cells = new Uint8Array(FOG_COLS * FOG_ROWS);
  const ccx = Math.floor(CRATER.x / FOG_CELL), ccy = Math.floor(CRATER.y / FOG_CELL);
  for (let gy = 0; gy < FOG_ROWS; gy++) {
    for (let gx = 0; gx < FOG_COLS; gx++) {
      const d = Math.hypot(gx - ccx, gy - ccy) * FOG_CELL;
      let v = 0;
      if (d < 150) v = 3; else if (d < 300) v = 2; else if (d < 430) v = 1;
      cells[gy * FOG_COLS + gx] = v;
    }
  }
  return { cells, wind: WINDS[Math.floor(rng() * WINDS.length)] };
}

export function densityAt(fog, x, y) {
  const gx = Math.floor(x / FOG_CELL), gy = Math.floor(y / FOG_CELL);
  if (gx < 0 || gy < 0 || gx >= FOG_COLS || gy >= FOG_ROWS) return 0;
  return fog.cells[gy * FOG_COLS + gx];
}

// The density the player's lungs actually meet.
export function effectiveDensity(fog, x, y, night) {
  const d = densityAt(fog, x, y);
  if (night && d > 0) return Math.min(3, d + 1);
  return d;
}

// One dawn step: infected cells thicken their thinner neighbours.
export function spreadFog(fog, day, rng) {
  const p = FOG_SPREAD[Math.min(day, 7)] ?? 0.7;
  fog.wind = WINDS[Math.floor(rng() * WINDS.length)];
  const next = new Uint8Array(fog.cells);
  const w = fog.wind;
  for (let gy = 0; gy < FOG_ROWS; gy++) {
    for (let gx = 0; gx < FOG_COLS; gx++) {
      const src = fog.cells[gy * FOG_COLS + gx];
      if (src === 0) continue;
      const nbs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of nbs) {
        const nx = gx + dx, ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= FOG_COLS || ny >= FOG_ROWS) continue;
        const ni = ny * FOG_COLS + nx;
        if (fog.cells[ni] >= src) continue;
        let chance = p;
        if (dx === w.x && dy === w.y) chance += 0.15;      // downwind
        if (dx === -w.x && dy === -w.y) chance -= 0.1;     // upwind
        if (rng() < chance) next[ni] = Math.min(3, fog.cells[ni] + 1);
      }
    }
  }
  fog.cells = next;
}

const FOG_STYLE = [
  null,
  { rgb: PALETTE.fogTrace, a: 0.13 },
  { rgb: PALETTE.fogThin, a: 0.27 },
  { rgb: PALETTE.fogDense, a: 0.44 },
];

export function drawFog(ctx, fog, camX, camY, viewW, viewH, time) {
  const gx0 = Math.max(0, Math.floor(camX / FOG_CELL));
  const gy0 = Math.max(0, Math.floor(camY / FOG_CELL));
  const gx1 = Math.min(FOG_COLS - 1, Math.ceil((camX + viewW) / FOG_CELL));
  const gy1 = Math.min(FOG_ROWS - 1, Math.ceil((camY + viewH) / FOG_CELL));
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const d = fog.cells[gy * FOG_COLS + gx];
      if (d === 0) continue;
      const s = FOG_STYLE[d];
      const pulse = d === 3 ? 0.05 * Math.sin(time * 1.7 + (gx + gy) * 0.7) : 0;
      ctx.fillStyle = `rgba(${s.rgb},${(s.a + pulse).toFixed(3)})`;
      ctx.fillRect(gx * FOG_CELL - camX - 2, gy * FOG_CELL - camY - 2, FOG_CELL + 4, FOG_CELL + 4);
    }
  }
}
