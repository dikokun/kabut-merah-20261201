// shots.js — deterministic scenes for the judging screenshots.
// Each stages a real mid-game state: nothing is drawn that the game
// cannot produce, and every journal tick shown is earned by the state.

import { spreadFog } from "./fog.js";
import { makeRng } from "./random.js";

function vitals(state, v) {
  Object.assign(state.player, v);
}

function place(state, i, x, y, mode, tx, ty) {
  const s = state.sirna[i % state.sirna.length];
  if (!s) return;
  s.x = x; s.y = y; s.homeX = x; s.homeY = y;
  s.mode = mode || "shamble";
  if (tx !== undefined) { s.tx = tx; s.ty = ty; s.searchT = 4; }
}

export function stageShot(state, scene) {
  const rng = makeRng(99);
  state.screen = "play";
  state.messages = [];
  const p = state.player;
  const inv = state.inv;

  if (scene === "1-cover") {
    state.cycle.day = 2; state.cycle.t = 0.1;
    spreadFog(state.fog, 2, rng);
    p.x = 415; p.y = 1862; p.facing = -3.05;
    inv.counts.driftwood = 4; inv.counts.scrap = 3; inv.counts.coconut = 2;
    inv.counts.leaf = 2; inv.counts.rattan = 1;
    inv.gear.mask = true;
    vitals(state, { infection: 12, hunger: 78, thirst: 65 });
    place(state, 0, 600, 1790, "shamble");
    place(state, 1, 672, 1872, "shamble");
  }

  if (scene === "2-jungle") {
    state.cycle.day = 3; state.cycle.t = 0.74;
    spreadFog(state.fog, 2, rng); spreadFog(state.fog, 3, rng);
    p.x = 1300; p.y = 905; p.facing = 0.5; p.crouch = true;
    inv.gear.mask = true; inv.gear.respirator = true; inv.gear.spear = true;
    inv.counts.leaf = 3; inv.counts.rattan = 2; inv.counts.scrap = 1; inv.counts.coconut = 1;
    inv.bandages = 1;
    vitals(state, { infection: 34, hunger: 64, thirst: 58 });
    state.traps.push({ x: 1445, y: 958, active: 5 });
    place(state, 8, 1505, 895, "alert", 1445, 958);
    place(state, 9, 1560, 985, "alert", 1445, 958);
    place(state, 10, 1475, 1050, "alert", 1445, 958);
  }

  if (scene === "3-crater") {
    state.cycle.day = 5; state.cycle.t = 0.22;
    for (let d = 2; d <= 5; d++) spreadFog(state.fog, d, rng);
    p.x = 2262; p.y = 905; p.facing = 0.9;
    inv.gear.mask = true; inv.gear.respirator = true; inv.gear.machete = true;
    inv.counts.moss = 2; inv.counts.kerosene = 1; inv.counts.leaf = 1; inv.counts.coconut = 1;
    inv.bandages = 1;
    vitals(state, { infection: 68, hunger: 55, thirst: 47 });
    place(state, 16, 2045, 985, "alert", 2045, 985);
    place(state, 17, 2105, 1095, "alert", 2105, 1095);
    place(state, 18, 1995, 890, "shamble");
  }

  if (scene === "4-finale") {
    state.cycle.day = 5; state.cycle.t = 0.78;
    for (let d = 2; d <= 5; d++) spreadFog(state.fog, d, rng);
    p.x = 3106; p.y = 398; p.facing = -1.4;
    inv.gear.mask = true; inv.gear.respirator = true; inv.gear.spear = true;
    inv.counts.leaf = 1;
    inv.bandages = 1;
    state.beaconLit = true;
    vitals(state, { infection: 82, hunger: 48, thirst: 40 });
    const horde = [
      [2965, 560], [3060, 610], [3165, 585], [3265, 545], [3015, 655], [3225, 660],
    ];
    horde.forEach(([x, y], i) => place(state, 20 + i, x, y, "hunt", p.x, p.y));
  }
}
