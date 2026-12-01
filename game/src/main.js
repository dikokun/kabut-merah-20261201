// main.js — wires the canvas to the loop at a fixed 60 Hz step.
// A ?shot=<scene>&seed=1 query stages a judging screenshot scene.

import { createGame, stepGame, drawGame } from "./loop.js";
import { initInput, consumeOneShots } from "./input.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
initInput(canvas);

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 1);

let state = createGame(seed);
const shot = params.get("shot");
if (shot) stageShot(state, shot);

const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  let first = true;
  while (acc >= STEP) {
    const signal = stepGame(state, STEP);
    if (signal === "reset") state = createGame(seed);
    if (first) { consumeOneShots(); first = false; }
    acc -= STEP;
  }
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

window.__kabutGame = state;
window.__kabutReady = true;
requestAnimationFrame(frame);
