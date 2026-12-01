// sirna.js — the Sirna: people the fog took. They hunt by sound first
// and sight second, shamble in jerky steps, and an alert spreads
// through the group like a rumour.

import { NOISE_RADIUS } from "../config.js";
import { sfx } from "../audio.js";

export function createSirna(x, y, rng) {
  return {
    x, y, homeX: x, homeY: y, r: 12, hp: 30,
    mode: "shamble", tx: x, ty: y, moveT: 0, pauseT: Math.random() * 0.5,
    searchT: 0, facing: rng() * Math.PI * 2, dead: false, lungeT: 0,
  };
}

export function spawnSirna(world, rng) {
  return world.sirnaSpawns.map((p) => createSirna(p.x, p.y, rng));
}

function hear(state, s, night) {
  const p = state.player;
  const base = NOISE_RADIUS[p.noise] || 0;
  const radius = base * (night ? 1.5 : 1);
  if (radius > 0 && Math.hypot(p.x - s.x, p.y - s.y) < radius) return true;
  for (const ev of state.noiseEvents) {
    if (Math.hypot(ev.x - s.x, ev.y - s.y) < ev.r) { s.tx = ev.x; s.ty = ev.y; return "event"; }
  }
  return false;
}

function sees(state, s, night) {
  const p = state.player;
  const d = Math.hypot(p.x - s.x, p.y - s.y);
  const range = night ? 220 : 170;
  if (d > range) return false;
  if (d < 46) return true;
  if (p.crouch && d > 90) return false; // low profile breaks the gaze
  const ang = Math.atan2(p.y - s.y, p.x - s.x);
  let diff = Math.abs(ang - s.facing) % (Math.PI * 2);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff < 1.05;
}

export function updateSirna(state, dt, rng) {
  const p = state.player;
  const night = state.night;
  for (const s of state.sirna) {
    if (s.dead) continue;
    const dPlayer = Math.hypot(p.x - s.x, p.y - s.y);

    // Senses.
    const prevMode = s.mode;
    if (sees(state, s, night)) {
      if (s.mode !== "hunt") propagateAlert(state, s);
      s.mode = "hunt"; s.tx = p.x; s.ty = p.y;
    } else {
      const h = hear(state, s, night);
      if (h === true) { s.mode = "alert"; s.tx = p.x; s.ty = p.y; s.searchT = 3; }
      else if (h === "event") { s.mode = "alert"; s.searchT = 3; }
    }
    if (prevMode === "shamble" && s.mode !== "shamble"
      && state.time - (state._lastScreech || -9) > 2.5) {
      sfx.screech();
      state._lastScreech = state.time;
    }

    // Behaviour.
    let speed = 0;
    if (s.mode === "hunt") {
      s.tx = p.x; s.ty = p.y;
      speed = night ? 98 : 78;
      if (dPlayer < 30) {
        p.health -= 12 * dt;
        p.hurtT = 0.2;
        s.lungeT = 0.3;
      }
    } else if (s.mode === "alert") {
      speed = 74;
      if (Math.hypot(s.tx - s.x, s.ty - s.y) < 14) {
        s.searchT -= dt;
        s.facing += dt * 1.4;
        speed = 0;
        if (s.searchT <= 0) s.mode = "shamble";
      }
    } else {
      speed = night ? 34 : 24;
      if (Math.hypot(s.tx - s.x, s.ty - s.y) < 16 || (s.moveT <= 0 && s.pauseT <= 0)) {
        const a = rng() * Math.PI * 2, d = 40 + rng() * 130;
        s.tx = s.homeX + Math.cos(a) * d;
        s.ty = s.homeY + Math.sin(a) * d;
      }
    }

    // Jerky movement: a few steps, then a frozen twitch of stillness.
    if (s.pauseT > 0) { s.pauseT -= dt; speed = 0; }
    else {
      s.moveT -= dt;
      if (s.moveT <= 0) { s.moveT = 0.45 + rng() * 0.4; s.pauseT = s.mode === "hunt" ? 0.06 : 0.28 + rng() * 0.3; }
    }
    if (speed > 0) {
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy) || 1;
      s.x += (dx / d) * speed * dt;
      s.y += (dy / d) * speed * dt;
      s.facing = Math.atan2(dy, dx);
    }
    if (s.lungeT > 0) s.lungeT -= dt;
  }
}

function propagateAlert(state, source) {
  for (const s of state.sirna) {
    if (s === source || s.dead) continue;
    if (Math.hypot(s.x - source.x, s.y - source.y) < 260 && s.mode === "shamble") {
      s.mode = "alert";
      s.tx = state.player.x; s.ty = state.player.y; s.searchT = 3;
    }
  }
}

export function hitSirna(state, s, dmg) {
  s.hp -= dmg;
  s.mode = "hunt";
  s.tx = state.player.x; s.ty = state.player.y;
  propagateAlert(state, s);
  if (s.hp <= 0) { s.dead = true; state.sirnaKills += 1; }
}

export function drawSirna(ctx, s, time, night) {
  if (s.dead) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  const twitch = s.pauseT > 0 ? Math.sin(time * 31 + s.homeX) * 0.06 : 0;
  ctx.rotate(twitch);
  // Hunched grey body, arms dragging.
  ctx.fillStyle = "#5a5a5a";
  ctx.beginPath(); ctx.ellipse(0, 2, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#4a4a4a"; ctx.lineWidth = 4; ctx.lineCap = "round";
  const fx = Math.cos(s.facing), fy = Math.sin(s.facing);
  ctx.beginPath();
  ctx.moveTo(fx * 4 - fy * 7, fy * 4 + fx * 7); ctx.lineTo(fx * 13 - fy * 9, fy * 13 + fx * 9);
  ctx.moveTo(fx * 4 + fy * 7, fy * 4 - fx * 7); ctx.lineTo(fx * 13 + fy * 9, fy * 13 - fx * 9);
  ctx.stroke();
  // Head and the glowing red eyes the fog gave them.
  ctx.fillStyle = "#6e6e6e";
  ctx.beginPath(); ctx.arc(fx * 5, fy * 5 - 2, 6, 0, Math.PI * 2); ctx.fill();
  const pulse = 0.65 + 0.35 * Math.sin(time * 6.3 + s.homeY);
  ctx.fillStyle = `rgba(255,59,59,${pulse.toFixed(2)})`;
  const ex = fx * 8, ey = fy * 8 - 3;
  ctx.beginPath(); ctx.arc(ex - fy * 2.6, ey + fx * 2.6, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ex + fy * 2.6, ey - fx * 2.6, 1.7, 0, Math.PI * 2); ctx.fill();
  if (s.mode !== "shamble") {
    ctx.fillStyle = s.mode === "hunt" ? "#ff3b3b" : "#ffb347";
    ctx.font = "bold 13px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillText(s.mode === "hunt" ? "!" : "?", 0, -20);
  }
  ctx.restore();
}
