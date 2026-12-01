// hud.js — the field-notebook HUD: vitals as hand-ticked bars, the
// research journal as an objectives checklist, the pack along the
// bottom, and the fog map under the M key. All state read live.

import { VIEW_W, VIEW_H, PALETTE, FOG_COLS, FOG_ROWS, FOG_CELL, WORLD_W, WORLD_H } from "./config.js";
import { RESOURCES, RESOURCE_NAMES } from "./inventory.js";
import { RECIPES, canCraft } from "./crafting.js";
import { clockText, phaseAt } from "./daynight.js";
import { densityAt } from "./fog.js";
import { ZONES } from "./world.js";

export const JOURNAL = [
  { text: "Kumpulkan rotan dan daun obat", done: (s) => s.inv.gear.mask || (s.inv.counts.rattan >= 2 && s.inv.counts.leaf >= 2) },
  { text: "Rajut Masker Kain", done: (s) => s.inv.gear.mask },
  { text: "Buat senjata: Parang atau Tombak", done: (s) => s.inv.gear.machete || s.inv.gear.spear },
  { text: "Ambil Lumut Saring di bibir kawah", done: (s) => s.inv.gear.respirator || s.inv.counts.moss >= 1 },
  { text: "Rakit Respirator di meja desa", done: (s) => s.inv.gear.respirator },
  { text: "Kumpulkan Minyak Tanah x3", done: (s) => s.beaconLit || s.inv.beaconFuel > 0 || s.inv.counts.kerosene >= 3 },
  { text: "Rakit Bahan Bakar Suar", done: (s) => s.beaconLit || s.inv.beaconFuel > 0 },
  { text: "Nyalakan suar, tunggu fajar", done: (s) => s.screen === "won" },
];

function bar(ctx, x, y, w, label, value, color) {
  ctx.fillStyle = "rgba(20,16,10,0.72)";
  ctx.fillRect(x, y, w, 15);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * (value / 100)), 13);
  ctx.strokeStyle = "rgba(245,230,200,0.5)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) ctx.strokeRect(x + (w / 10) * i, y + 1, 0.5, 13);
  ctx.fillStyle = PALETTE.bone;
  ctx.font = "11px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText(`${label} ${Math.ceil(value)}`, x + 5, y + 12);
}

export function drawHUD(ctx, state) {
  const P = PALETTE;
  const p = state.player;
  // Vitals panel.
  ctx.fillStyle = "rgba(24,20,14,0.78)";
  ctx.fillRect(14, 14, 238, 104);
  ctx.strokeStyle = "rgba(245,230,200,0.35)"; ctx.strokeRect(14, 14, 238, 104);
  bar(ctx, 22, 22, 222, "NYAWA", p.health, "#c94f4f");
  bar(ctx, 22, 42, 222, "LAPAR", p.hunger, "#d9a441");
  bar(ctx, 22, 62, 222, "HAUS", p.thirst, "#4f9fd9");
  const infColor = p.infection < 40 ? "#7dc95e" : p.infection < 75 ? "#ffb347" : "#ff3b3b";
  bar(ctx, 22, 82, 222, "INFEKSI KABUT", p.infection, infColor);
  ctx.fillStyle = "rgba(245,230,200,0.25)";
  ctx.fillRect(22, 102, 222, 5);
  ctx.fillStyle = "#e8e2d2";
  ctx.fillRect(22, 102, 222 * (p.stamina / 100), 5);

  drawJournal(ctx, state);

  // Clock, day, wind, zone — top right.
  ctx.fillStyle = "rgba(24,20,14,0.78)";
  ctx.fillRect(VIEW_W - 236, 14, 222, 76);
  ctx.strokeStyle = "rgba(245,230,200,0.35)"; ctx.strokeRect(VIEW_W - 236, 14, 222, 76);
  ctx.fillStyle = P.bone;
  ctx.font = "bold 15px 'Courier New', monospace"; ctx.textAlign = "right";
  ctx.fillText(`HARI ${state.cycle.day} · ${clockText(state.cycle.t)}`, VIEW_W - 26, 38);
  ctx.font = "12px 'Courier New', monospace";
  const phaseNames = { day: "Siang", dusk: "Senja", night: "MALAM", dawn: "Fajar" };
  ctx.fillText(`${phaseNames[phaseAt(state.cycle.t)]} · Angin ${state.fog.wind.name}`, VIEW_W - 26, 58);
  ctx.fillStyle = P.amber;
  ctx.fillText(state.zoneName, VIEW_W - 26, 78);

  // Pack strip — bottom left.
  ctx.fillStyle = "rgba(24,20,14,0.78)";
  ctx.fillRect(14, VIEW_H - 64, 470, 50);
  ctx.strokeStyle = "rgba(245,230,200,0.35)"; ctx.strokeRect(14, VIEW_H - 64, 470, 50);
  ctx.font = "11px 'Courier New', monospace"; ctx.textAlign = "left";
  RESOURCES.forEach((r, i) => {
    const x = 24 + (i % 4) * 116, y = VIEW_H - 44 + Math.floor(i / 4) * 20;
    ctx.fillStyle = state.inv.counts[r] > 0 ? P.bone : "rgba(245,230,200,0.4)";
    ctx.fillText(`${RESOURCE_NAMES[r]}: ${state.inv.counts[r]}`, x, y);
  });

  // Gear and consumables — bottom right.
  ctx.fillStyle = "rgba(24,20,14,0.78)";
  ctx.fillRect(VIEW_W - 394, VIEW_H - 64, 380, 50);
  ctx.strokeStyle = "rgba(245,230,200,0.35)"; ctx.strokeRect(VIEW_W - 394, VIEW_H - 64, 380, 50);
  ctx.fillStyle = P.bone; ctx.font = "11px 'Courier New', monospace";
  const gear = [];
  if (state.inv.gear.respirator) gear.push("Respirator");
  else if (state.inv.gear.mask) gear.push("Masker Kain");
  if (state.inv.gear.spear) gear.push("Tombak");
  if (state.inv.gear.machete) gear.push("Parang");
  ctx.fillText(gear.length ? gear.join(" · ") : "Tanpa perlengkapan", VIEW_W - 384, VIEW_H - 44);
  ctx.fillText(`Perban ${state.inv.bandages} [R] · Tonik ${state.inv.tonics} [T] · Jebakan ${state.inv.traps} [X] · Suar ${state.inv.beaconFuel}`, VIEW_W - 384, VIEW_H - 24);

  // Noise state — bottom centre.
  ctx.font = "bold 12px 'Courier New', monospace"; ctx.textAlign = "center";
  const noiseLabel = { still: "SENYAP", crouch: "MERUNDUK — nyaris senyap", walk: "Langkah terdengar", run: "LARI — sangat berisik", work: "Suara kerja terdengar" };
  ctx.fillStyle = p.noise === "run" || p.noise === "work" ? "#ff8a5e" : "rgba(245,230,200,0.75)";
  ctx.fillText(noiseLabel[p.noise] || "", VIEW_W / 2, VIEW_H - 18);

  // Context hint.
  if (state.hint) {
    ctx.font = "12px 'Courier New', monospace";
    ctx.fillStyle = P.amber;
    ctx.fillText(state.hint, VIEW_W / 2, VIEW_H - 40);
  }

  // Messages.
  ctx.font = "13px 'Courier New', monospace";
  state.messages.forEach((m, i) => {
    ctx.fillStyle = `rgba(245,230,200,${Math.max(0, 1 - i * 0.25)})`;
    ctx.fillText(m.text, VIEW_W / 2, 34 + i * 18);
  });

  if (state.showMap) drawFogMap(ctx, state);
  if (state.craftOpen) drawCraftPanel(ctx, state);
}

function drawJournal(ctx, state) {
  const x = 14, y = 128, w = 252, rowH = 21, h = 30 + JOURNAL.length * rowH;
  ctx.fillStyle = "rgba(24,20,14,0.78)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(245,230,200,0.35)"; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "bold 12px 'Courier New', monospace"; ctx.textAlign = "left";
  ctx.fillText("JURNAL LAPANGAN", x + 10, y + 19);
  ctx.font = "11px 'Courier New', monospace";
  let activeMarked = false;
  JOURNAL.forEach((step, i) => {
    const yy = y + 32 + i * rowH;
    const done = step.done(state);
    ctx.strokeStyle = "rgba(245,230,200,0.6)";
    ctx.strokeRect(x + 10, yy - 9, 10, 10);
    if (done) {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.fillText("✓", x + 11, yy + 1);
      ctx.font = "11px 'Courier New', monospace";
    }
    const active = !done && !activeMarked;
    if (active) activeMarked = true;
    ctx.fillStyle = done ? "rgba(245,230,200,0.45)" : active ? PALETTE.bone : "rgba(245,230,200,0.75)";
    if (active) { ctx.fillStyle = PALETTE.amber; ctx.fillText("▸", x + 228, yy + 1); ctx.fillStyle = PALETTE.bone; }
    ctx.fillText(step.text, x + 27, yy + 1);
  });
}

function drawFogMap(ctx, state) {
  ctx.fillStyle = "rgba(10,8,6,0.82)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const mw = 1020, mh = 660, ox = (VIEW_W - mw) / 2, oy = 30;
  const sx = mw / WORLD_W, sy = mh / WORLD_H;
  ctx.fillStyle = "#146b6e";
  ctx.beginPath(); ctx.ellipse(ox + mw / 2, oy + mh / 2, mw / 2, mh / 2, 0, 0, Math.PI * 2); ctx.fill();
  for (let gy = 0; gy < FOG_ROWS; gy++) {
    for (let gx = 0; gx < FOG_COLS; gx++) {
      const d = densityAt(state.fog, gx * FOG_CELL + 20, gy * FOG_CELL + 20);
      if (d === 0) continue;
      ctx.fillStyle = `rgba(255,59,59,${[0, 0.25, 0.5, 0.8][d]})`;
      ctx.fillRect(ox + gx * FOG_CELL * sx, oy + gy * FOG_CELL * sy, FOG_CELL * sx + 1, FOG_CELL * sy + 1);
    }
  }
  ctx.fillStyle = PALETTE.bone;
  ctx.font = "12px 'Courier New', monospace"; ctx.textAlign = "left";
  for (const z of Object.values(ZONES)) ctx.fillText(z.name, ox + z.x * sx - 30, oy + z.y * sy - 8);
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(ox + state.player.x * sx, oy + state.player.y * sy, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = "bold 15px 'Courier New', monospace"; ctx.textAlign = "center";
  ctx.fillText("PETA KABUT — [M] tutup", VIEW_W / 2, oy + mh + 24);
}

export function drawCraftPanel(ctx, state) {
  const P = PALETTE;
  const w = 620, h = 64 + RECIPES.length * 44, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  ctx.fillStyle = "rgba(20,16,10,0.94)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = P.amber; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = P.amber;
  ctx.font = "bold 16px 'Courier New', monospace"; ctx.textAlign = "left";
  ctx.fillText("PERAJIN — [W/S] pilih · [Enter] buat · [Q] tutup", x + 18, y + 30);
  ctx.font = "12px 'Courier New', monospace";
  RECIPES.forEach((r, i) => {
    const yy = y + 58 + i * 44;
    const ok = canCraft(r, state.inv, state.world, state.player);
    if (i === state.craftSel) { ctx.fillStyle = "rgba(255,179,71,0.16)"; ctx.fillRect(x + 8, yy - 16, w - 16, 40); }
    ctx.fillStyle = ok ? P.bone : "rgba(245,230,200,0.5)";
    const cost = Object.entries(r.cost).map(([k, n]) => `${k} ${state.inv.counts[k] || 0}/${n}`).join(" · ");
    ctx.fillText(`${r.name} — ${cost}`, x + 18, yy);
    ctx.fillStyle = ok ? "#9fd98a" : "rgba(245,230,200,0.4)";
    ctx.fillText(r.answers, x + 18, yy + 16);
  });
}

export function drawTitle(ctx, state) {
  const P = PALETTE;
  ctx.fillStyle = "rgba(40,6,6,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff5a4a";
  ctx.font = "bold 64px 'Courier New', monospace";
  ctx.fillText("KABUT MERAH", VIEW_W / 2, 240);
  ctx.fillStyle = P.bone;
  ctx.font = "22px 'Courier New', monospace";
  ctx.fillText("Pulau Terakhir", VIEW_W / 2, 278);
  ctx.font = "14px 'Courier New', monospace";
  ctx.fillText("Tahun 2041. Kapal riset Arunika karam di Kepulauan Saka.", VIEW_W / 2, 330);
  ctx.fillText("Kabut merah dari kawah mengubah siapa pun yang menghirupnya menjadi Sirna.", VIEW_W / 2, 352);
  ctx.fillText("Bertahanlah. Rajut masker. Nyalakan suar mercusuar sebelum pulau ini hilang.", VIEW_W / 2, 374);
  ctx.fillStyle = P.amber;
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText("Tekan ENTER untuk terdampar", VIEW_W / 2, 430);
  ctx.fillStyle = "rgba(245,230,200,0.75)";
  ctx.font = "12px 'Courier New', monospace";
  ctx.fillText("WASD gerak · Shift lari · C merunduk · E ambil/minum · Klik serangan · Q perajin · R perban · T tonik · X perangkap · F makan · M peta kabut", VIEW_W / 2, 470);
}

export function drawEnd(ctx, state) {
  const P = PALETTE;
  ctx.fillStyle = "rgba(8,4,4,0.72)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  if (state.screen === "won") {
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 44px 'Courier New', monospace";
    ctx.fillText("KAPAL PENYELAMAT DI UFUK", VIEW_W / 2, 280);
    ctx.fillStyle = P.bone;
    ctx.font = "16px 'Courier New', monospace";
    ctx.fillText(`Suar menyala dan kau bertahan sampai fajar hari ke-${state.cycle.day}.`, VIEW_W / 2, 326);
    ctx.fillText(`Sirna ditumbangkan: ${state.sirnaKills}. Pulau Saka masih merah — tapi kau pulang.`, VIEW_W / 2, 352);
  } else {
    ctx.fillStyle = "#ff5a4a";
    ctx.font = "bold 44px 'Courier New', monospace";
    ctx.fillText(state.endReason === "turned" ? "KAU MENJADI SIRNA" : state.endReason === "fog" ? "PULAU HILANG DALAM KABUT" : "RAKA GUGUR", VIEW_W / 2, 280);
    ctx.fillStyle = P.bone;
    ctx.font = "16px 'Courier New', monospace";
    const line = state.endReason === "turned"
      ? "Infeksi mencapai seratus. Napas terakhir kau hirup sebagai manusia."
      : state.endReason === "fog"
        ? "Hari kedelapan tiba dan suar tak pernah menyala. Kabut menelan semuanya."
        : `Hari ke-${state.cycle.day}. Jurnal lapangan ini ditemukan di tepi pantai.`;
    ctx.fillText(line, VIEW_W / 2, 326);
    ctx.fillText(`Sirna ditumbangkan: ${state.sirnaKills}.`, VIEW_W / 2, 352);
  }
  ctx.fillStyle = P.amber;
  ctx.font = "bold 15px 'Courier New', monospace";
  ctx.fillText("Tekan ENTER untuk mencoba lagi", VIEW_W / 2, 420);
}
