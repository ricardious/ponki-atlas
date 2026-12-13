import icons from "./icons.json";
// Reversing the same five quarter-turns solves the cube as the session progresses.
function updateCube(root, lengthMin, remaining) {
  const cube = root.querySelector("#focusCube");
  const turns = Math.ceil((5 * remaining) / (lengthMin * 60));
  if (cube.dataset.turns === String(turns)) return;
  cube.dataset.turns = turns;
  const colors = [
    ["var(--red)", "var(--violet)"],
    ["var(--ice)", "var(--gold)"],
    ["var(--peach)", "var(--sea)"],
  ];
  const moves = [
    [1, 1],
    [0, 1],
    [2, 1],
    [1, -1],
    [2, -1],
  ];
  const faces = [
    [1, "matrix(1 .473684 -1 .473684 32 2)", (u, v) => [u, 1, v]],
    [2, "matrix(1 .473684 0 1.08 2 16.21052)", (u, v) => [u, -v, 1]],
    [0, "matrix(1 -.473684 0 1.08 32 30.42104)", (u, v) => [1, -v, -u]],
  ];
  const tiles = [];
  for (const [axis, transform, point] of faces) {
    tiles.push(`<g transform="${transform}">`);
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const pos = point(col - 1, row - 1),
          normal = [0, 0, 0];
        normal[axis] = 1;
        // Trace the visible sticker back to its original face.
        for (let i = turns - 1; i >= 0; i--) {
          const [a, side] = moves[i];
          if (pos[a] !== side) continue;
          const b = (a + 1) % 3,
            c = (a + 2) % 3;
          for (const v of [pos, normal]) [v[b], v[c]] = [v[c], -v[b]];
        }
        const face = normal.findIndex((n) => n !== 0);
        const color = colors[face][normal[face] > 0 ? 1 : 0];
        tiles.push(
          `<rect x="${col * 10}" y="${row * 10}" width="10" height="10" fill="${color}" fill-opacity="${axis === 1 ? 0.44 : axis === 2 ? 0.33 : 0.24}" stroke="${color}" stroke-opacity=".8" stroke-width=".95"/>`,
        );
      }
    tiles.push(
      `<path fill="none" stroke="${colors[axis][1]}" stroke-width="1.3" d="M0 0H30V30H0Z"/></g>`,
    );
  }
  cube.innerHTML =
    "<title>El cubo se resuelve al completar la sesión</title>" +
    tiles.join("");
}
export function timerUI() {
  return `<section><h2><svg id="focusCube" width="40" height="40" viewBox="0 0 64 66" aria-hidden="true"></svg>Focus<button id="expand" aria-label="Alternar concentración" data-action="zoom">${icons.Maximize2}</button></h2>
 <div class="dial">
 <svg aria-hidden="true" viewBox="0 0 160 160" fill="none" stroke="currentColor">
 <circle cx="80" cy="80" r="76" stroke-width="5" pathLength="120" stroke-dasharray=".32 1.68"/>
 <circle cx="80" cy="80" r="68" stroke-width="2"/>
 <circle id="arc" cx="80" cy="80" r="68" transform="rotate(-90 80 80)" stroke-width="2" pathLength="100" stroke-linecap="round"/>
 </svg>
 <output id="clock" role="timer" aria-label="Tiempo restante"></output><small id="phase"></small></div>
 <div class="presets">${[15, 25, 50].map((m) => `<button data-min="${m}" data-action="preset">${m} min</button>`).join("")}</div>
 <div class="timer-actions"><button id="play" data-action="play"></button><button aria-label="Reiniciar temporizador" data-action="reset">${icons.RotateCcw}</button></div></section>`;
}
export function tick(root, { lengthMin, remaining, until }) {
  const clock = root.querySelector("#clock");
  if (!clock) return;
  const display = [Math.floor(remaining / 60), remaining % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
  if (clock.textContent === display && clock.dataset.running === String(until))
    return;
  updateCube(root, lengthMin, remaining);
  clock.dataset.running = until;
  clock.textContent = display;
  clock.parentNode.classList.toggle("running", Boolean(until));
  root
    .querySelector("#arc")
    .setAttribute(
      "stroke-dasharray",
      (100 * remaining) / (lengthMin * 60) + " 100",
    );
  root.querySelector("#phase").textContent = until
    ? "En curso"
    : !remaining
      ? "Completado"
      : remaining === lengthMin * 60
        ? "Concentración"
        : "En pausa";
  root.querySelector("#play").innerHTML = until
    ? icons.Pause + "Pausar"
    : icons.Play +
      (remaining && remaining < lengthMin * 60 ? "Seguir" : "Iniciar");
  root
    .querySelectorAll("[data-min]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", +el.dataset.min === lengthMin),
    );
}
