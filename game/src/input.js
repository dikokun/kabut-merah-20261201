// input.js — keyboard state, one-shot presses, and mouse aim/click.
// The game loop consumes one-shots once per simulation step, so a key
// tapped during a slow frame still fires exactly once.

const held = new Set();
const pressed = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: false };

export function initInput(canvas) {
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener("mousedown", () => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener("mouseup", () => { mouse.down = false; });
}

export function isDown(code) {
  return held.has(code);
}

export function wasPressed(code) {
  return pressed.has(code);
}

// Call after the first simulation step of each frame.
export function consumeOneShots() {
  pressed.clear();
  mouse.clicked = false;
}

export function moveVector() {
  let x = 0, y = 0;
  if (isDown("KeyA") || isDown("ArrowLeft")) x -= 1;
  if (isDown("KeyD") || isDown("ArrowRight")) x += 1;
  if (isDown("KeyW") || isDown("ArrowUp")) y -= 1;
  if (isDown("KeyS") || isDown("ArrowDown")) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}
