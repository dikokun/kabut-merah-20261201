// loop.js — owns the game state and one simulation step: the clock and
// the fog's dawn spread, gathering, eating, fighting, traps, crafting,
// the beacon finale, and the camera that keeps the fog in view.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LIMIT, NOISE_RADIUS, GATHER_TIME,
} from "./config.js";
import { makeRng } from "./random.js";
import { createWorld, updateWorld, nearestNode, isWater, ZONES } from "./world.js";
import { createFog, spreadFog, effectiveDensity, drawFog } from "./fog.js";
import { createCycle, advanceCycle, isNight, drawLighting } from "./daynight.js";
import { createPlayer, updatePlayer, useBandage, useTonic, drawPlayer } from "./player.js";
import { createInventory, addItem } from "./inventory.js";
import { RECIPES, canCraft, applyCraft } from "./crafting.js";
import { spawnSirna, updateSirna, hitSirna, drawSirna } from "./entities/sirna.js";
import { isDown, wasPressed, mouse } from "./input.js";
import { initAudio, toggleMute, sfx } from "./audio.js";
import { drawHUD, drawTitle, drawEnd } from "./hud.js";
import { drawWorld } from "./world.js";

const YIELDS = { driftwood: 2, coconut: 1, leaf: 2, rattan: 2, scrap: 2, moss: 1, kerosene: 1, fish: 1 };
const NODE_NAMES = {
  driftwood: "Kayu Apung", coconut: "Kelapa", leaf: "Daun Obat", rattan: "Rotan",
  scrap: "Besi Bekas", moss: "Lumut Saring", kerosene: "Minyak Tanah", fish: "Ikan",
};

export function createGame(seed) {
  const worldRng = makeRng(seed);
  const world = createWorld(worldRng);
  const state = {
    seed,
    world,
    fog: createFog(makeRng(seed + 3)),
    cycle: createCycle(),
    player: createPlayer(300, 1960),
    inv: createInventory(),
    sirna: spawnSirna(world, makeRng(seed + 5)),
    rng: makeRng(seed + 7),
    screen: "title",
    endReason: null,
    craftOpen: false, craftSel: 0, showMap: false,
    messages: [], hint: "",
    gatherNode: null, gatherT: 0,
    noiseEvents: [], traps: [],
    sirnaKills: 0,
    beaconLit: false,
    night: false, localFogEff: 0,
    zoneName: "Pantai Bangkai Kapal",
    time: 0,
  };
  return state;
}

function say(state, text) {
  state.messages.unshift({ text, t: 5 });
  if (state.messages.length > 3) state.messages.pop();
}

export function stepGame(state, dt) {
  state.time += dt;
  for (const m of state.messages) m.t -= dt;
  state.messages = state.messages.filter((m) => m.t > 0);

  if (state.screen === "title") {
    if (wasPressed("Enter") || wasPressed("Space")) { state.screen = "play"; initAudio(); }
    return null;
  }
  if (state.screen === "over" || state.screen === "won") {
    if (wasPressed("Enter")) return "reset";
    return null;
  }

  const p = state.player;
  const world = state.world;

  // Clock and the fog's dawn advance.
  const event = advanceCycle(state.cycle, dt);
  if (event === "dawn") {
    if (state.beaconLit) { state.screen = "won"; sfx.won(); return null; }
    if (state.cycle.day > DAY_LIMIT) { state.screen = "over"; state.endReason = "fog"; sfx.over(); return null; }
    sfx.dawn();
    spreadFog(state.fog, state.cycle.day, state.rng);
    say(state, `Fajar hari ke-${state.cycle.day}: kabut menyebar dari kawah. Angin ke ${state.fog.wind.name}.`);
  }
  state.night = isNight(state.cycle.t);
  state.localFogEff = effectiveDensity(state.fog, p.x, p.y, state.night);

  // Zone label from the nearest named place.
  let bd = 1e9;
  for (const z of Object.values(ZONES)) {
    const d = Math.hypot(z.x - p.x, z.y - p.y);
    if (d < bd) { bd = d; state.zoneName = z.name; }
  }

  updatePlayer(state, dt);
  updateWorld(world, dt);

  // Gathering and drinking: hold E.
  state.hint = "";
  state.gatherNode = null;
  const inPond = world.ponds.some((pd) => Math.hypot(pd.x - p.x, pd.y - p.y) < pd.r + 6);
  if (isDown("KeyE")) {
    if (inPond) {
      p.thirst = Math.min(100, p.thirst + 26 * dt);
      state.hint = "Minum air rawa — mendidihkannya akan lebih aman, tapi ini cukup.";
      p.noise = "work";
    } else {
      const node = nearestNode(world, p.x, p.y, 50);
      if (node) {
        if (node.kind === "fish" && !state.inv.gear.spear) {
          state.hint = "Ikan terlalu licin ditangkap tangan. Buat Tombak dulu.";
        } else {
          state.gatherNode = node;
          p.noise = "work";
          state.gatherT += dt;
          state.hint = `Mengambil ${NODE_NAMES[node.kind]}…`;
          if (state.gatherT >= GATHER_TIME) {
            const y = Math.min(node.amount, YIELDS[node.kind]);
            node.amount -= y;
            if (node.amount <= 0) node.respawnT = 45;
            addItem(state.inv, node.kind, y);
            sfx.gather();
            say(state, `+${y} ${NODE_NAMES[node.kind]}`);
            state.gatherT = 0;
          }
        }
      }
    }
  } else {
    state.gatherT = 0;
    const node = nearestNode(world, p.x, p.y, 50);
    if (node) state.hint = `Tahan [E] — ambil ${NODE_NAMES[node.kind]}`;
    else if (inPond) state.hint = "Tahan [E] — minum";
  }

  // Lighting the beacon: tap E at the console with fuel in hand.
  const console_ = world.stations.console;
  if (wasPressed("KeyE") && !state.beaconLit && state.inv.beaconFuel > 0 &&
      Math.hypot(console_.x - p.x, console_.y - p.y) < 90) {
    state.inv.beaconFuel -= 1;
    state.beaconLit = true;
    sfx.beacon();
    say(state, "SUAR MENYALA! Bertahanlah sampai fajar — mereka datang.");
    for (let i = 0; i < 6; i++) {
      const s = state.sirna[(i * 3) % state.sirna.length];
      if (s && !s.dead) {
        s.x = 2980 + i * 60; s.y = 560 + (i % 3) * 40;
        s.mode = "hunt"; s.tx = p.x; s.ty = p.y;
      }
    }
  }
  if (!state.beaconLit && state.inv.beaconFuel > 0 && Math.hypot(console_.x - p.x, console_.y - p.y) < 90) {
    state.hint = "Tekan [E] — NYALAKAN SUAR";
  }

  // Eating and field medicine.
  if (wasPressed("KeyF")) {
    if (state.inv.counts.coconut > 0) {
      state.inv.counts.coconut -= 1;
      p.hunger = Math.min(100, p.hunger + 16);
      p.thirst = Math.min(100, p.thirst + 18);
      sfx.eat();
      say(state, "Kelapa: lapar dan haus mereda.");
    } else if (state.inv.counts.fish > 0) {
      state.inv.counts.fish -= 1;
      p.hunger = Math.min(100, p.hunger + 28);
      sfx.eat();
      say(state, "Ikan bakar seadanya: lapar mereda.");
    }
  }
  if (wasPressed("KeyR") && useBandage(state)) { sfx.eat(); say(state, "Perban dipasang. Luka menutup perlahan."); }
  if (wasPressed("KeyT") && useTonic(state)) { sfx.eat(); say(state, "Tonik diminum. Napas panjang, langkah ringan."); }

  // Noise traps.
  if (wasPressed("KeyX") && state.inv.traps > 0) {
    state.inv.traps -= 1;
    state.traps.push({ x: p.x, y: p.y, active: 0 });
    sfx.place();
    say(state, "Perangkap bunyi dipasang.");
  }
  state.noiseEvents = [];
  for (const tr of state.traps) {
    if (tr.active > 0) {
      tr.active -= dt;
      state.noiseEvents.push({ x: tr.x, y: tr.y, r: 330 });
    } else if (state.sirna.some((s) => !s.dead && Math.hypot(s.x - tr.x, s.y - tr.y) < 95)) {
      tr.active = 6;
      sfx.trap();
      say(state, "Perangkap bunyi MELEDAK — para Sirna berbalik ke sana!");
    }
  }
  state.traps = state.traps.filter((tr) => tr.active > -8);

  // Melee: click toward the threat.
  if (mouse.clicked && !state.craftOpen) {
    const cam = cameraFor(state);
    const wx = cam.x + mouse.x, wy = cam.y + mouse.y;
    p.facing = Math.atan2(wy - p.y, wx - p.x);
    p.swingT = 0.22;
    sfx.swing();
    const spear = state.inv.gear.spear, machete = state.inv.gear.machete;
    const reach = spear ? 62 : machete ? 48 : 32;
    const dmg = spear ? 25 : machete ? 18 : 6;
    state.noiseEvents.push({ x: p.x, y: p.y, r: 110 });
    for (const s of state.sirna) {
      if (s.dead) continue;
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d > reach + s.r) continue;
      let diff = Math.abs(Math.atan2(s.y - p.y, s.x - p.x) - p.facing) % (Math.PI * 2);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.15) { hitSirna(state, s, dmg); sfx.hit(); }
    }
  }

  // Crafting panel.
  if (wasPressed("KeyQ")) state.craftOpen = !state.craftOpen;
  if (state.craftOpen) {
    if (wasPressed("KeyW") || wasPressed("ArrowUp")) state.craftSel = (state.craftSel + RECIPES.length - 1) % RECIPES.length;
    if (wasPressed("KeyS") || wasPressed("ArrowDown")) state.craftSel = (state.craftSel + 1) % RECIPES.length;
    if (wasPressed("Enter")) {
      const recipe = RECIPES[state.craftSel];
      if (canCraft(recipe, state.inv, world, p)) {
        applyCraft(recipe, state.inv);
        sfx.craft();
        say(state, `Dibuat: ${recipe.name}. ${recipe.answers}.`);
      } else {
        sfx.fail();
        say(state, "Belum bisa dibuat — cek bahan dan tempat perajinnya.");
      }
    }
  }
  if (wasPressed("KeyM")) state.showMap = !state.showMap;
  if (wasPressed("KeyN")) {
    const nowMuted = toggleMute();
    say(state, nowMuted ? "Suara dimatikan." : "Suara dinyalakan.");
  }

  updateSirna(state, dt, state.rng);

  if (state._prevHealth !== undefined && p.health < state._prevHealth
    && state.time - (state._lastHurtSfx || -9) > 0.3) {
    sfx.hurt();
    state._lastHurtSfx = state.time;
  }
  state._prevHealth = p.health;

  if (p.dead) {
    state.screen = "over";
    state.endReason = p.turned ? "turned" : "dead";
    sfx.over();
  }
  return null;
}

export function cameraFor(state) {
  const p = state.player;
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2)),
  };
}

export function drawGame(ctx, state) {
  const cam = cameraFor(state);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, state.world, cam.x, cam.y);

  // Placed noise traps.
  for (const tr of state.traps) {
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(tr.x - 6, tr.y - 8, 12, 16);
    if (tr.active > 0) {
      const rr = 40 + ((state.time * 90) % 120);
      ctx.strokeStyle = "rgba(255,179,71,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tr.x, tr.y, rr, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // The hearing ring: how far the player's noise carries right now.
  const p = state.player;
  const noiseR = (NOISE_RADIUS[p.noise] || 0) * (state.night ? 1.5 : 1);
  if (noiseR > 0 && state.screen === "play") {
    ctx.strokeStyle = "rgba(245,230,200,0.13)";
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(p.x, p.y, noiseR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const s of state.sirna) drawSirna(ctx, s, state.time, state.night);
  drawPlayer(ctx, p, state.inv);

  // Gather progress arc.
  if (state.gatherNode && state.gatherT > 0) {
    ctx.strokeStyle = "#ffb347";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 24, 9, -Math.PI / 2, -Math.PI / 2 + (state.gatherT / GATHER_TIME) * Math.PI * 2);
    ctx.stroke();
  }

  drawFog(ctx, state.fog, cam.x, cam.y, VIEW_W, VIEW_H, state.time);

  // The lit beacon: a column of light the whole island can see.
  if (state.beaconLit) {
    const lx = state.world.lighthouse.x, ly = state.world.lighthouse.y - 30;
    const grad = ctx.createLinearGradient(lx, ly, lx, ly - 620);
    grad.addColorStop(0, "rgba(255,240,190,0.85)");
    grad.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lx - 13, ly); ctx.lineTo(lx + 13, ly); ctx.lineTo(lx + 44, ly - 620); ctx.lineTo(lx - 44, ly - 620);
    ctx.closePath(); ctx.fill();
    const sweep = Math.sin(state.time * 0.9) * 190;
    ctx.fillStyle = "rgba(255,240,190,0.20)";
    ctx.beginPath();
    ctx.moveTo(lx, ly); ctx.lineTo(lx + sweep - 60, ly - 300); ctx.lineTo(lx + sweep + 60, ly - 300);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  drawLighting(ctx, state.cycle, VIEW_W, VIEW_H, state.localFogEff, p.x - cam.x, p.y - cam.y);
  if (state.screen === "play") drawHUD(ctx, state);
  if (state.screen === "title") { drawHUD(ctx, state); drawTitle(ctx, state); }
  if (state.screen === "over" || state.screen === "won") drawEnd(ctx, state);
}
