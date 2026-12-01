// crafting.js — the eight recipes. Each names the danger it answers.
// Stations: "hand" anywhere, "wreck" at the shipwreck bench, "village" at
// the village workbench, "console" at the lighthouse console.

export const RECIPES = [
  {
    id: "mask", name: "Masker Kain", station: "hand",
    cost: { rattan: 2, leaf: 2 },
    answers: "Kabut: infeksi naik setengah kecepatan",
    blurb: "Rotan dan daun obat dirajut rapat. Napas pertama yang aman.",
  },
  {
    id: "machete", name: "Parang", station: "wreck",
    cost: { scrap: 3, driftwood: 2 },
    answers: "Sirna dan semak: tebasan 18, panen lebih cepat",
    blurb: "Bilah dari pelat lambung kapal, diasah di batu pantai.",
  },
  {
    id: "spear", name: "Tombak", station: "wreck",
    cost: { driftwood: 3, scrap: 2, rattan: 2 },
    answers: "Sirna dari jarak aman: tusukan 25, jangkauan panjang",
    blurb: "Galah kayu apung berujung besi. Juga untuk menombak ikan.",
  },
  {
    id: "bandage", name: "Perban Daun", station: "hand",
    cost: { leaf: 3, rattan: 1 },
    answers: "Luka: pulihkan 20 nyawa",
    blurb: "Daun obat ditumbuk, dibalut rotan. Dipakai dengan tombol R.",
  },
  {
    id: "respirator", name: "Respirator", station: "village",
    cost: { scrap: 3, moss: 1 },
    answers: "Kabut pekat: infeksi naik sepersepuluh kecepatan",
    blurb: "Masker kain dilapis lumut saring dari bibir kawah.",
    needsGear: "mask",
  },
  {
    id: "tonic", name: "Tonik Kelapa", station: "village",
    cost: { leaf: 2, coconut: 1 },
    answers: "Lapar dan haus: penguras vital melambat 60 detik",
    blurb: "Air kelapa dan sari daun. Dipakai dengan tombol T.",
  },
  {
    id: "trap", name: "Perangkap Bunyi", station: "village",
    cost: { scrap: 2, kerosene: 1 },
    answers: "Sirna: umpan bunyi keras yang memanggil mereka menjauh",
    blurb: "Kaleng minyak dan pegas besi. Dipasang dengan tombol X.",
  },
  {
    id: "beaconfuel", name: "Bahan Bakar Suar", station: "console",
    cost: { kerosene: 3, moss: 1 },
    answers: "Jalan pulang: bahan bakar untuk menyalakan suar mercusuar",
    blurb: "Minyak tanah dimurnikan lumut saring. Diracik di konsol suar.",
  },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

// Is the player standing at the station a recipe needs?
export function stationHere(recipe, world, player) {
  if (recipe.station === "hand") return true;
  const s = world.stations[recipe.station];
  if (!s) return false;
  const dx = player.x - s.x, dy = player.y - s.y;
  return dx * dx + dy * dy < 110 * 110;
}

export function canCraft(recipe, inv, world, player) {
  if (recipe.needsGear && !inv.gear[recipe.needsGear]) return false;
  if (recipe.id === "mask" && inv.gear.mask) return false;
  if (recipe.id === "respirator" && inv.gear.respirator) return false;
  if (recipe.id === "machete" && inv.gear.machete) return false;
  if (recipe.id === "spear" && inv.gear.spear) return false;
  return stationHere(recipe, world, player) && hasCost(inv, recipe.cost);
}

function hasCost(inv, cost) {
  for (const [id, n] of Object.entries(cost)) {
    if ((inv.counts[id] || 0) < n) return false;
  }
  return true;
}

export function applyCraft(recipe, inv) {
  for (const [id, n] of Object.entries(recipe.cost)) inv.counts[id] -= n;
  switch (recipe.id) {
    case "mask": inv.gear.mask = true; break;
    case "respirator": inv.gear.respirator = true; break;
    case "machete": inv.gear.machete = true; break;
    case "spear": inv.gear.spear = true; break;
    case "bandage": inv.bandages += 1; break;
    case "tonic": inv.tonics += 1; break;
    case "trap": inv.traps += 1; break;
    case "beaconfuel": inv.beaconFuel += 1; break;
  }
}
