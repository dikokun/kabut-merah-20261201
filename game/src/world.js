// world.js — Pulau Saka: one island, six zones. The wreck beach in the
// south-west, the village north, jungle centre, mangrove ponds west,
// the crater in the north-east, and the lighthouse point beyond it.

import { WORLD_W, WORLD_H, CRATER, PALETTE } from "./config.js";
import { randRange } from "./random.js";

export const ZONES = {
  beach: { name: "Pantai Bangkai Kapal", x: 300, y: 1800 },
  village: { name: "Desa Watu Lenggang", x: 900, y: 400 },
  jungle: { name: "Hutan Saka", x: 1600, y: 1100 },
  mangrove: { name: "Rawa Bakau", x: 500, y: 1000 },
  crater: { name: "Bibir Kawah", x: CRATER.x, y: CRATER.y },
  lighthouse: { name: "Tanjung Mercusuar", x: 3150, y: 280 },
};

const ISLAND = { cx: 1700, cy: 1100, rx: 1630, ry: 1030 };
// Two lobes reach the corners the main ellipse misses: the wreck beach
// in the south-west and the lighthouse point in the north-east.
const LOBES = [
  { cx: 420, cy: 1830, rx: 430, ry: 330 },
  { cx: 3120, cy: 300, rx: 330, ry: 280 },
];

function inEllipse(x, y, e) {
  const dx = (x - e.cx) / e.rx, dy = (y - e.cy) / e.ry;
  return dx * dx + dy * dy < 1;
}

export function isLand(x, y) {
  if (inEllipse(x, y, ISLAND)) return true;
  return LOBES.some((l) => inEllipse(x, y, l));
}

export function createWorld(rng) {
  const world = {
    trees: [], rocks: [], ponds: [], nodes: [], houses: [],
    vents: [],
    stations: {
      wreck: { x: 372, y: 1852, name: "Meja Kerja Bangkai" },
      village: { x: 905, y: 452, name: "Meja Kerja Desa" },
      console: { x: 3150, y: 322, name: "Konsol Suar" },
    },
    wreck: { x: 300, y: 1900 },
    lighthouse: { x: 3150, y: 260 },
    sirnaSpawns: [],
  };

  world.ponds = [
    { x: 430, y: 1000, r: 74 }, { x: 770, y: 1190, r: 56 }, { x: 290, y: 740, r: 48 },
  ];

  const scatter = (n, x0, x1, y0, y1, clear) => {
    const pts = [];
    let guard = 0;
    while (pts.length < n && guard++ < n * 60) {
      const x = randRange(rng, x0, x1), y = randRange(rng, y0, y1);
      if (!isLand(x, y)) continue;
      if (clear && clear.some((c) => Math.hypot(x - c.x, y - c.y) < c.r)) continue;
      pts.push({ x, y });
    }
    return pts;
  };
  const clearOf = [
    { x: 300, y: 1960, r: 130 },               // start clearing
    { x: 900, y: 420, r: 190 },                // village square
    { x: CRATER.x, y: CRATER.y, r: 120 },      // crater floor
    { x: 3150, y: 280, r: 130 },               // lighthouse point
  ];

  for (const p of scatter(95, 1180, 2050, 620, 1580, clearOf)) world.trees.push({ ...p, r: randRange(rng, 15, 24), kind: "jungle" });
  for (const p of scatter(42, 120, 1020, 620, 1420, clearOf)) world.trees.push({ ...p, r: randRange(rng, 13, 19), kind: "mangrove" });
  for (const p of scatter(30, 100, 1250, 120, 2050, clearOf)) world.trees.push({ ...p, r: randRange(rng, 13, 18), kind: "palm" });
  for (const p of scatter(34, 150, 3250, 150, 2050, clearOf)) world.trees.push({ ...p, r: randRange(rng, 12, 20), kind: "tree" });
  for (const p of scatter(26, 2050, 2850, 620, 1420, clearOf)) world.rocks.push({ ...p, r: randRange(rng, 12, 26) });

  // Village houses around the square.
  world.houses = [
    { x: 700, y: 250, w: 120, h: 84 }, { x: 1010, y: 230, w: 110, h: 80 },
    { x: 660, y: 520, w: 104, h: 76 }, { x: 1060, y: 500, w: 118, h: 82 },
    { x: 850, y: 120, w: 96, h: 70 },
  ];

  // Lava vents cracking the crater floor.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    world.vents.push({ x: CRATER.x + Math.cos(a) * randRange(rng, 90, 210), y: CRATER.y + Math.sin(a) * randRange(rng, 90, 210), r: randRange(rng, 9, 15) });
  }

  let nid = 1;
  const addNodes = (kind, pts, amount) => {
    for (const p of pts) world.nodes.push({ id: nid++, kind, x: p.x, y: p.y, amount, maxAmount: amount, respawnT: 0 });
  };
  addNodes("driftwood", scatter(14, 90, 580, 1450, 2140, null), 3);
  addNodes("coconut", scatter(15, 120, 1200, 200, 2050, null), 2);
  addNodes("leaf", scatter(18, 150, 2000, 620, 1580, null), 2);
  addNodes("rattan", scatter(14, 1200, 2000, 640, 1560, null), 3);
  addNodes("scrap", scatter(8, 180, 480, 1760, 2060, null), 3);
  addNodes("scrap", scatter(8, 640, 1180, 140, 700, null), 3);
  addNodes("moss", (() => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + randRange(rng, -0.2, 0.2);
      const d = randRange(rng, 130, 250);
      pts.push({ x: CRATER.x + Math.cos(a) * d, y: CRATER.y + Math.sin(a) * d });
    }
    return pts;
  })(), 1);
  addNodes("kerosene", scatter(5, 660, 1160, 160, 680, null), 1);
  addNodes("kerosene", scatter(3, 3030, 3280, 330, 520, null), 1);
  addNodes("fish", world.ponds.flatMap((p) => [{ x: p.x - p.r * 0.4, y: p.y }, { x: p.x + p.r * 0.4, y: p.y + 10 }]), 2);

  // Where the Sirna shamble from, zone by zone.
  const spawnPts = [
    ...scatter(2, 150, 600, 1500, 2100, null),
    ...scatter(5, 640, 1180, 140, 720, null),
    ...scatter(6, 1250, 2000, 680, 1520, null),
    ...scatter(4, 150, 1000, 650, 1380, null),
    ...scatter(5, 2100, 2800, 680, 1380, null),
    ...scatter(4, 2900, 3320, 120, 560, null),
  ];
  world.sirnaSpawns = spawnPts;
  return world;
}

export function isWater(world, x, y) {
  if (!isLand(x, y)) return true;
  return world.ponds.some((p) => Math.hypot(x - p.x, y - p.y) < p.r);
}

export function nearestNode(world, x, y, maxDist) {
  let best = null, bd = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

export function updateWorld(world, dt) {
  for (const n of world.nodes) {
    if (n.amount < n.maxAmount) {
      n.respawnT -= dt;
      if (n.respawnT <= 0) { n.amount = n.maxAmount; }
    }
  }
}

export function collide(world, x, y, r) {
  if (!isLand(x, y)) return true;
  for (const t of world.trees) if (Math.hypot(x - t.x, y - t.y) < r + 9) return true;
  for (const rk of world.rocks) if (Math.hypot(x - rk.x, y - rk.y) < r + rk.r * 0.7) return true;
  for (const h of world.houses) {
    if (x > h.x - r && x < h.x + h.w + r && y > h.y - r && y < h.y + h.h + r) return true;
  }
  if (Math.hypot(x - world.lighthouse.x, y - world.lighthouse.y) < r + 24) return true;
  if (Math.hypot(x - CRATER.x, y - CRATER.y) < r + 46) return true; // lava pool
  return false;
}

function ellipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawWorld(ctx, world, camX, camY) {
  const P = PALETTE;
  ctx.fillStyle = P.water;
  ctx.fillRect(camX - 40, camY - 40, 1360, 800);
  // Island: sand rim, then grass — main body and both lobes.
  ctx.fillStyle = P.sand;
  ellipse(ctx, ISLAND.cx, ISLAND.cy, ISLAND.rx, ISLAND.ry);
  for (const l of LOBES) ellipse(ctx, l.cx, l.cy, l.rx, l.ry);
  ctx.fillStyle = P.grass;
  ellipse(ctx, ISLAND.cx, ISLAND.cy, ISLAND.rx - 55, ISLAND.ry - 55);
  for (const l of LOBES) ellipse(ctx, l.cx, l.cy, l.rx - 45, l.ry - 45);
  // Zone tints.
  ctx.fillStyle = P.jungle;
  ellipse(ctx, 1600, 1100, 470, 500);
  ctx.fillStyle = P.mangrove;
  ellipse(ctx, 520, 1010, 520, 420);
  ctx.fillStyle = P.grassDark;
  ellipse(ctx, 900, 420, 430, 330);
  // Crater field.
  ctx.fillStyle = P.craterRock;
  ellipse(ctx, CRATER.x, CRATER.y, 500, 430);
  ctx.fillStyle = P.rock;
  ellipse(ctx, CRATER.x, CRATER.y, 300, 250);
  // Paths.
  ctx.strokeStyle = "rgba(232,213,183,0.5)";
  ctx.lineWidth = 16; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(330, 1900); ctx.quadraticCurveTo(600, 1300, 880, 470);
  ctx.quadraticCurveTo(1200, 700, 1580, 1080);
  ctx.quadraticCurveTo(2000, 1050, 2380, 1010);
  ctx.quadraticCurveTo(2750, 700, 3120, 330);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(1580, 1080); ctx.quadraticCurveTo(1100, 1000, 560, 1010); ctx.stroke();
  // Ponds.
  for (const p of world.ponds) {
    ctx.fillStyle = P.shallows;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.water;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 10, 0, Math.PI * 2); ctx.fill();
  }
  // Lava pool and vents.
  ctx.fillStyle = P.lava;
  ctx.beginPath(); ctx.arc(CRATER.x, CRATER.y, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb347";
  ctx.beginPath(); ctx.arc(CRATER.x, CRATER.y, 30, 0, Math.PI * 2); ctx.fill();
  for (const v of world.vents) {
    ctx.fillStyle = P.lava;
    ctx.beginPath(); ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2); ctx.fill();
  }
  // Houses.
  for (const h of world.houses) {
    ctx.fillStyle = P.woodDark;
    ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.fillStyle = P.roof;
    ctx.fillRect(h.x - 7, h.y - 10, h.w + 14, 20);
    ctx.fillStyle = P.wood;
    ctx.fillRect(h.x + h.w / 2 - 10, h.y + h.h - 26, 20, 26);
  }
  // The wreck: a broken hull on the beach.
  ctx.save();
  ctx.translate(world.wreck.x, world.wreck.y); ctx.rotate(-0.5);
  ctx.fillStyle = "#5d4a33";
  ctx.beginPath(); ctx.moveTo(-120, 26); ctx.lineTo(120, 26); ctx.lineTo(84, -22); ctx.lineTo(-70, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#77603f"; ctx.fillRect(-8, -86, 13, 66);
  ctx.restore();
  // Lighthouse.
  ctx.fillStyle = P.bone;
  ctx.beginPath(); ctx.arc(world.lighthouse.x, world.lighthouse.y, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.danger;
  ctx.beginPath(); ctx.arc(world.lighthouse.x, world.lighthouse.y, 24, -0.4, 1.1); ctx.lineTo(world.lighthouse.x, world.lighthouse.y); ctx.fill();
  ctx.fillStyle = P.ink;
  ctx.beginPath(); ctx.arc(world.lighthouse.x, world.lighthouse.y - 30, 9, 0, Math.PI * 2); ctx.fill();
  // Stations.
  for (const key of ["wreck", "village", "console"]) {
    const s = world.stations[key];
    ctx.fillStyle = P.wood;
    ctx.fillRect(s.x - 22, s.y - 10, 44, 20);
    ctx.fillStyle = P.woodDark;
    ctx.fillRect(s.x - 22, s.y + 6, 44, 5);
  }
  // Rocks.
  for (const rk of world.rocks) {
    ctx.fillStyle = P.rock;
    ctx.beginPath(); ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.arc(rk.x - rk.r * 0.3, rk.y - rk.r * 0.3, rk.r * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  // Resource nodes.
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    drawNode(ctx, n);
  }
  // Trees last among statics, so canopies crown the scene.
  for (const t of world.trees) drawTree(ctx, t);
}

function drawNode(ctx, n) {
  const P = PALETTE;
  ctx.save(); ctx.translate(n.x, n.y);
  switch (n.kind) {
    case "driftwood":
      ctx.strokeStyle = P.wood; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(11, -4); ctx.moveTo(-8, -5); ctx.lineTo(9, 5); ctx.stroke();
      break;
    case "coconut":
      ctx.fillStyle = "#6d4c2f";
      ctx.beginPath(); ctx.arc(-5, 3, 6, 0, Math.PI * 2); ctx.arc(6, 4, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case "leaf":
      ctx.fillStyle = "#3fae6a";
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 6, 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#57c785";
      ctx.beginPath(); ctx.ellipse(-4, -3, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case "rattan":
      ctx.strokeStyle = "#a8c256"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, 10); ctx.quadraticCurveTo(0, -12, 9, 8); ctx.stroke();
      break;
    case "scrap":
      ctx.fillStyle = "#9aa3a8"; ctx.fillRect(-9, -5, 18, 10);
      ctx.fillStyle = "#c8ced2"; ctx.fillRect(-9, -5, 18, 3);
      break;
    case "moss":
      ctx.fillStyle = "#7de08a";
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#b8ffc2";
      ctx.beginPath(); ctx.arc(-3, -3, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case "kerosene":
      ctx.fillStyle = "#c0392b"; ctx.fillRect(-6, -9, 12, 18);
      ctx.fillStyle = P.bone; ctx.fillRect(-6, -3, 12, 5);
      break;
    case "fish":
      ctx.fillStyle = "#bfe8ef";
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(15, -5); ctx.lineTo(15, 5); ctx.closePath(); ctx.fill();
      break;
  }
  ctx.restore();
}

function drawTree(ctx, t) {
  const P = PALETTE;
  ctx.fillStyle = P.woodDark;
  ctx.fillRect(t.x - 3, t.y - 2, 6, 12);
  const c = t.kind === "palm" ? "#3f9e58" : t.kind === "mangrove" ? "#2c6e49" : t.kind === "jungle" ? "#14532d" : "#2e7d46";
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.arc(t.x, t.y - 8, t.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.beginPath(); ctx.arc(t.x - t.r * 0.35, t.y - t.r * 0.45 - 8, t.r * 0.5, 0, Math.PI * 2); ctx.fill();
}
