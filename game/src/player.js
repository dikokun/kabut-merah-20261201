// player.js — Raka, the ship's biologist: movement, the five vitals,
// and the body the player sees. Infection is fed by the fog grid in the
// loop and applied here with whatever the lungs are wearing.

import {
  PLAYER_SPEED, RUN_MULT, CROUCH_MULT, HUNGER_DRAIN, THIRST_DRAIN,
  SPRINT_MULT, STARVE_DRAIN, INFECTION_RATE, MASK_FACTOR, RESPIRATOR_FACTOR,
  PALETTE,
} from "./config.js";
import { moveVector, isDown, wasPressed } from "./input.js";
import { collide, isWater } from "./world.js";

export function createPlayer(x, y) {
  return {
    x, y, r: 13, facing: 0,
    health: 100, hunger: 100, thirst: 100, stamina: 100, infection: 0,
    crouch: false, moving: false, running: false, noise: "still",
    tonicT: 0, healT: 0, swingT: 0, hurtT: 0, dead: false,
  };
}

export function protectionFactor(inv) {
  if (inv.gear.respirator) return RESPIRATOR_FACTOR;
  if (inv.gear.mask) return MASK_FACTOR;
  return 1;
}

export function updatePlayer(state, dt) {
  const p = state.player;
  const world = state.world;
  // With the craft panel open the hands are on the work, not the feet:
  // navigation keys must not walk the survivor away from the bench.
  const handsBusy = state.craftOpen === true;
  if (wasPressed("KeyC") && !handsBusy) p.crouch = !p.crouch;

  const mv = handsBusy ? { x: 0, y: 0 } : moveVector();
  p.moving = mv.x !== 0 || mv.y !== 0;
  const wantRun = isDown("ShiftLeft") || isDown("ShiftRight");
  p.running = wantRun && p.moving && !p.crouch && p.stamina > 2;
  // Movement steers the body — except mid-swing: a strike keeps the
  // facing the mouse gave it until the swing ends, so a survivor who
  // kites one way and clicks the other is seen to hit where he aimed.
  if (p.moving && p.swingT <= 0) p.facing = Math.atan2(mv.y, mv.x);

  let speed = PLAYER_SPEED * (p.crouch ? CROUCH_MULT : p.running ? RUN_MULT : 1);
  if (isWater(world, p.x, p.y)) speed *= 0.55;
  if (p.moving) {
    const nx = p.x + mv.x * speed * dt;
    if (!collide(world, nx, p.y, p.r)) p.x = nx;
    const ny = p.y + mv.y * speed * dt;
    if (!collide(world, p.x, ny, p.r)) p.y = ny;
  }
  p.noise = !p.moving ? "still" : p.crouch ? "crouch" : p.running ? "run" : "walk";

  // Stamina.
  if (p.running) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 15 * dt);

  // Hunger and thirst; the tonic halves both drains.
  const tonic = p.tonicT > 0 ? 0.5 : 1;
  const drainMult = tonic * (p.running ? SPRINT_MULT : 1);
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * drainMult * dt * 3.2);
  p.thirst = Math.max(0, p.thirst - THIRST_DRAIN * drainMult * dt * 3.2);
  if (p.tonicT > 0) p.tonicT -= dt;

  // Infection from the fog the loop measured at this spot.
  const rate = INFECTION_RATE[state.localFogEff] ?? -0.5;
  if (rate > 0) p.infection += rate * protectionFactor(state.inv) * dt;
  else p.infection += rate * dt; // clean air clears the lungs
  p.infection = Math.max(0, Math.min(100, p.infection));
  if (p.infection >= 80) p.health -= 0.5 * dt;

  // Empty belly or dry throat bleeds health.
  if (p.hunger <= 0) p.health -= STARVE_DRAIN * dt;
  if (p.thirst <= 0) p.health -= STARVE_DRAIN * dt;

  // Bandages work over time.
  if (p.healT > 0) {
    const step = Math.min(dt, p.healT);
    p.health = Math.min(100, p.health + (20 / 5) * step);
    p.healT -= step;
  }

  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.health <= 0) { p.health = 0; p.dead = true; }
  if (p.infection >= 100) { p.infection = 100; p.dead = true; p.turned = true; }
}

export function useBandage(state) {
  const p = state.player;
  if (state.inv.bandages > 0 && p.healT <= 0 && p.health < 100) {
    state.inv.bandages -= 1;
    p.healT = 5;
    return true;
  }
  return false;
}

export function useTonic(state) {
  const p = state.player;
  if (state.inv.tonics > 0 && p.tonicT <= 0) {
    state.inv.tonics -= 1;
    p.tonicT = 60;
    p.stamina = 100;
    return true;
  }
  return false;
}

export function drawPlayer(ctx, p, inv) {
  const P = PALETTE;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.crouch) ctx.scale(1, 0.82);
  // Satchel and body: the teal-shirted biologist.
  ctx.fillStyle = "#3d2b1f";
  ctx.beginPath(); ctx.arc(-7, 5, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.teal;
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#b8a47a";
  ctx.beginPath(); ctx.arc(0, 9, 8, 0, Math.PI); ctx.fill();
  // Head.
  ctx.fillStyle = "#d9a066";
  ctx.beginPath(); ctx.arc(0, -3, 6.5, 0, Math.PI * 2); ctx.fill();
  // Breathing gear over the mouth.
  if (inv.gear.respirator) {
    ctx.fillStyle = "#5a6068";
    ctx.fillRect(-5, -1, 10, 6);
    ctx.fillStyle = "#2e3236";
    ctx.beginPath(); ctx.arc(0, 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (inv.gear.mask) {
    ctx.fillStyle = "#e8e2d2";
    ctx.fillRect(-5.5, -1, 11, 5);
  }
  // Weapon toward the facing.
  const fx = Math.cos(p.facing), fy = Math.sin(p.facing);
  if (inv.gear.spear || inv.gear.machete) {
    ctx.strokeStyle = inv.gear.spear ? "#a8843c" : "#c8ced2";
    ctx.lineWidth = inv.gear.spear ? 3 : 4;
    const reach = inv.gear.spear ? 30 : 20;
    const swing = p.swingT > 0 ? Math.sin((p.swingT / 0.22) * Math.PI) * 0.7 : 0;
    const ang = p.facing + swing;
    ctx.beginPath();
    ctx.moveTo(fx * 8, fy * 8);
    ctx.lineTo(Math.cos(ang) * reach, Math.sin(ang) * reach);
    ctx.stroke();
  }
  if (p.hurtT > 0) {
    ctx.strokeStyle = "rgba(255,59,59,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
