function drawScene(time, hour) {
  const canvas = time.querySelector("#valley");
  const phase = hour < 5 || hour >= 19 ? 2 : hour < 16 ? 0 : 1;
  if (!canvas || canvas.dataset.phase === String(phase)) return;
  canvas.dataset.phase = phase;
  const ctx = canvas.getContext("2d");
  const [top, horizon, glow, sun, mist, rock, forest] = [
    [
      "#4e8193",
      "#f6dfbc",
      "#ffdfa7",
      "#fff8e4",
      "#c1d4ce",
      "#37596b",
      "#112e39",
    ],
    [
      "#41465e",
      "#f3b194",
      "#ff996b",
      "#ffebbe",
      "#e4afa2",
      "#503f59",
      "#161728",
    ],
    [
      "#070f20",
      "#627e98",
      "#92b6d5",
      "#fff9df",
      "#869fb2",
      "#263b51",
      "#050e19",
    ],
  ][phase];
  let seed = 867;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const W = 1800,
    H = 530;
  function wash(a, b, start, end) {
    const g = ctx.createLinearGradient(0, start, 0, end);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  ctx.fillStyle = wash(top, horizon, 0, 345);
  ctx.fillRect(0, 0, W, H);
  const x = 1200,
    y = [176, 202, 139][phase];
  function halo(radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, glow + "00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  halo(640, glow + "85");
  halo(160, glow + "88");
  if (phase === 2) {
    for (let i = 0; i < 650; i++) {
      const sx = random() * W,
        sy = random() * 263;
      ctx.fillStyle = "rgba(242,248,255," + random() * (1 - sy / 270) + ")";
      ctx.beginPath();
      ctx.arc(sx, sy, 0.3 + random() ** 4 * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = "#fff1d718";
      ctx.beginPath();
      ctx.ellipse(
        random() * W,
        100 + random() * 175,
        random() * 235,
        random() * 3,
        -0.035,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(x, y, phase === 2 ? 32 : 48, 0, Math.PI * 2);
  ctx.fill();
  // Each ridge fades into the next bank of mist.
  function ridge(profile, color, fade, rough, trees = 0) {
    let heights = [];
    function split(a, b, ya, yb, amp) {
      if (b - a <= 1) {
        heights[a] = ya;
        return;
      }
      const m = (a + b) >> 1,
        ym = (ya + yb) / 2 + (random() - 0.5) * amp;
      split(a, m, ya, ym, amp * 0.61);
      split(m, b, ym, yb, amp * 0.61);
    }
    for (let i = 1; i < profile.length; i++) {
      split(
        profile[i - 1][0],
        profile[i][0],
        profile[i - 1][1],
        profile[i][1],
        rough,
      );
    }
    ctx.fillStyle = wash(
      color,
      fade,
      Math.min(...heights),
      Math.max(...heights) + 75,
    );
    ctx.beginPath();
    ctx.moveTo(0, H);
    heights.forEach((h, i) => ctx.lineTo(i, h));
    ctx.lineTo(W, H);
    ctx.fill();
    if (!trees) return;
    for (let i = 0; i < W; i += 2 + Math.floor(random() * 4)) {
      const h =
        (0.12 + random() ** 2) *
        trees *
        (0.18 + Math.min(1, Math.abs(i - 1120) / 560));
      ctx.beginPath();
      ctx.moveTo(i, heights[i] - h);
      for (const side of [1, -1]) {
        for (let j = 1; j <= 15; j++) {
          const k = side === 1 ? j : 16 - j;
          ctx.lineTo(
            i + (side * (0.045 + random() * 0.14) * h * k) / 15,
            heights[i] - h + (h * k) / 15 + 2,
          );
        }
      }
      ctx.fill();
    }
  }
  ridge(
    [
      [0, 210],
      [635, 240],
      [850, 125],
      [931, 193],
      [990, 165],
      [1150, 271],
      [1330, 211],
      [1410, 253],
      [1630, 128],
      [1800, 199],
    ],
    rock + "72",
    mist,
    43,
  );
  ridge(
    [
      [0, 220],
      [550, 86],
      [785, 242],
      [862, 226],
      [1130, 323],
      [1370, 265],
      [1560, 172],
      [1800, 111],
    ],
    rock + "bb",
    mist,
    40,
  );
  ridge(
    [
      [0, 70],
      [540, 190],
      [730, 290],
      [896, 307],
      [1280, 378],
      [1580, 247],
      [1800, 180],
    ],
    rock,
    mist,
    29,
    13,
  );
  ridge(
    [
      [0, 290],
      [850, 420],
      [1050, 394],
      [1310, 359],
      [1460, 299],
      [1640, 285],
      [1800, 180],
    ],
    forest,
    mist,
    23,
    26,
  );
  ridge(
    [
      [0, 124],
      [340, 208],
      [670, 353],
      [900, 395],
      [1200, 467],
      [1540, 396],
      [1800, 340],
    ],
    forest,
    rock,
    16,
    48,
  );
  ridge(
    [
      [0, 282],
      [340, 377],
      [720, 455],
      [1070, 550],
      [1330, 500],
      [1670, 400],
      [1800, 334],
    ],
    forest,
    forest,
    21,
    100,
  );
  // Fine paper texture, deterministic across redraws.
  const pixels = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (random() - 0.5) * 13;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  ctx.putImageData(pixels, 0, 0);
}
const cycles = [
  { id: "hour", radius: 40, color: "#edf5ff" },
  { id: "minute", radius: 23, color: "#acccdf" },
  { id: "second", radius: 12, color: "#ff6570" },
];
export function timeCycles() {
  return `<svg viewBox="-80 -80 160 160" aria-hidden="true" fill="none" stroke-width="2" stroke-linecap="round">
 ${cycles
   .map(
     ({ id, radius, color }) => `<g id="${id}" stroke="${color}">
  <circle r="${radius}" opacity=".87"/>
  <line stroke-width="2.2"/>
 </g>`,
   )
   .join("")}
 ${cycles.map(({ id, color }, k) => `<circle id="${id}-tip" r="${4.8 - k * 0.5}" fill="${color}" stroke="none"/>`).join("")}
 </svg>`;
}
function positionCycles(time, hours, minutes, seconds) {
  // z_0 = 0. Each radius runs from z_(k-1) to z_k = Σ r_j e^(i θ_j).
  const turns = [hours / 12, minutes / 60, seconds / 60];
  const z = { re: 0, im: 0 };
  cycles.forEach(({ id, radius }, k) => {
    const group = time.querySelector("#" + id);
    // SVG's vertical axis points down. The first group stays at the origin.
    if (k > 0) group.setAttribute("transform", `translate(${z.re} ${-z.im})`);
    const theta = Math.PI / 2 - 2 * Math.PI * turns[k];
    const re = radius * Math.cos(theta),
      im = radius * Math.sin(theta);
    const line = group.querySelector("line");
    line.setAttribute("x2", re);
    line.setAttribute("y2", -im);
    z.re += re;
    z.im += im;
    const tip = time.querySelector("#" + id + "-tip");
    tip.setAttribute("cx", z.re);
    tip.setAttribute("cy", -z.im);
  });
}
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
export function localClock(time) {
  if (!time) return;
  const now = new Date();
  const value = now.toTimeString().slice(0, 5);
  const seconds =
    now.getSeconds() +
    (reduceMotion.matches ? 0 : now.getMilliseconds() / 1000);
  const minutes = now.getMinutes() + seconds / 60;
  const hours = now.getHours() + minutes / 60;
  positionCycles(time, hours, minutes, seconds);
  const readout = time.querySelector(".readout");
  if (readout.dateTime === value) return;
  readout.textContent = value;
  readout.dateTime = value;
  time.querySelector(".date").textContent = now.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  drawScene(time, now.getHours());
}
