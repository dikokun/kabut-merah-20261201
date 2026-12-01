// config.js — every tuning number for KABUT MERAH lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3400;
export const WORLD_H = 2200;

export const DAY_LENGTH = 300; // seconds per full day-night cycle
export const DAY_LIMIT = 7;    // dawn of day 8 without a lit beacon = the fog wins

// Fog grid: 40 px cells over the whole island.
export const FOG_CELL = 40;
export const FOG_COLS = Math.ceil(WORLD_W / FOG_CELL); // 85
export const FOG_ROWS = Math.ceil(WORLD_H / FOG_CELL); // 55
export const CRATER = { x: 2400, y: 1000 };
// Spread probability per dawn, indexed by the day that is beginning (2..7+).
export const FOG_SPREAD = { 2: 0.25, 3: 0.35, 4: 0.5, 5: 0.6, 6: 0.7, 7: 0.7 };

// Infection gained per second by fog density at the player's position.
export const INFECTION_RATE = { 0: -0.5, 1: 0.2, 2: 0.8, 3: 2.0 };
export const MASK_FACTOR = 0.5;       // Cloth Mask
export const RESPIRATOR_FACTOR = 0.1; // Respirator

// Vital drains per second.
export const HUNGER_DRAIN = 0.055;
export const THIRST_DRAIN = 0.085;
export const SPRINT_MULT = 2.2;      // drain multiplier while running
export const STARVE_DRAIN = 0.25;    // health per second at hunger or thirst 0

export const GATHER_TIME = 0.9;      // seconds holding E at a node
export const PLAYER_SPEED = 128;
export const RUN_MULT = 1.62;
export const CROUCH_MULT = 0.45;

// Hearing radii (px) by noise state; multiplied by 1.5 at night.
export const NOISE_RADIUS = { still: 0, crouch: 30, walk: 80, run: 200, work: 170 };

export const PALETTE = {
  deepWater: "#08323a",
  water: "#0d4a4f",
  shallows: "#146b6e",
  sand: "#e8d5b7",
  sandDark: "#d4c4a8",
  grass: "#2e7d5b",
  grassDark: "#1f5c40",
  jungle: "#17573a",
  mangrove: "#3a6b4f",
  rock: "#6f6a61",
  craterRock: "#4a3a36",
  lava: "#ff5a2a",
  wood: "#7a5a38",
  woodDark: "#543d24",
  roof: "#8b4a2d",
  bone: "#f5e6c8",
  ink: "#3d2b1f",
  fogTrace: "139,26,26",
  fogThin: "192,45,45",
  fogDense: "255,59,59",
  amber: "#ffb347",
  teal: "#1eb8b8",
  danger: "#ff3b3b",
};
