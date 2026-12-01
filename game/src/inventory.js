// inventory.js — the survivor's pack: resource counts plus worn gear.

export const RESOURCES = [
  "driftwood", "coconut", "leaf", "rattan", "scrap", "moss", "kerosene", "fish",
];

export const RESOURCE_NAMES = {
  driftwood: "Kayu Apung",
  coconut: "Kelapa",
  leaf: "Daun Obat",
  rattan: "Rotan",
  scrap: "Besi Bekas",
  moss: "Lumut Saring",
  kerosene: "Minyak Tanah",
  fish: "Ikan",
};

export function createInventory() {
  const counts = {};
  for (const r of RESOURCES) counts[r] = 0;
  return {
    counts,
    gear: { mask: false, respirator: false, machete: false, spear: false },
    bandages: 0,
    tonics: 0,
    traps: 0,
    beaconFuel: 0,
  };
}

export function addItem(inv, id, n = 1) {
  inv.counts[id] += n;
}

export function hasItems(inv, cost) {
  for (const [id, n] of Object.entries(cost)) {
    if ((inv.counts[id] || 0) < n) return false;
  }
  return true;
}

export function payItems(inv, cost) {
  for (const [id, n] of Object.entries(cost)) inv.counts[id] -= n;
}
