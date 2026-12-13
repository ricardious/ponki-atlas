"use strict";
var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/main.ts
var import_obsidian3 = require("obsidian");

// src/model.ts
var folders = {
  inbox: "00 Inbox",
  projects: "01 Projects",
  areas: "02 Areas",
  resources: "03 Resources",
  archive: "04 Archives",
  daily: "05 Daily",
  templates: "06 Templates",
  courses: "Universidad"
};
function dayKey(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}
function dayFromKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const d = /* @__PURE__ */ new Date(key + "T12:00:00");
  return dayKey(d) === key ? d : null;
}
function folderName(value) {
  const path = value.trim();
  if (!path || path.split("/").some((p) => !p.trim() || p.startsWith(".") || /[\\:*?"<>|]/.test(p)) || path.split("/")[0].trim().toLowerCase() === folders.courses.toLowerCase())
    throw Error("Elige una carpeta relativa del diario fuera de Universidad.");
  return path;
}
function parseTask(path, line, source, mtime) {
  const match = source.match(/^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+)$/);
  if (!match) return null;
  const date = match[2].match(/(?:📅|@)\s*(\d{4}-\d{2}-\d{2})\b/)?.[1] || "";
  return {
    path,
    line,
    source,
    label: match[2],
    done: match[1] !== " ",
    date,
    mtime
  };
}
function toggleSource(text, task, mtime) {
  const lines = text.split("\n");
  if (mtime !== task.mtime || lines[task.line]?.replace(/\r$/, "") !== task.source)
    throw Error(
      "La tarea cambi\xF3. Actualiza el panel antes de volver a marcarla."
    );
  lines[task.line] = lines[task.line].replace(
    /\[[ xX]\]/,
    task.done ? "[ ]" : "[x]"
  );
  return lines.join("\n");
}
function eventFields(fields) {
  const events = [];
  for (const [kind, value] of [
    ["due", fields.entrega ?? fields.due],
    ["exam", fields.examen ?? fields.exam]
  ]) {
    if (typeof value === "string" && dayFromKey(value))
      events.push({ date: value, kind });
  }
  return events;
}
function freshTimer(lengthMin = 25) {
  return { lengthMin, remaining: lengthMin * 60, until: 0 };
}
function advance(timer, now) {
  if (!timer.until) return 0;
  timer.remaining = Math.max(0, Math.ceil((timer.until - now) / 1e3));
  if (timer.remaining) return 0;
  const finished = timer.until;
  timer.until = 0;
  return finished;
}
function defaults() {
  return {
    daily: folders.daily,
    square: false,
    timer: freshTimer(),
    history: [],
    totals: {}
  };
}
function readState(data) {
  const state = defaults();
  if (!data || typeof data !== "object") return state;
  const raw = data;
  if (typeof raw.daily === "string") {
    try {
      state.daily = folderName(raw.daily);
    } catch {
    }
  }
  state.square = raw.square === true;
  const timer = raw.timer;
  if (timer && [15, 25, 50].includes(timer.lengthMin) && Number.isSafeInteger(timer.remaining) && timer.remaining >= 0 && timer.remaining <= timer.lengthMin * 60 && Number.isSafeInteger(timer.until) && timer.until >= 0)
    state.timer = timer;
  for (const [day, value] of Object.entries(raw.totals ?? {})) {
    if (dayFromKey(day) && Number.isSafeInteger(value) && value >= 0)
      state.totals[day] = value;
  }
  if (Array.isArray(raw.history))
    state.history = raw.history.filter(
      (e) => e && Number.isSafeInteger(e.at) && (e.kind === "focus" ? Number.isSafeInteger(e.minutes) : ["note", "created", "done", "undo", "read"].includes(e.kind) && typeof e.path === "string" && e.path.endsWith(".md"))
    );
  return state;
}
function showToday(task, day, today, completed) {
  if (day) return day === today;
  if (task.done)
    return task.date === today || completed.has(task.path + "#" + task.line);
  return !task.date || !dayFromKey(task.date) || task.date <= today;
}

// src/view.js
var import_obsidian = require("obsidian");

// src/dashboard.css
var dashboard_default = '* {\n  box-sizing: border-box;\n}\n.atlas {\n  --nav-width: 232px;\n  --bg: #08090c;\n  --nav: #030406;\n  --fg: #f4f5f7;\n  --soft: #b0b6c1;\n  --line: #252930;\n  --red: #ff5360;\n  --sea: #92d6cb;\n  background: var(--bg);\n  color: var(--fg);\n  margin: 0;\n  font:\n    16px/1.55 "IBM Plex Sans",\n    "Segoe UI",\n    system-ui,\n    sans-serif;\n}\n.atlas.light {\n  --bg: #fafbf9;\n  --nav: #eff2f1;\n  --fg: #202932;\n  --soft: #55616c;\n  --line: #d5dede;\n  --red: #b91f36;\n  --sea: #266660;\n}\nbutton,\nsummary {\n  cursor: pointer;\n  background: none;\n  color: inherit;\n  border: 0;\n  text-align: left;\n  font: inherit;\n  padding: 0;\n}\nbutton:hover,\nsummary:hover {\n  color: var(--red);\n}\n:focus-visible {\n  outline: 2px solid var(--red);\n}\nnav {\n  position: absolute;\n  inset: 0 auto 0 0;\n  width: var(--nav-width);\n  padding: 24px 16px;\n  background: var(--nav);\n  color: var(--soft);\n  font-size: 14px;\n  z-index: 2;\n  overflow: auto;\n}\nnav button,\nsummary,\nnav strong {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  padding: 9px 12px;\n  width: 100%;\n  border-radius: 6px;\n}\nnav strong {\n  font-size: 18px;\n  color: var(--fg);\n  margin-bottom: 30px;\n}\nnav small {\n  display: block;\n  margin: 32px 12px 9px;\n  font-weight: 600;\n}\ndetails button {\n  padding-left: 42px;\n  font-size: 13px;\n}\ndetails[open] summary {\n  color: var(--fg);\n}\nsummary::-webkit-details-marker {\n  display: none;\n}\n.active {\n  background: color-mix(in srgb, var(--fg) 7%, transparent);\n  color: var(--fg);\n}\n.active svg {\n  color: var(--red);\n}\nmain {\n  margin-left: var(--nav-width);\n}\nheader {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  padding: 14px 25px;\n  border-bottom: 1px solid var(--line);\n  color: var(--soft);\n  font-size: 13px;\n}\nheader button:last-child {\n  margin-left: auto;\n}\nsvg {\n  vertical-align: middle;\n  flex-shrink: 0;\n}\narticle {\n  width: min(86%, 840px);\n  margin: 26px auto 48px;\n}\nh1,\nh2,\np {\n  margin: 0;\n}\nh1 {\n  font-size: clamp(36px, 4cqw, 52px);\n  font-weight: 560;\n  letter-spacing: -0.05em;\n  line-height: 1.2;\n}\nh2 {\n  font-weight: 560;\n  letter-spacing: -0.035em;\n  font-size: 22px;\n  margin: 25px 0 12px;\n}\nsmall,\ntime {\n  font-size: 13px;\n  color: var(--soft);\n}\nlabel {\n  display: flex;\n  align-items: center;\n  gap: 14px;\n  width: 100%;\n  min-height: 44px;\n  padding: 9px 0;\n  border-bottom: 1px solid var(--line);\n  cursor: pointer;\n}\ntime {\n  margin-left: auto;\n}\ninput {\n  appearance: none;\n  width: 17px;\n  height: 17px;\n  flex-shrink: 0;\n  margin: 0;\n  border: 1.5px solid var(--soft);\n  border-radius: 5px;\n  cursor: pointer;\n}\ninput:checked {\n  background: var(--red);\n  border-color: var(--red);\n}\ninput:checked:after {\n  content: "\u2713";\n  color: var(--bg);\n  display: block;\n  text-align: center;\n}\ninput:checked + span {\n  color: var(--soft);\n  text-decoration: line-through;\n}\n.note {\n  margin: 60px auto;\n  max-width: 665px;\n}\n.hide nav {\n  display: none;\n}\n.hide main {\n  margin: 0;\n}\n@container (max-width:830px) {\n  nav {\n    box-shadow: 0 0 0 100cqw #0006;\n  }\n  main {\n    margin: 0;\n  }\n  article {\n    margin-top: 22px;\n  }\n  .cols {\n    display: block;\n  }\n  label {\n    font-size: 14px;\n  }\n  header {\n    padding: 15px;\n    gap: 10px;\n  }\n}\n.atlas {\n  --face: #101217;\n  --violet: #b9a6f4;\n  --gold: #e8ba7c;\n}\n.atlas.light {\n  --face: white;\n  --violet: #66539b;\n  --gold: #955c21;\n}\nsummary svg:last-child {\n  margin-left: auto;\n  width: 14px;\n}\ndetails[open] summary svg:last-child {\n  transform: rotate(90deg);\n}\ndetails button {\n  padding: 6px 4px 6px 12px;\n  margin-left: 21px;\n  width: calc(100% - 21px);\n  border-left: 1px solid var(--line);\n  border-radius: 0;\n}\ndetails button.active {\n  border-color: var(--red);\n}\nh2 {\n  font-size: 20px;\n}\nh2 small {\n  margin-left: 7px;\n  font-size: 12px;\n  font-weight: 450;\n  letter-spacing: 0;\n}\n.cols {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 16px;\n}\n.card {\n  background: var(--face);\n  border: 1px solid color-mix(in srgb, var(--tone) 15%, var(--face));\n  border-radius: 13px;\n  display: flex;\n  position: relative;\n  padding: 18px 21px;\n  overflow: hidden;\n  gap: 13px;\n  align-items: center;\n}\n.tone3,\n.tone2 {\n  --tone: var(--red);\n}\n.tone4 {\n  --tone: var(--gold);\n}\n.tone1 {\n  --tone: var(--violet);\n}\n.project {\n  align-items: flex-start;\n  flex-direction: column;\n  gap: 10px;\n  background: linear-gradient(\n    100deg,\n    var(--face) 40%,\n    color-mix(in srgb, var(--tone) 7%, var(--face))\n  );\n}\n.project:before {\n  content: "";\n  position: absolute;\n  inset: 0 0 0 44%;\n  background: radial-gradient(var(--tone) 0.85px, transparent 1px) 0 0 / 13px\n    13px;\n  opacity: 0.23;\n  mask-image: linear-gradient(90deg, transparent, black);\n}\n.drawing {\n  width: 37%;\n  height: 88%;\n  position: absolute;\n  right: 2.5%;\n  top: 6%;\n  color: var(--tone);\n}\n.symbol {\n  color: var(--tone);\n  display: flex;\n}\n.symbol svg {\n  width: 21px;\n  height: 21px;\n}\n.words {\n  display: grid;\n  gap: 2px;\n}\n.words b {\n  font-size: 17px;\n  font-weight: 560;\n  letter-spacing: -0.025em;\n}\n.reading .words b {\n  font-size: 15px;\n}\n.reading .symbol {\n  background: color-mix(in srgb, var(--tone) 10%, transparent);\n  padding: 10px;\n  border-radius: 10px;\n}\n.reading > svg {\n  margin-left: auto;\n  color: var(--soft);\n}\n.card:hover {\n  border-color: var(--tone);\n  color: var(--fg);\n}\n@container (max-width:990px) {\n  .drawing {\n    width: 32%;\n  }\n  .card {\n    padding: 16px;\n  }\n  .words b {\n    font-size: 15px;\n  }\n}\n@container (max-width:685px) {\n  .cols {\n    grid-template-columns: 1fr;\n    gap: 10px;\n  }\n  .card {\n    padding: 14px 16px;\n  }\n  article {\n    width: 90%;\n  }\n  .drawing {\n    width: 38%;\n  }\n}\nh2 small {\n  margin-left: auto;\n  white-space: nowrap;\n}\n.suggestion {\n  display: flex;\n  gap: 14px;\n  align-items: center;\n  margin-top: 22px;\n  width: 100%;\n  background: linear-gradient(\n    90deg,\n    color-mix(in srgb, var(--violet) 10%, var(--bg)),\n    transparent\n  );\n  padding: 13px 16px;\n  border-radius: 10px;\n  color: var(--violet);\n}\n.suggestion span {\n  display: grid;\n  gap: 2px;\n}\n.suggestion b {\n  font-size: 15px;\n  font-weight: 550;\n  color: var(--fg);\n}\n.suggestion svg:last-child {\n  margin-left: auto;\n}\n.suggestion:hover b {\n  color: var(--violet);\n}\n.suggestion svg:first-child {\n  width: 21px;\n  height: 21px;\n}\n.project .words {\n  gap: 3px;\n}\n.progress {\n  width: 118px;\n  display: flex;\n  align-items: center;\n  gap: 9px;\n  margin-top: 3px;\n  font-size: 12px;\n  color: var(--tone);\n  font-variant-numeric: tabular-nums;\n}\n.progress i {\n  flex: 1;\n  height: 3px;\n  background: color-mix(in srgb, var(--tone) 17%, transparent);\n  border-radius: 9px;\n  overflow: hidden;\n}\n.progress i:before {\n  content: "";\n  display: block;\n  width: var(--amount);\n  height: 100%;\n  background: var(--tone);\n}\n.project {\n  gap: 6px;\n  padding-block: 14px;\n}\n.reading {\n  padding-block: 14px;\n}\n.atlas {\n  --muted: #282025;\n}\n.atlas.light {\n  --muted: #f2e5e7;\n}\narticle {\n  width: min(93%, 1070px);\n  margin: 24px auto;\n}\n.layout {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) 272px;\n  gap: 4%;\n}\naside {\n  border-left: 1px solid var(--line);\n  padding-left: 27px;\n}\naside h2 {\n  font-size: 16px;\n  display: flex;\n  gap: 9px;\n  align-items: center;\n  letter-spacing: -0.015em;\n  margin: 0 0 14px;\n}\naside h2 svg {\n  color: var(--soft);\n}\naside section {\n  padding: 20px 0 24px;\n}\naside section + section {\n  border-top: 1px solid var(--line);\n}\n#shape,\naside h2 button {\n  margin-left: auto;\n  color: var(--soft);\n  display: flex;\n  padding: 5px;\n}\n#shape:hover,\naside button:hover {\n  color: var(--red);\n}\n#shape {\n  float: right;\n}\nlabel {\n  font-size: 14px;\n  gap: 12px;\n  min-height: 48px;\n}\ninput {\n  display: grid;\n  place-items: center;\n  width: 19px;\n  height: 19px;\n  border-radius: 50%;\n  border: 1.6px solid var(--soft);\n}\ninput:checked:after {\n  content: "";\n  width: 8px;\n  height: 4px;\n  border: solid var(--bg);\n  border-width: 0 0 2px 2px;\n  transform: translateY(-1px) rotate(-45deg);\n}\n.square input {\n  border-radius: 5px;\n}\nlabel:hover input {\n  border-color: var(--red);\n  box-shadow: 0 0 0 4px color-mix(in srgb, var(--red) 10%, transparent);\n}\n.suggestion {\n  margin-top: 18px;\n  padding: 12px;\n  gap: 10px;\n}\n.suggestion b {\n  font-size: 14px;\n}\n.suggestion small {\n  font-size: 12.5px;\n}\n.cols {\n  gap: 13px;\n}\n.card {\n  padding: 16px;\n  gap: 10px;\n}\n.words b {\n  font-size: 15px;\n}\n.drawing {\n  width: 35%;\n  right: 1%;\n}\n.reading .symbol {\n  padding: 7px;\n}\n.reading .words b {\n  font-size: 14px;\n}\n.card small {\n  font-size: 12px;\n}\n.project {\n  gap: 8px;\n}\nnav {\n  padding: 18px 15px;\n}\nnav strong {\n  margin-bottom: 22px;\n}\nnav small {\n  margin: 22px 12px 8px;\n}\n#calendar {\n  border-top: 1px solid var(--line);\n  margin-top: 32px;\n  padding: 20px 1px;\n}\n.month {\n  display: flex;\n  align-items: center;\n  font-size: 13px;\n  font-weight: 550;\n  color: var(--fg);\n  padding: 0 3px 10px;\n}\n.month span {\n  margin-right: auto;\n  text-transform: capitalize;\n}\n.month button {\n  width: auto;\n  padding: 4px;\n  color: var(--soft);\n}\n.month button:hover {\n  color: var(--red);\n}\n.dates {\n  display: grid;\n  grid-template-columns: repeat(7, 1fr);\n  gap: 3px 0;\n  text-align: center;\n  align-items: center;\n  font-size: 12px;\n}\n.dates button {\n  padding: 0;\n  justify-content: center;\n  aspect-ratio: 1;\n  position: relative;\n  border-radius: 50%;\n  font-variant-numeric: tabular-nums;\n}\n.dates button:hover {\n  background: var(--line);\n}\n.dates .current {\n  box-shadow: inset 0 0 0 1px var(--red);\n}\n.dates .picked {\n  background: var(--red);\n  color: var(--nav);\n  font-weight: 650;\n}\n.dates span {\n  padding-bottom: 7px;\n  font-size: 11px;\n}\n.heat {\n  display: grid;\n  grid-template-rows: repeat(7, 1fr);\n  grid-auto-flow: column;\n  grid-template-columns: repeat(17, 1fr);\n  gap: 4px;\n}\n.heat button,\n.legend i {\n  background: color-mix(in srgb, var(--red) var(--intensity), var(--muted));\n  aspect-ratio: 1;\n  border-radius: 2.5px;\n  display: block;\n}\n.heat button:is(:focus-visible, :hover),\n.heat .chosen {\n  outline: 1px solid var(--red);\n  outline-offset: 1px;\n}\n.heat button:disabled {\n  visibility: hidden;\n}\n.legend {\n  display: flex;\n  gap: 4px;\n  align-items: center;\n  font-size: 11px;\n  color: var(--soft);\n  margin: 10px 0 0;\n}\n.legend i {\n  width: 9px;\n}\n.legend span {\n  margin-right: auto;\n}\n#detail {\n  display: block;\n  font-size: 12px;\n  color: var(--soft);\n  margin-bottom: 10px;\n  min-height: 19px;\n}\n#save {\n  font-size: 11px;\n}\n.zen nav,\n.zen header,\n.zen .desk,\n.zen aside section + section {\n  display: none;\n}\n.zen main {\n  margin: 0;\n}\n.zen .layout {\n  display: grid;\n  grid-template-columns: minmax(260px, 360px);\n  justify-content: center;\n  align-content: center;\n  min-height: 88vh;\n}\n.zen aside {\n  border: none;\n  padding: 0;\n}\n\n@container (max-width:1080px) {\n  nav {\n    box-shadow: 0 0 0 100cqw #0007;\n  }\n  main {\n    margin: 0;\n  }\n}\n@container (max-width:940px) {\n  .layout {\n    grid-template-columns: minmax(0, 1fr) 230px;\n    gap: 3%;\n  }\n  aside {\n    padding-left: 15px;\n  }\n  .drawing {\n    width: 28%;\n    top: -15%;\n  }\n  .reading > svg {\n    display: none;\n  }\n  .card {\n    padding: 12px;\n  }\n  .reading .symbol {\n    padding: 4px;\n  }\n}\n@container (max-width:800px) {\n  .layout,\n  .desk,\n  aside {\n    display: contents;\n  }\n  main:has(.layout) header {\n    padding-inline: max(5%, (100% - 620px) / 2);\n  }\n  article:has(.layout) {\n    display: flex;\n    flex-direction: column;\n    width: 90%;\n    max-width: 620px;\n  }\n  .desk section {\n    order: -4;\n  }\n  #next {\n    order: -3;\n  }\n  aside section:first-child {\n    order: -2;\n    margin-top: 18px;\n    border-top: 1px solid var(--line);\n    display: grid;\n    grid-template-columns: 140px 1fr;\n    align-items: center;\n  }\n  aside h2 {\n    grid-column: 1/-1;\n  }\n  .heat {\n    gap: 6px;\n  }\n  .zen aside section:first-child {\n    display: block;\n    border: none;\n  }\n  .zen .layout {\n    display: grid;\n  }\n  .zen aside {\n    display: block;\n  }\n  .zen .desk {\n    display: none;\n  }\n  .zen article:has(.layout) {\n    display: block;\n  }\n  .cols {\n    display: grid;\n  }\n  aside section:nth-child(2) {\n    margin-top: 22px;\n  }\n  .drawing {\n    width: 34%;\n    top: 6%;\n  }\n}\n@container (max-width:585px) {\n  .cols {\n    grid-template-columns: 1fr;\n  }\n  .reading > svg {\n    display: block;\n  }\n  .card {\n    padding: 14px 17px;\n  }\n  .presets button {\n    padding-inline: 4px;\n  }\n  .reading .symbol {\n    padding: 7px;\n  }\n}\n@container (max-width:380px) {\n  aside section:first-child {\n    grid-template-columns: 110px 1fr;\n  }\n}\n@container (max-width:1080px) {\n  main {\n    margin-left: 0;\n  }\n}\n@container (max-width:800px) {\n  .zen aside section:first-child {\n    display: block;\n  }\n  .zen .desk {\n    display: none;\n  }\n}\n\n.overview {\n  order: -6;\n}\n\n.overview {\n  position: relative;\n  isolation: isolate;\n  overflow: hidden;\n  border-radius: 15px;\n  height: clamp(160px, 14cqw, 216px);\n  display: flex;\n  flex-direction: column;\n  justify-content: center;\n  padding: 0 5%;\n  color: #fff;\n}\n\n.overview:after {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  z-index: -1;\n}\n.overview:after {\n  content: "";\n  background: linear-gradient(90deg, #060b16bb, #0b17254d 36%, transparent 65%);\n}\n.overview h1 {\n  font-size: 38px;\n  line-height: 1.2;\n  margin: 0;\n  color: inherit;\n}\n.overview p {\n  font-size: 15px;\n  margin: 6px 0 0;\n  color: #fff6ed;\n}\n@container (max-width:660px) {\n  .overview {\n    height: 144px;\n  }\n  .overview h1 {\n    font-size: 29px;\n  }\n  .overview p {\n    font-size: 13px;\n  }\n  .overview:after {\n    background: linear-gradient(90deg, #101e32db, transparent 76%);\n  }\n}\n.progress i {\n  height: 10px;\n  border-radius: 0;\n  mask-image: repeating-linear-gradient(\n    90deg,\n    black 0 2px,\n    transparent 2px 4px\n  );\n}\n.progress i:before {\n  border-radius: 0;\n}\n.overview canvas {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  object-position: 56% center;\n  z-index: -1;\n}\n#week {\n  display: flex;\n  align-items: center;\n  gap: 4%;\n  margin-top: 24px;\n  padding: 14px 3%;\n  background: radial-gradient(circle, var(--line) 0.7px, transparent 1px) right\n    top/12px 12px;\n  border: 1px solid var(--line);\n  border-radius: 14px;\n}\n.stats {\n  font-size: 14px;\n  color: var(--soft);\n  white-space: nowrap;\n}\n.stats strong {\n  display: block;\n  color: var(--fg);\n  font-size: 26px;\n  font-weight: 550;\n  letter-spacing: -0.035em;\n}\n.stats output {\n  font-size: 13px;\n  color: var(--gold);\n}\n.towers {\n  flex: 1;\n  display: grid;\n  grid-template-columns: repeat(7, 1fr);\n}\n.towers button {\n  display: grid;\n  justify-items: center;\n  align-content: end;\n  font-size: 13px;\n  color: var(--red);\n  gap: 6px;\n}\n.towers button span {\n  color: var(--soft);\n}\n.towers button[aria-pressed="true"],\n.towers button[aria-pressed="true"] span {\n  color: var(--gold);\n}\n.towers button:hover {\n  color: var(--red);\n}\n.towers svg {\n  width: min(76%, 44px);\n  height: auto;\n  overflow: visible;\n}\n@container (max-width:680px) {\n  #week {\n    order: -1;\n    display: block;\n    padding: 14px;\n  }\n  .stats {\n    display: grid;\n    grid-template-columns: 1fr auto;\n    align-items: center;\n  }\n  .stats strong {\n    font-size: 21px;\n  }\n  .stats output {\n    grid-row: 2;\n    grid-column: 1/3;\n  }\n  .towers {\n    margin-top: 5px;\n  }\n  .towers button {\n    font-size: 12px;\n  }\n}\n.sr {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  overflow: hidden;\n  clip-path: inset(50%);\n}\n\n.overview {\n  flex-direction: row;\n  align-items: center;\n  justify-content: flex-start;\n  gap: 6px;\n}\n#local {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  color: white;\n  text-shadow: 0 1px 5px #06102299;\n}\n#local svg {\n  display: block;\n  width: clamp(130px, 10cqw, 154px);\n  flex: none;\n}\n.overview .readout {\n  display: block;\n  font-weight: 500;\n  font-size: 34px;\n  letter-spacing: -0.035em;\n  font-variant-numeric: tabular-nums;\n  color: white;\n}\n.overview .date {\n  display: block;\n  margin-top: 2px;\n  color: #edf2f7;\n}\n\n.overview p {\n  font-size: 14px;\n  color: #eef0f6;\n  margin-top: 4px;\n}\n.dial {\n  position: relative;\n  width: 148px;\n  aspect-ratio: 1;\n  display: grid;\n  place-content: center;\n  margin: 0 auto 16px;\n  text-align: center;\n}\n.dial svg {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  color: var(--line);\n}\n#arc {\n  color: color-mix(in srgb, var(--soft) 74%, var(--line));\n}\n.dial.running #arc {\n  color: var(--red);\n}\n#clock {\n  font-variant-numeric: tabular-nums;\n  font-size: 31px;\n  letter-spacing: -0.04em;\n  line-height: 1.3;\n  font-weight: 450;\n}\n#phase {\n  font-size: 12px;\n  color: var(--soft);\n  margin-top: 3px;\n}\n.timer-actions,\n.presets {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 6px;\n}\n.presets button {\n  color: var(--soft);\n  font-size: 12px;\n  padding: 4px 9px;\n  border-radius: 6px;\n}\n.presets button[aria-pressed="true"] {\n  color: var(--fg);\n  background: var(--line);\n}\n.timer-actions {\n  margin-top: 13px;\n  gap: 8px;\n}\n.timer-actions button {\n  color: var(--soft);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 8px;\n}\n.timer-actions #play {\n  background: var(--face);\n  border: 1px solid var(--line);\n  color: var(--fg);\n  font-size: 13px;\n  gap: 8px;\n  width: 112px;\n  border-radius: 9px;\n}\n#play svg {\n  color: var(--red);\n}\n#play:hover,\n.presets button:hover {\n  background: var(--line);\n  color: var(--fg);\n}\n.zen .dial {\n  width: min(68cqw, 260px);\n  margin: 20px auto 28px;\n}\n.zen #clock {\n  font-size: clamp(38px, 10cqw, 53px);\n}\n.zen #phase {\n  font-size: 15px;\n}\n@container (max-width:800px) {\n  .dial {\n    grid-row: 2/4;\n    width: 117px;\n    margin: 0;\n  }\n  #clock {\n    font-size: 25px;\n  }\n  #phase {\n    font-size: 11px;\n  }\n  .presets button {\n    padding: 5px;\n  }\n  .timer-actions {\n    margin: 0;\n  }\n  .zen .timer-actions {\n    margin-top: 15px;\n  }\n}\n@container (max-width:660px) {\n  #local svg {\n    width: clamp(90px, 26cqw, 116px);\n  }\n  #local {\n    gap: 4px;\n  }\n  .overview .readout {\n    font-size: 26px;\n  }\n  .overview p {\n    font-size: 12px;\n  }\n}\n@container (max-width:380px) {\n  .dial {\n    width: 101px;\n  }\n  #clock {\n    font-size: 21px;\n  }\n  #phase {\n    font-size: 10px;\n  }\n  .presets {\n    gap: 0;\n  }\n}\n\n@container (min-width:801px) {\n  main {\n    --gutter: clamp(20px, 2.25cqw, 36px);\n    --edge: max(var(--gutter), (100% - 1180px)/2);\n  }\n  main:has(.layout) header {\n    padding-inline: var(--edge);\n  }\n  article:has(.layout) {\n    width: auto;\n    margin-inline: var(--edge);\n  }\n  .atlas:not(.zen) .layout {\n    gap: var(--gutter);\n  }\n  .atlas:not(.zen) aside {\n    padding-left: var(--gutter);\n  }\n}\n.atlas {\n  --ice: #77afff;\n  --peach: #ff9e65;\n}\n.atlas.light {\n  --ice: #2463ad;\n  --peach: #b85012;\n}\n#focusCube {\n  stroke-linejoin: round;\n}\n.zen #focusCube {\n  width: 52px;\n  height: 52px;\n}\nnav button.active {\n  background: color-mix(in srgb, var(--red) 12%, var(--nav));\n}\n#arc {\n  color: color-mix(in srgb, var(--red) 68%, var(--line));\n}\n.heat .chosen {\n  outline-color: var(--fg);\n}\n.towers button {\n  color: color-mix(in srgb, var(--red) 72%, var(--soft));\n}\n.towers button[aria-pressed="true"],\n.towers button[aria-pressed="true"] span,\n.stats output {\n  color: var(--red);\n}\n.towers button[aria-pressed="true"] svg path:last-child {\n  fill-opacity: 0.86;\n}\n.towers button:hover {\n  color: var(--fg);\n}\n#calendar {\n  margin-top: 20px;\n  padding: 16px 0;\n}\n.dates button {\n  padding-bottom: 4px;\n}\n.dots {\n  display: flex;\n  gap: 2px;\n  position: absolute;\n  bottom: 2px;\n}\n.dots i,\n.keys i {\n  display: inline-block;\n  border-radius: 50%;\n  width: 4px;\n  height: 4px;\n  background: var(--event);\n}\n.due {\n  --event: var(--red);\n}\n.exam {\n  --event: var(--gold);\n}\n.note-dot {\n  --event: var(--sea);\n}\n.picked .dots i {\n  box-shadow: 0 0 0 1px var(--nav);\n}\n.keys {\n  font-size: 10px;\n  display: flex;\n  justify-content: space-between;\n  padding: 10px 4px 0;\n}\n.keys i {\n  width: 6px;\n  height: 6px;\n  margin-right: 4px;\n}\n#appointment {\n  font-size: 13px;\n  color: var(--event);\n  margin: 6px 0;\n}\n#recent {\n  border-top: 1px solid var(--line);\n  padding: 16px 2px;\n}\n#recent h2,\n#logbook h2 {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 13px;\n  letter-spacing: 0;\n  color: var(--fg);\n  margin: 0 0 8px;\n  font-weight: 570;\n}\n#recent h2 button {\n  color: var(--red);\n  width: auto;\n  padding: 5px 0;\n  font-size: 11px;\n}\n.event {\n  width: 100%;\n  display: grid;\n  grid-template-columns: 16px minmax(0, 1fr) auto;\n  align-items: center;\n  gap: 1px 7px;\n  padding: 9px 2px;\n  border-radius: 6px;\n}\n.event svg {\n  width: 15px;\n  height: 15px;\n  color: var(--event);\n}\n.event b {\n  font-weight: 510;\n  font-size: 11.5px;\n  color: var(--fg);\n}\n.event time {\n  font-size: 10px;\n}\n.event span {\n  grid-column: 2/-1;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  font-size: 11px;\n  color: var(--soft);\n}\n.event:hover {\n  background: var(--face);\n}\n#logbook {\n  max-height: 85vh;\n  width: min(92cqw, 470px);\n  padding: 20px;\n  border: 1px solid var(--line);\n  border-radius: 14px;\n  background: var(--bg);\n  color: var(--fg);\n}\n#logbook::backdrop {\n  background: #0009;\n}\n#logbook h2 {\n  font-size: 18px;\n}\n#logbook h2 button {\n  padding: 5px;\n}\n#logbook .entries {\n  max-height: 60vh;\n  overflow: auto;\n}\n#logbook .event {\n  padding: 12px 5px;\n  border-top: 1px solid var(--line);\n}\n#logbook .event b {\n  font-size: 13px;\n}\n#logbook .event span {\n  font-size: 12px;\n  white-space: normal;\n}\n#logbook p {\n  font-size: 12px;\n  color: var(--soft);\n  margin-top: 8px;\n}\n.atlas {\n  height: 100%;\n  position: relative;\n  overflow: hidden;\n  text-align: left;\n  user-select: text;\n}\nmain {\n  height: 100%;\n  overflow: auto;\n  scrollbar-gutter: stable both-edges;\n}\nnav {\n  overscroll-behavior: contain;\n}\nnav button,\n.words b,\n.words small {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.words {\n  min-width: 0;\n}\n.project .words {\n  max-width: 68%;\n}\nlabel span,\n.suggestion span,\n.entry-title {\n  overflow-wrap: anywhere;\n}\nbutton:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n.quiet {\n  color: var(--soft);\n  font-size: 13px;\n}\n#quick {\n  display: flex;\n  gap: 8px;\n  margin-top: 10px;\n}\n#quick input {\n  display: block;\n  width: 100%;\n  height: 36px;\n  min-width: 0;\n  border-radius: 7px;\n  padding: 6px 10px;\n  background: var(--face);\n  border: 1px solid var(--line);\n  font: inherit;\n  font-size: 13px;\n  color: var(--fg);\n}\n.actions {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  margin: 8px 0;\n  gap: 6px;\n}\n.action {\n  font-size: 13px;\n  padding: 6px 10px;\n  border-radius: 7px;\n  background: var(--face);\n  color: var(--fg);\n  border: 1px solid var(--line);\n}\n.action:hover {\n  border-color: var(--red);\n}\n#appointments button {\n  color: var(--event);\n  display: block;\n  font-size: 13px;\n  overflow-wrap: anywhere;\n  padding: 6px 0;\n}\n#tasks {\n  max-height: 280px;\n  overflow: auto;\n}\n#tasks label {\n  padding: 6px 0;\n}\n#recentList:empty:after {\n  content: "A\xFAn no hay actividad.";\n  font-size: 12px;\n}\n.atlas button {\n  touch-action: manipulation;\n}\n#logbook {\n  color-scheme: dark;\n}\n.atlas.light #logbook {\n  color-scheme: light;\n}\n#logbook input {\n  width: auto;\n}\n#tree details button {\n  display: block;\n  padding-left: 28px;\n}\n#tree details button:hover {\n  background: var(--face);\n}\n#tree details {\n  max-height: 245px;\n  overflow: auto;\n}\n@container (max-width:1080px) {\n  nav {\n    z-index: 5;\n  }\n  .atlas:not(.hide):not(.zen) main {\n    pointer-events: none;\n  }\n  .shade {\n    position: absolute;\n    inset: 0;\n    z-index: 3;\n  }\n  .hide .shade,\n  .zen .shade {\n    display: none;\n  }\n}\n@container (min-width:1081px) {\n  .shade {\n    display: none;\n  }\n}\n#quick input {\n  flex: 1 1 0;\n  cursor: text;\n}\n#quick button {\n  flex: none;\n}\n#openDay {\n  font-size: 13px;\n  color: var(--soft);\n}\n#openDay:hover {\n  color: var(--red);\n}\n#openDay[hidden] {\n  display: none;\n}\n.atlas {\n  scrollbar-width: thin;\n  scrollbar-color: var(--line) transparent;\n}\n.atlas * {\n  scrollbar-width: thin;\n  scrollbar-color: var(--line) transparent;\n}\n@container (max-width:460px) {\n  .actions {\n    flex-wrap: wrap;\n  }\n  .overview p {\n    max-width: 160px;\n  }\n  #local {\n    gap: 0;\n  }\n  #local svg {\n    width: 86px;\n  }\n}\n#quick[hidden],\n#startDay[hidden] {\n  display: none;\n}\n#startDay {\n  margin-top: 10px;\n}\n.collection {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n.collection button {\n  font-size: 13px;\n  letter-spacing: 0;\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  color: var(--soft);\n  font-weight: 450;\n  white-space: nowrap;\n}\n.collection button:hover {\n  color: var(--red);\n}\n.collection svg {\n  width: 15px;\n  height: 15px;\n}\n';

// src/icons.json
var icons_default = {
  House: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
  PanelsTopLeft: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panels-top-left" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path><path d="M9 21V9"></path></svg>',
  Layers: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
  Library: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-library" aria-hidden="true"><path d="m16 6 4 14"></path><path d="M12 6v14"></path><path d="M8 8v12"></path><path d="M4 4v16"></path></svg>',
  Archive: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-archive" aria-hidden="true"><rect width="20" height="5" x="2" y="3" rx="1"></rect><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"></path><path d="M10 12h4"></path></svg>',
  ChevronRight: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
  PanelLeft: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panel-left" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M9 3v18"></path></svg>',
  Sun: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sun" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>',
  Moon: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-moon" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>',
  BookOpen: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-book-open" aria-hidden="true"><path d="M12 7v14"></path><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"></path></svg>',
  Database: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-database" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M3 5V19A9 3 0 0 0 21 19V5"></path><path d="M3 12A9 3 0 0 0 21 12"></path></svg>',
  GitFork: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-git-fork" aria-hidden="true"><circle cx="12" cy="18" r="3"></circle><circle cx="6" cy="6" r="3"></circle><circle cx="18" cy="6" r="3"></circle><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9"></path><path d="M12 12v3"></path></svg>',
  ArrowUpRight: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-right" aria-hidden="true"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg>',
  CalendarDays: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-days" aria-hidden="true"><path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path><path d="M8 14h.01"></path><path d="M12 14h.01"></path><path d="M16 14h.01"></path><path d="M8 18h.01"></path><path d="M12 18h.01"></path><path d="M16 18h.01"></path></svg>',
  Network: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-network" aria-hidden="true"><rect x="16" y="16" width="6" height="6" rx="1"></rect><rect x="2" y="16" width="6" height="6" rx="1"></rect><rect x="9" y="2" width="6" height="6" rx="1"></rect><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"></path><path d="M12 12V8"></path></svg>',
  FileText: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>',
  CornerDownRight: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-corner-down-right" aria-hidden="true"><path d="m15 10 5 5-5 5"></path><path d="M4 4v7a4 4 0 0 0 4 4h12"></path></svg>',
  Brain: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-brain" aria-hidden="true"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"></path><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"></path><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"></path><path d="M17.599 6.5a3 3 0 0 0 .399-1.375"></path><path d="M6.003 5.125A3 3 0 0 0 6.401 6.5"></path><path d="M3.477 10.896a4 4 0 0 1 .585-.396"></path><path d="M19.938 10.5a4 4 0 0 1 .585.396"></path><path d="M6 18a4 4 0 0 1-1.967-.516"></path><path d="M19.967 17.484A4 4 0 0 1 18 18"></path></svg>',
  Lightbulb: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lightbulb" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"></path><path d="M9 18h6"></path><path d="M10 22h4"></path></svg>',
  Play: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-play" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>',
  Pause: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-pause" aria-hidden="true"><rect x="14" y="4" width="4" height="16" rx="1"></rect><rect x="6" y="4" width="4" height="16" rx="1"></rect></svg>',
  RotateCcw: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>',
  ChevronLeft: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
  NotebookPen: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-notebook-pen" aria-hidden="true"><path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"></path><path d="M2 6h4"></path><path d="M2 10h4"></path><path d="M2 14h4"></path><path d="M2 18h4"></path><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"></path></svg>',
  Check: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>',
  CircleCheck: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>',
  Timer: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-timer" aria-hidden="true"><line x1="10" x2="14" y1="2" y2="2"></line><line x1="12" x2="15" y1="14" y2="11"></line><circle cx="12" cy="14" r="8"></circle></svg>',
  Scan: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-scan" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path></svg>',
  Maximize2: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-maximize2 lucide-maximize-2" aria-hidden="true"><path d="M15 3h6v6"></path><path d="m21 3-7 7"></path><path d="m3 21 7-7"></path><path d="M9 21H3v-6"></path></svg>',
  Minimize2: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-minimize2 lucide-minimize-2" aria-hidden="true"><path d="m14 10 7-7"></path><path d="M20 10h-6V4"></path><path d="m3 21 7-7"></path><path d="M4 14h6v6"></path></svg>',
  X: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
  ChartNoAxesColumn: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chart-no-axes-column" aria-hidden="true"><line x1="18" x2="18" y1="20" y2="10"></line><line x1="12" x2="12" y1="20" y2="4"></line><line x1="6" x2="6" y1="20" y2="14"></line></svg>',
  Calendar: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar" aria-hidden="true"><path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path></svg>',
  Circle: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle></svg>',
  Square: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-square" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect></svg>',
  CircleDashed: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-dashed" aria-hidden="true"><path d="M10.1 2.182a10 10 0 0 1 3.8 0"></path><path d="M13.9 21.818a10 10 0 0 1-3.8 0"></path><path d="M17.609 3.721a10 10 0 0 1 2.69 2.7"></path><path d="M2.182 13.9a10 10 0 0 1 0-3.8"></path><path d="M20.279 17.609a10 10 0 0 1-2.7 2.69"></path><path d="M21.818 10.1a10 10 0 0 1 0 3.8"></path><path d="M3.721 6.391a10 10 0 0 1 2.7-2.69"></path><path d="M6.391 20.279a10 10 0 0 1-2.69-2.7"></path></svg>',
  Focus: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-focus" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path></svg>',
  ArrowRight: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>',
  PenLine: '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-pen-line" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"></path></svg>'
};

// src/art.js
var mark = '<svg width="29" height="23" viewBox="0 0 29 23" fill="var(--red)"><path d="M5 17L24 6" stroke="var(--red)" stroke-width="2"/><circle cx="5" cy="17" r="4"/><circle cx="24" cy="6" r="4" fill="var(--nav)" stroke="var(--red)" stroke-width="2"/></svg>';
var networkArt = `<path d="M12 59 53 33 99 55 143 28 M53 33V9 M99 55V85 M12 59 55 82 99 55 M53 33 96 8 143 28V72L99 98" stroke-dasharray="3 3" opacity=".55"/>
<path d="M12 59 53 33 99 55 143 28M53 33V9 M99 55V85"/>
${[
  [12, 59],
  [53, 33],
  [99, 55],
  [143, 28],
  [99, 85],
  [53, 9],
  [55, 82],
  [96, 8]
].map(
  ([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i < 4 ? 4 : 2.5) + '" fill="' + (i === 1 ? "currentColor" : "var(--face)") + '"/>'
).join("")}
<circle cx="53" cy="33" r="10" opacity=".45"/>`;
var booksArt = [34, 17, 0].map(
  (y, i) => `<g transform="translate(0 ${y})">
 <path d="M24 32 80 6 134 31 134 40 78 66 24 41Z" fill="var(--face)"/>
 <path d="M24 32 80 6 134 31 78 57Z" fill="currentColor" fill-opacity="${i == 2 ? 0.16 : 0.04}"/>
 <path d="M78 57V66M82 60 130 37 M34 28 88 52" opacity=".7"/></g>`
).join("");

// src/landscape.js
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
      "#112e39"
    ],
    [
      "#41465e",
      "#f3b194",
      "#ff996b",
      "#ffebbe",
      "#e4afa2",
      "#503f59",
      "#161728"
    ],
    [
      "#070f20",
      "#627e98",
      "#92b6d5",
      "#fff9df",
      "#869fb2",
      "#263b51",
      "#050e19"
    ]
  ][phase];
  let seed = 867;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const W = 1800, H = 530;
  function wash(a, b, start, end) {
    const g = ctx.createLinearGradient(0, start, 0, end);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  ctx.fillStyle = wash(top, horizon, 0, 345);
  ctx.fillRect(0, 0, W, H);
  const x = 1200, y = [176, 202, 139][phase];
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
      const sx = random() * W, sy = random() * 263;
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
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(x, y, phase === 2 ? 32 : 48, 0, Math.PI * 2);
  ctx.fill();
  function ridge(profile, color, fade, rough, trees = 0) {
    let heights = [];
    function split(a, b, ya, yb, amp) {
      if (b - a <= 1) {
        heights[a] = ya;
        return;
      }
      const m = a + b >> 1, ym = (ya + yb) / 2 + (random() - 0.5) * amp;
      split(a, m, ya, ym, amp * 0.61);
      split(m, b, ym, yb, amp * 0.61);
    }
    for (let i = 1; i < profile.length; i++) {
      split(
        profile[i - 1][0],
        profile[i][0],
        profile[i - 1][1],
        profile[i][1],
        rough
      );
    }
    ctx.fillStyle = wash(
      color,
      fade,
      Math.min(...heights),
      Math.max(...heights) + 75
    );
    ctx.beginPath();
    ctx.moveTo(0, H);
    heights.forEach((h, i) => ctx.lineTo(i, h));
    ctx.lineTo(W, H);
    ctx.fill();
    if (!trees) return;
    for (let i = 0; i < W; i += 2 + Math.floor(random() * 4)) {
      const h = (0.12 + random() ** 2) * trees * (0.18 + Math.min(1, Math.abs(i - 1120) / 560));
      ctx.beginPath();
      ctx.moveTo(i, heights[i] - h);
      for (const side of [1, -1]) {
        for (let j = 1; j <= 15; j++) {
          const k = side === 1 ? j : 16 - j;
          ctx.lineTo(
            i + side * (0.045 + random() * 0.14) * h * k / 15,
            heights[i] - h + h * k / 15 + 2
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
      [1800, 199]
    ],
    rock + "72",
    mist,
    43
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
      [1800, 111]
    ],
    rock + "bb",
    mist,
    40
  );
  ridge(
    [
      [0, 70],
      [540, 190],
      [730, 290],
      [896, 307],
      [1280, 378],
      [1580, 247],
      [1800, 180]
    ],
    rock,
    mist,
    29,
    13
  );
  ridge(
    [
      [0, 290],
      [850, 420],
      [1050, 394],
      [1310, 359],
      [1460, 299],
      [1640, 285],
      [1800, 180]
    ],
    forest,
    mist,
    23,
    26
  );
  ridge(
    [
      [0, 124],
      [340, 208],
      [670, 353],
      [900, 395],
      [1200, 467],
      [1540, 396],
      [1800, 340]
    ],
    forest,
    rock,
    16,
    48
  );
  ridge(
    [
      [0, 282],
      [340, 377],
      [720, 455],
      [1070, 550],
      [1330, 500],
      [1670, 400],
      [1800, 334]
    ],
    forest,
    forest,
    21,
    100
  );
  const pixels = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (random() - 0.5) * 13;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  ctx.putImageData(pixels, 0, 0);
}
var cycles = [
  { id: "hour", radius: 40, color: "#edf5ff" },
  { id: "minute", radius: 23, color: "#acccdf" },
  { id: "second", radius: 12, color: "#ff6570" }
];
function timeCycles() {
  return `<svg viewBox="-80 -80 160 160" aria-hidden="true" fill="none" stroke-width="2" stroke-linecap="round">
 ${cycles.map(
    ({ id, radius, color }) => `<g id="${id}" stroke="${color}">
  <circle r="${radius}" opacity=".87"/>
  <line stroke-width="2.2"/>
 </g>`
  ).join("")}
 ${cycles.map(({ id, color }, k) => `<circle id="${id}-tip" r="${4.8 - k * 0.5}" fill="${color}" stroke="none"/>`).join("")}
 </svg>`;
}
function positionCycles(time, hours, minutes, seconds) {
  const turns = [hours / 12, minutes / 60, seconds / 60];
  const z = { re: 0, im: 0 };
  cycles.forEach(({ id, radius }, k) => {
    const group = time.querySelector("#" + id);
    if (k > 0) group.setAttribute("transform", `translate(${z.re} ${-z.im})`);
    const theta = Math.PI / 2 - 2 * Math.PI * turns[k];
    const re = radius * Math.cos(theta), im = radius * Math.sin(theta);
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
var reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function localClock(time) {
  if (!time) return;
  const now = /* @__PURE__ */ new Date();
  const value = now.toTimeString().slice(0, 5);
  const seconds = now.getSeconds() + (reduceMotion.matches ? 0 : now.getMilliseconds() / 1e3);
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
    month: "long"
  });
  drawScene(time, now.getHours());
}

// src/chart.js
function focusWeek(today, activeDay, amount, describe, format2, shortDate2) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i - 6);
    return d;
  });
  const total = days.reduce((sum, d) => sum + amount(d), 0);
  const scale = 65 / Math.max(60, ...days.map(amount));
  const columns = days.map((d, i) => {
    const h = amount(d) * scale;
    const label = i === 6 ? "Hoy" : format2(d, { weekday: "short" }).slice(0, 3);
    let edges = "";
    for (let y = 0; y < h - 4; y += 10)
      edges += '<path opacity=".68" d="M3 ' + (80 - y) + 'l19 9 19-9"/>';
    return `<button aria-label="${describe(d)}" aria-pressed="${i === activeDay}" data-action="bar" data-index="${i}">
  <svg aria-hidden="true" viewBox="0 0 44 94" stroke="currentColor" stroke-width="1" stroke-linejoin="round" fill="none">
  <path d="M3 80v-${h}l19 9v${h}Z" fill="currentColor" fill-opacity=".17"/>
  <path d="M22 89v-${h}l19 -9v${h}Z" fill="currentColor" fill-opacity=".05"/>
  ${edges}<path d="M3 ${80 - h}l19 -9 19 9-19 9Z" fill="currentColor" fill-opacity=".42"/></svg>
  <span>${label}</span></button>`;
  }).join("");
  return `<div class="stats"><div>Enfoque \xB7 7 d\xEDas</div><strong>${Math.floor(total / 60)} h ${total % 60} min</strong>
 <output>${shortDate2(days[activeDay])} \xB7 ${amount(days[activeDay])} min</output></div><div class="towers">${columns}</div>`;
}

// src/timer.js
function updateCube(root, lengthMin, remaining) {
  const cube = root.querySelector("#focusCube");
  const turns = Math.ceil(5 * remaining / (lengthMin * 60));
  if (cube.dataset.turns === String(turns)) return;
  cube.dataset.turns = turns;
  const colors = [
    ["var(--red)", "var(--violet)"],
    ["var(--ice)", "var(--gold)"],
    ["var(--peach)", "var(--sea)"]
  ];
  const moves = [
    [1, 1],
    [0, 1],
    [2, 1],
    [1, -1],
    [2, -1]
  ];
  const faces = [
    [1, "matrix(1 .473684 -1 .473684 32 2)", (u, v) => [u, 1, v]],
    [2, "matrix(1 .473684 0 1.08 2 16.21052)", (u, v) => [u, -v, 1]],
    [0, "matrix(1 -.473684 0 1.08 32 30.42104)", (u, v) => [1, -v, -u]]
  ];
  const tiles = [];
  for (const [axis, transform, point] of faces) {
    tiles.push(`<g transform="${transform}">`);
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const pos = point(col - 1, row - 1), normal = [0, 0, 0];
        normal[axis] = 1;
        for (let i = turns - 1; i >= 0; i--) {
          const [a, side] = moves[i];
          if (pos[a] !== side) continue;
          const b = (a + 1) % 3, c = (a + 2) % 3;
          for (const v of [pos, normal]) [v[b], v[c]] = [v[c], -v[b]];
        }
        const face = normal.findIndex((n) => n !== 0);
        const color = colors[face][normal[face] > 0 ? 1 : 0];
        tiles.push(
          `<rect x="${col * 10}" y="${row * 10}" width="10" height="10" fill="${color}" fill-opacity="${axis === 1 ? 0.44 : axis === 2 ? 0.33 : 0.24}" stroke="${color}" stroke-opacity=".8" stroke-width=".95"/>`
        );
      }
    tiles.push(
      `<path fill="none" stroke="${colors[axis][1]}" stroke-width="1.3" d="M0 0H30V30H0Z"/></g>`
    );
  }
  cube.innerHTML = "<title>El cubo se resuelve al completar la sesi\xF3n</title>" + tiles.join("");
}
function timerUI() {
  return `<section><h2><svg id="focusCube" width="40" height="40" viewBox="0 0 64 66" aria-hidden="true"></svg>Focus<button id="expand" aria-label="Alternar concentraci\xF3n" data-action="zoom">${icons_default.Maximize2}</button></h2>
 <div class="dial">
 <svg aria-hidden="true" viewBox="0 0 160 160" fill="none" stroke="currentColor">
 <circle cx="80" cy="80" r="76" stroke-width="5" pathLength="120" stroke-dasharray=".32 1.68"/>
 <circle cx="80" cy="80" r="68" stroke-width="2"/>
 <circle id="arc" cx="80" cy="80" r="68" transform="rotate(-90 80 80)" stroke-width="2" pathLength="100" stroke-linecap="round"/>
 </svg>
 <output id="clock" role="timer" aria-label="Tiempo restante"></output><small id="phase"></small></div>
 <div class="presets">${[15, 25, 50].map((m) => `<button data-min="${m}" data-action="preset">${m} min</button>`).join("")}</div>
 <div class="timer-actions"><button id="play" data-action="play"></button><button aria-label="Reiniciar temporizador" data-action="reset">${icons_default.RotateCcw}</button></div></section>`;
}
function tick(root, { lengthMin, remaining, until }) {
  const clock = root.querySelector("#clock");
  if (!clock) return;
  const display = [Math.floor(remaining / 60), remaining % 60].map((x) => String(x).padStart(2, "0")).join(":");
  if (clock.textContent === display && clock.dataset.running === String(until))
    return;
  updateCube(root, lengthMin, remaining);
  clock.dataset.running = until;
  clock.textContent = display;
  clock.parentNode.classList.toggle("running", Boolean(until));
  root.querySelector("#arc").setAttribute(
    "stroke-dasharray",
    100 * remaining / (lengthMin * 60) + " 100"
  );
  root.querySelector("#phase").textContent = until ? "En curso" : !remaining ? "Completado" : remaining === lengthMin * 60 ? "Concentraci\xF3n" : "En pausa";
  root.querySelector("#play").innerHTML = until ? icons_default.Pause + "Pausar" : icons_default.Play + (remaining && remaining < lengthMin * 60 ? "Seguir" : "Iniciar");
  root.querySelectorAll("[data-min]").forEach(
    (el) => el.setAttribute("aria-pressed", +el.dataset.min === lengthMin)
  );
}

// src/view.js
var format = (d, opts) => d.toLocaleDateString("es-ES", opts);
var shortDate = (d) => format(d, { day: "numeric", month: "short" });
var pretty = (d) => format(d, { weekday: "long", day: "numeric", month: "long" });
var shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
var groups = {
  inbox: ["Bandeja", "FileText"],
  projects: ["Proyectos", "PanelsTopLeft"],
  areas: ["\xC1reas", "Layers"],
  resources: ["Recursos", "Library"],
  courses: ["Universidad", "BookOpen"],
  archive: ["Archivo", "Archive"]
};
var types = {
  created: ["Check", "Tarea a\xF1adida", "red"],
  note: ["NotebookPen", "Nota editada", "sea"],
  done: ["CircleCheck", "Tarea completada", "red"],
  undo: ["CircleDashed", "Tarea reabierta", "red"],
  read: ["BookOpen", "Lectura", "sea"],
  focus: ["Timer", "Focus completado", "gold"],
  project: ["PanelsTopLeft", "Proyecto actualizado", "violet"]
};
var esc = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
function taskProgress(note) {
  const total = note.tasks.length;
  if (!total) return "";
  const pct = Math.round(
    100 * note.tasks.filter((t) => t.done).length / total
  );
  return `<span class="progress"><i style="--amount:${pct}%"></i>${pct}%</span>`;
}
function card(note, i) {
  const project = note.category === "projects", tone = (project ? 3 : 1) + i % 2;
  const art = i % 2 ? booksArt : networkArt;
  return `<button data-open="${note.index}" title="${esc(note.path)}" class="card ${project ? "project" : "reading"} tone${tone}">
 ${project ? `<svg class="drawing" aria-hidden="true" viewBox="0 0 155 108" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.25">${art}</svg>` : ""}
 <span class="symbol">${icons_default[["", "GitFork", "Database", "Network", "Library"][tone]]}</span>
 <span class="words"><b>${esc(note.name)}</b><small>${esc(note.path.split("/").at(-2))}</small>${project ? taskProgress(note) : ""}</span>
 ${project ? "" : icons_default.ArrowUpRight}</button>`;
}
function shell() {
  return `<div class="atlas">
 <nav id="tree"><strong>${mark}Ponki Atlas</strong><button class="active" data-action="home">${icons_default.House}Inicio</button>
 <small>Second Brain</small><div id="groups"></div><section id="calendar"></section>
 <section id="recent"><h2>Actividad reciente<button data-action="history">Ver todo</button></h2><div id="recentList"></div></section></nav>
 <div class="shade" data-action="panel"></div>
 <main><header><button data-action="panel" aria-label="Alternar explorador">${icons_default.PanelLeft}</button><button data-action="home">Second Brain</button>\u203A Inicio<button id="mode" data-action="theme" aria-label="Alternar tema del panel"></button></header>
 <article><div class="layout"><div class="desk">
 <div class="overview"><canvas id="valley" aria-hidden="true" width="1800" height="530"></canvas><div id="local">
 ${timeCycles()}<div><h1><span class="sr">Inicio \xB7 Hora local </span><time class="readout"></time></h1><p class="date"></p></div></div></div>
 <section><h2>Hoy <small id="count"></small><button id="shape" aria-label="Cambiar forma de casillas" data-action="shape"></button></h2>
 <div id="tasks"></div><button class="action" id="startDay" data-action="startDay">Abrir diario de hoy</button><form id="quick"><input type="text" aria-label="Nueva tarea" placeholder="A\xF1adir al diario de hoy" required><button class="action">A\xF1adir</button></form></section>
 <div id="next"></div><div id="week"></div>
 <h2 class="collection">Proyectos activos<button data-base="projects">Abrir base ${icons_default.ArrowUpRight}</button></h2><div class="cols" id="projects"></div>
 <h2 class="collection">Seguir leyendo<button data-base="resources">Abrir base ${icons_default.ArrowUpRight}</button></h2><div class="cols" id="reading"></div></div>
 <aside>${timerUI()}
 <section><h2>${icons_default.CalendarDays}Actividad</h2><span id="detail"></span>
 <div class="heat" role="group" aria-label="Minutos de enfoque de las \xFAltimas 17 semanas"></div><div class="legend"></div></section>
 <section id="journal"><h2>${icons_default.NotebookPen}Nota diaria<button data-action="today">Hoy</button></h2>
 <small id="noteDate"></small><div id="appointments"></div>
 <div class="actions"><button class="action" id="openDay" data-action="openDay">Abrir nota</button></div>
 <p id="journalHint" class="quiet"></p>
 </section></aside></div></article></main>
 <dialog id="logbook"><h2>Historial de actividad<button aria-label="Cerrar" data-action="close">${icons_default.X}</button></h2><div class="entries"></div></dialog></div>`;
}
function mount(host, plugin) {
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = "<style>" + dashboard_default + "</style>" + shell();
  const q = (s) => shadow.querySelector(s);
  const root = q(".atlas"), win = host.ownerDocument.defaultView;
  const state = plugin.state;
  let today = shift(/* @__PURE__ */ new Date(), 0), chosen = today, month = new Date(today.getFullYear(), today.getMonth(), 1);
  let notes = [], timeline = [], tasks = [], activeDay = 6;
  const events = /* @__PURE__ */ new Map(), daily = /* @__PURE__ */ new Map();
  const amount = (d) => state.totals[dayKey(d)] || 0;
  const describe = (d) => shortDate(d) + " \xB7 " + amount(d) + " min de enfoque";
  function theme(light) {
    root.classList.toggle("light", light);
    q("#mode").innerHTML = light ? icons_default.Moon : icons_default.Sun;
  }
  function shape() {
    root.classList.toggle("square", state.square);
    q("#shape").innerHTML = state.square ? icons_default.Circle : icons_default.Square;
  }
  function calendar() {
    const offset = (month.getDay() + 6) % 7;
    const count = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0
    ).getDate();
    q("#calendar").innerHTML = `<div class="month"><span>${format(month, { month: "long", year: "numeric" })}</span>
  <button aria-label="Mes anterior" data-step="-1">${icons_default.ChevronLeft}</button><button aria-label="Mes siguiente" data-step="1">${icons_default.ChevronRight}</button></div>
  <div class="dates">${[..."LMXJVSD"].map((l) => "<span>" + l + "</span>").join("")}${"<i></i>".repeat(offset)}
  ${Array.from({ length: count }, (_, i) => {
      const d = shift(month, i), key = dayKey(d), items = events.get(key) || [];
      const kinds = new Set(items.map((e) => e.kind));
      if (daily.has(key)) kinds.add("note-dot");
      const title = [
        pretty(d),
        ...items.map((item) => item.text),
        ...daily.has(key) ? ["Nota diaria"] : []
      ].join(" \xB7 ");
      return `<button data-day="${key}" class="${key === dayKey(chosen) ? "picked" : ""} ${key === dayKey(today) ? "current" : ""}" title="${esc(title)}" aria-label="${esc(title)}">${i + 1}<i class="dots">${[...kinds].map((k) => `<i class="${k}"></i>`).join("")}</i></button>`;
    }).join(
      ""
    )}</div><div class="keys"><span><i class="due"></i>Entrega</span><span><i class="exam"></i>Examen</span><span><i class="note-dot"></i>Nota</span></div>`;
  }
  function journal2() {
    const key = dayKey(chosen);
    q("#noteDate").textContent = pretty(chosen);
    q("#appointments").innerHTML = (events.get(key) || []).map(
      (e) => `<button data-open="${e.index}" class="${e.kind}">${esc(e.text)}</button>`
    ).join("");
    const exists = daily.has(key), isToday = key === dayKey(today);
    q("#openDay").hidden = !exists && (!isToday || !native);
    q("#openDay").textContent = exists ? "Abrir nota" : "Crear con Notas diarias";
    q("#journalHint").textContent = exists ? "" : !native ? "Activa Notas diarias para crear el diario." : isToday ? "Obsidian aplicar\xE1 tu plantilla si tienes una." : "No hay nota para esta fecha.";
    const hasToday = daily.has(dayKey(today));
    q("#quick").hidden = !hasToday;
    q("#startDay").hidden = hasToday || !native;
    q("#detail").textContent = describe(chosen);
  }
  function week() {
    q("#week").innerHTML = focusWeek(
      today,
      activeDay,
      amount,
      describe,
      format,
      shortDate
    );
  }
  function activity() {
    const start = shift(today, -112 - (today.getDay() + 6) % 7);
    q(".heat").innerHTML = Array.from({ length: 119 }, (_, i) => {
      const d = shift(start, i), key = dayKey(d);
      return `<button style="--intensity:${Math.min(100, amount(d))}%" class="${key === dayKey(chosen) ? "chosen" : ""}" data-day="${key}" aria-label="${describe(d)}" ${d > today ? "disabled" : ""}></button>`;
    }).join("");
    q(".legend").innerHTML = `<span>${shortDate(start)} \u2013 ${shortDate(today)}</span>Menos ${[0, 25, 50, 75, 100].map((n) => `<i style="--intensity:${n}%"></i>`).join("")} M\xE1s`;
  }
  function closeNav() {
    if (host.clientWidth <= 1080) root.classList.add("hide");
  }
  function pick(d) {
    chosen = d;
    month = new Date(d.getFullYear(), d.getMonth(), 1);
    calendar();
    journal2();
    activity();
    closeNav();
    q("#journal").scrollIntoView({ block: "nearest" });
  }
  function feed(full = false) {
    const box = q(full ? ".entries" : "#recentList");
    box.replaceChildren();
    for (const item of full ? timeline : timeline.slice(0, 4)) {
      const [icon, title, tone] = types[item.kind];
      const row = host.ownerDocument.createElement("button");
      row.className = "event";
      row.style.setProperty("--event", "var(--" + tone + ")");
      row.innerHTML = icons_default[icon] + "<b></b><time></time><span></span>";
      row.querySelector("b").textContent = title;
      row.querySelector("span").textContent = item.path?.split("/").pop().replace(/\.md$/, "") || item.minutes + " min";
      const d = new Date(item.at), age = Math.max(0, Math.floor((Date.now() - item.at) / 6e4));
      row.querySelector("time").textContent = full ? shortDate(d) + " \xB7 " + d.toTimeString().slice(0, 5) : age < 1 ? "Ahora" : age < 60 ? age + " min" : age < 1440 ? Math.floor(age / 60) + " h" : shortDate(d);
      row.onclick = () => {
        if (full) q("dialog").close();
        closeNav();
        if (item.path) plugin.show(item.path).catch(fail);
        else q("#play").focus();
      };
      box.append(row);
    }
    if (full && !timeline.length) box.textContent = "Todav\xEDa no hay actividad.";
  }
  let native = false;
  function update(records, enabled) {
    native = enabled;
    notes = records.map((r, index) => ({ ...r, index }));
    const expanded = new Set(
      Array.from(
        shadow.querySelectorAll("details[open]"),
        (el) => el.dataset.folder
      )
    );
    q("#groups").innerHTML = Object.entries(groups).map(([key, [title, icon]]) => {
      const files = notes.filter((n) => n.category === key);
      return `<details data-folder="${key}" ${expanded.has(key) ? "open" : ""}><summary>${icons_default[icon]}${title}${icons_default.ChevronRight}</summary>${files.map((n) => `<button data-open="${n.index}" title="${esc(n.path)}">${esc(n.name)}</button>`).join("") || "<small>Sin notas</small>"}</details>`;
    }).join("");
    const now = dayKey(today);
    const completed = new Set(
      state.history.filter((e) => e.kind === "done" && dayKey(new Date(e.at)) === now).map((e) => e.path + "#" + e.line)
    );
    tasks = [];
    events.clear();
    daily.clear();
    function add(date, kind, index, label) {
      if (!events.has(date)) events.set(date, []);
      events.get(date).push({
        kind,
        index,
        text: (kind === "due" ? "Entrega" : "Examen") + " \xB7 " + label
      });
    }
    for (const n of notes) {
      if (n.day) daily.set(n.day, n);
      if (!n.active || n.category === "archive") continue;
      for (const e of n.events) add(e.date, e.kind, n.index, n.name);
      for (const t of n.tasks) {
        if (t.date && dayFromKey(t.date) && !t.done)
          add(t.date, "due", n.index, t.label);
        if (showToday(t, n.day, now, completed)) tasks.push(t);
      }
    }
    tasks.sort((a, b) => (a.date || now).localeCompare(b.date || now));
    q("#count").textContent = tasks.length ? tasks.filter((t) => t.done).length + " de " + tasks.length : "";
    q("#tasks").innerHTML = tasks.map(
      (t, i) => `<label title="${esc(t.path)}"><input type="checkbox" data-task="${i}" ${t.done ? "checked" : ""}><span>${esc(t.label)}</span></label>`
    ).join("") || '<p class="quiet">Sin tareas pendientes.</p>';
    const projects = notes.filter((n) => n.category === "projects" && n.active);
    const reading = notes.filter(
      (n) => ["courses", "resources", "areas"].includes(n.category)
    );
    const lastRead = state.history.filter((e) => e.kind === "read").map((e) => e.path);
    const rank = (n) => lastRead.includes(n.path) ? lastRead.indexOf(n.path) : Infinity;
    reading.sort((a, b) => rank(a) - rank(b));
    q("#projects").innerHTML = projects.slice(0, 4).map(card).join("") || '<p class="quiet">A\xF1ade una nota a 01 Projects para empezar.</p>';
    q("#reading").innerHTML = reading.slice(0, 4).map(card).join("") || '<p class="quiet">Aqu\xED aparecer\xE1n tus recursos y apuntes de Universidad.</p>';
    const upcoming = [...events].filter(([day]) => day >= now).sort(([a], [b]) => a.localeCompare(b))[0];
    const suggestion = upcoming?.[1][0] || reading[0];
    q("#next").innerHTML = suggestion ? `<button class="suggestion" data-open="${suggestion.index}">${icons_default.Lightbulb}<span><b>${esc(suggestion.text || suggestion.name)}</b><small>${upcoming ? "Pr\xF3xima fecha \xB7 " + pretty(dayFromKey(upcoming[0])) : "Retoma esta lectura"}</small></span>${icons_default.ArrowUpRight}</button>` : "";
    const lastEvent = /* @__PURE__ */ new Map();
    for (const e of state.history)
      if (e.path && !lastEvent.has(e.path)) lastEvent.set(e.path, e.at);
    timeline = [
      ...state.history,
      ...notes.filter(
        (n) => n.category !== "archive" && Math.abs((lastEvent.get(n.path) ?? 0) - n.modified) >= 3e3
      ).map((n) => ({
        at: n.modified,
        path: n.path,
        kind: n.category === "projects" ? "project" : "note"
      }))
    ].sort((a, b) => b.at - a.at);
    calendar();
    journal2();
    week();
    activity();
    feed();
  }
  function fail(error) {
    new import_obsidian.Notice(error.message || "No se pudo completar la operaci\xF3n.");
  }
  const refreshTimer = () => tick(root, state.timer);
  function zoom() {
    const enabled = root.classList.toggle("zen");
    q("#expand").innerHTML = enabled ? icons_default.Minimize2 : icons_default.Maximize2;
    q("main").scrollTop = 0;
  }
  q("#quick").onsubmit = async (e) => {
    e.preventDefault();
    const control = q("#quick input");
    if (!control.value.trim() || control.disabled) return;
    control.disabled = true;
    try {
      await plugin.addTask(control.value);
      control.value = "";
    } catch (error) {
      fail(error);
    } finally {
      control.disabled = false;
    }
  };
  root.onchange = async (e) => {
    const input = e.target;
    if (input.dataset.task === void 0) return;
    input.disabled = true;
    try {
      await plugin.toggle(tasks[input.dataset.task]);
    } catch (error) {
      input.checked = !input.checked;
      input.disabled = false;
      fail(error);
      plugin.refresh();
    }
  };
  root.onclick = (e) => {
    const el = e.target.closest("button,[data-action]");
    if (!el) return;
    const d = el.dataset;
    if (d.open !== void 0) {
      closeNav();
      plugin.show(notes[d.open].path).catch(fail);
      return;
    }
    if (d.base) {
      plugin.openBase(d.base).catch(fail);
      return;
    }
    if (d.day) return pick(dayFromKey(d.day));
    if (d.step) {
      month.setMonth(month.getMonth() + Number(d.step));
      calendar();
      return;
    }
    switch (d.action) {
      case "panel":
        root.classList.toggle("hide");
        break;
      case "home":
        closeNav();
        q("main").scrollTop = 0;
        break;
      case "theme":
        theme(!root.classList.contains("light"));
        break;
      case "shape":
        state.square = !state.square;
        shape();
        plugin.save();
        break;
      case "history":
        feed(true);
        q("dialog").showModal();
        break;
      case "close":
        q("dialog").close();
        break;
      case "bar":
        activeDay = Number(d.index);
        week();
        break;
      case "zoom":
        zoom();
        break;
      case "preset":
        plugin.timer(Number(d.min));
        break;
      case "reset":
        plugin.timer(state.timer.lengthMin);
        break;
      case "play":
        plugin.timer("play");
        break;
      case "today":
        pick(today);
        break;
      case "openDay":
      case "startDay":
        plugin.openDay(dayKey(d.action === "startDay" ? today : chosen)).catch(fail);
        break;
    }
  };
  root.onkeydown = (e) => {
    if (e.key === "Escape" && !q("dialog").open) {
      if (root.classList.contains("zen")) zoom();
      else closeNav();
    }
  };
  const heat = q(".heat");
  heat.onmouseover = heat.onfocusin = (e) => {
    if (e.target.dataset.day)
      q("#detail").textContent = describe(dayFromKey(e.target.dataset.day));
  };
  heat.onmouseleave = heat.onfocusout = () => q("#detail").textContent = describe(chosen);
  let compact;
  const observer = new win.ResizeObserver(() => {
    const small = host.clientWidth <= 1080;
    if (small !== compact) root.classList.toggle("hide", small);
    compact = small;
  });
  observer.observe(host);
  function pulse() {
    refreshTimer();
    if (!host.clientWidth || root.classList.contains("zen")) return;
    localClock(q(".overview"));
    const now = shift(/* @__PURE__ */ new Date(), 0);
    if (dayKey(now) !== dayKey(today)) {
      const follow = dayKey(chosen) === dayKey(today);
      today = now;
      if (follow) pick(today);
      plugin.refresh();
    }
  }
  shape();
  pulse();
  const timer = win.setInterval(pulse, 100);
  const recent = win.setInterval(() => {
    if (!q("#recentList").contains(shadow.activeElement)) feed();
  }, 6e4);
  return {
    theme,
    update,
    tick: refreshTimer,
    dispose() {
      observer.disconnect();
      win.clearInterval(timer);
      win.clearInterval(recent);
      host.remove();
    }
  };
}

// src/core.ts
var import_obsidian2 = require("obsidian");

// src/native.ts
var baseFiles = {
  projects: {
    name: "Projects",
    scope: [folders.projects],
    columns: ["estado", "entrega", "examen", "file.tags"]
  },
  resources: {
    name: "Resources",
    scope: [folders.resources, folders.areas, folders.courses],
    columns: ["file.folder", "tipo", "curso", "file.tags"]
  }
};
function baseSpec(key) {
  const { name, scope, columns } = baseFiles[key];
  const label = key === "projects" ? "Proyectos" : "Recursos";
  const order = ["file.name", ...columns, "file.mtime"].map((c) => "      - " + c).join("\n");
  const content = `filters:
  and:
    - 'file.ext == "md"'
    - '!file.path.contains("/Propuestas/")'
    - or:
${scope.map((dir) => `        - 'file.inFolder("${dir}")'`).join("\n")}
properties:
  file.name:
    displayName: Nombre
  file.mtime:
    displayName: Actualizaci\xF3n
  file.folder:
    displayName: Carpeta
  file.tags:
    displayName: Etiquetas
views:
  - type: table
    name: ${label}
    order:
${order}
    sort:
      - property: file.mtime
        direction: DESC
  - type: cards
    name: Tarjetas
    order:
${order}
`;
  return { path: "Atlas/" + name + ".base", content };
}
async function ensureBase(vault, key) {
  const { path, content } = baseSpec(key);
  if (!vault.getFileByPath(path)) await vault.create(path, content);
  return path;
}
function journal(options, fallback, codec2) {
  const folder = options ? (options.folder || "").trim().replace(/^\/+|\/+$/g, "") : fallback;
  const prefix = folder ? folderName(folder) + "/" : "";
  const format2 = options?.format || "YYYY-MM-DD";
  if (!/Y/.test(format2.replace(/\[[^\]]*\]/g, "")) || codec2.format(new Date(2028, 0, 1, 12), format2) === codec2.format(new Date(2028, 0, 2, 12), format2) || codec2.format(new Date(2028, 0, 1, 12), format2) === codec2.format(new Date(2028, 1, 1, 12), format2)) {
    throw Error("El formato del diario debe incluir a\xF1o, mes y d\xEDa.");
  }
  function path(key) {
    const date = dayFromKey(key);
    if (!date) throw Error("Fecha no v\xE1lida.");
    const name = codec2.format(date, format2);
    const result = prefix + name + ".md";
    if (!name || folderName(result) !== result || identify(result) !== key)
      throw Error(
        "Revisa el formato de Notas diarias. Debe identificar una fecha completa."
      );
    return result;
  }
  function identify(file) {
    if (!file.startsWith(prefix) || !file.endsWith(".md")) return "";
    const stem = file.slice(prefix.length, -3);
    if (format2 === "YYYY-MM-DD") return dayFromKey(stem) ? stem : "";
    const date = codec2.parse(stem, format2);
    return date && codec2.format(date, format2) === stem ? dayKey(date) : "";
  }
  return { folder, format: format2, enabled: !!options, path, identify };
}
var landingPath = "Atlas/Inicio.md";
async function prepareLibrary(vault) {
  await ensureBase(vault, "projects");
  await ensureBase(vault, "resources");
  if (!vault.getFileByPath(landingPath)) {
    await vault.create(
      landingPath,
      `## Proyectos

![[Atlas/Projects.base]]

## Recursos

![[Atlas/Resources.base]]
`
    );
  }
}

// src/core.ts
var moment = import_obsidian2.moment;
var codec = {
  format: (date, pattern) => moment(date).format(pattern),
  parse: (value, pattern) => {
    const d = moment(value, pattern, true);
    return d.isValid() ? d.toDate() : null;
  }
};
function core(app) {
  const host = app;
  const enabled = (id) => host.internalPlugins?.getEnabledPluginById?.(id);
  return {
    journal(fallback) {
      const plugin = enabled("daily-notes");
      return journal(plugin ? plugin.options ?? {} : null, fallback, codec);
    },
    checkBases() {
      if (!enabled("bases"))
        throw Error("Activa Bases en Ajustes \u2192 Complementos principales.");
    },
    today() {
      if (!enabled("daily-notes") || !host.commands?.executeCommandById?.("daily-notes"))
        throw Error(
          "Activa Notas diarias en Ajustes \u2192 Complementos principales."
        );
    }
  };
}

// src/main.ts
var TYPE = "ponki-atlas";
var message = (e) => new import_obsidian3.Notice(
  e instanceof Error ? e.message : "No se pudo completar la operaci\xF3n."
);
var Atlas = class extends import_obsidian3.Plugin {
  constructor() {
    super(...arguments);
    __publicField(this, "state", defaults());
    __publicField(this, "saving", Promise.resolve());
    __publicField(this, "refreshId", 0);
  }
  async onload() {
    const data = await this.loadData();
    this.state = readState(data);
    this.registerView(TYPE, (leaf) => new Home(leaf, this));
    this.addRibbonIcon("orbit", "Abrir Ponki Atlas", () => this.open());
    this.addCommand({
      id: "home",
      name: "Abrir Inicio",
      callback: () => this.open()
    });
    this.addCommand({
      id: "setup",
      name: "Crear carpetas PARA que falten",
      callback: () => this.setup().catch(message)
    });
    for (const [id, name] of [
      ["projects", "Proyectos"],
      ["resources", "Recursos"]
    ]) {
      this.addCommand({
        id: "open-" + id,
        name: "Abrir base de " + name,
        callback: () => this.openBase(id).catch(message)
      });
    }
    this.addCommand({
      id: "native",
      name: "Preparar PARA y Bases",
      callback: () => this.setup(true).catch(message)
    });
    this.addSettingTab(new Preferences(this));
    this.registerInterval(window.setInterval(() => this.checkTimer(), 500));
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => this.changed(file))
    );
    this.registerEvent(
      this.app.metadataCache.on("resolved", () => this.refresh())
    );
    this.registerEvent(this.app.vault.on("delete", () => this.refresh()));
    this.registerEvent(
      this.app.vault.on("rename", (file, old) => {
        for (const item of this.state.history) {
          if (item.path === old || item.path?.startsWith(old + "/"))
            item.path = file.path + item.path.slice(old.length);
        }
        this.save();
        this.refresh();
      })
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (leaf) => {
        if (leaf?.view instanceof Home) this.refresh();
      })
    );
    this.registerEvent(
      this.app.workspace.on(
        "css-change",
        () => this.views().forEach((v) => v.theme())
      )
    );
    this.register(() => window.clearTimeout(this.refreshId));
  }
  views() {
    return this.app.workspace.getLeavesOfType(TYPE).map((l) => l.view).filter((v) => v instanceof Home);
  }
  async open() {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType(TYPE)[0];
    if (!leaf) {
      leaf = ws.getLeaf("tab");
      await leaf.setViewState({ type: TYPE, active: true });
    }
    await ws.revealLeaf(leaf);
  }
  journal() {
    return core(this.app).journal(this.state.daily);
  }
  async openBase(key) {
    core(this.app).checkBases();
    await this.ensureDir("Atlas");
    const path = await ensureBase(this.app.vault, key);
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw Error("No se encontr\xF3 la base.");
    await this.app.workspace.getLeaf("tab").openFile(file);
  }
  async setup(withBases = false) {
    const daily = this.journal();
    for (const dir of [
      ...Object.values(folders).filter(
        (d) => d !== folders.daily && d !== folders.courses
      ),
      daily.folder
    ])
      if (dir) await this.ensureDir(dir);
    if (withBases) {
      await this.ensureDir("Atlas");
      await prepareLibrary(this.app.vault);
      new import_obsidian3.Notice("Carpetas y bases de Atlas listas.");
      return;
    }
    new import_obsidian3.Notice("Carpetas de Atlas listas.");
  }
  async ensureDir(dir) {
    if (this.app.vault.getFileByPath(dir))
      throw Error("Ya hay un archivo en " + dir);
    if (!this.app.vault.getAbstractFileByPath(dir))
      await this.app.vault.createFolder(dir);
  }
  save() {
    this.saving = this.saving.then(() => this.saveData(this.state)).catch(() => {
      new import_obsidian3.Notice("No se pudo guardar el estado de Atlas.");
    });
  }
  log(item) {
    this.state.history.unshift(item);
    this.save();
    this.refresh();
  }
  checkTimer() {
    const timer = this.state.timer;
    const finished = advance(timer, Date.now());
    if (finished) {
      const key = dayKey(new Date(finished));
      this.state.totals[key] = (this.state.totals[key] || 0) + timer.lengthMin;
      this.log({ at: finished, kind: "focus", minutes: timer.lengthMin });
      new import_obsidian3.Notice("Sesi\xF3n de concentraci\xF3n completada.");
    }
  }
  timer(action) {
    this.checkTimer();
    const t = this.state.timer;
    if (action === "play") {
      if (t.until) t.until = 0;
      else {
        if (!t.remaining) t.remaining = t.lengthMin * 60;
        t.until = Date.now() + t.remaining * 1e3;
      }
    } else if ([15, 25, 50].includes(action))
      this.state.timer = freshTimer(action);
    this.save();
    this.views().forEach((v) => v.ui?.tick());
  }
  changed(file) {
    if (file.extension === "md") this.refresh();
  }
  refresh() {
    window.clearTimeout(this.refreshId);
    this.refreshId = window.setTimeout(
      () => this.views().forEach((v) => v.reload()),
      200
    );
  }
  async openDay(key) {
    const daily = this.journal();
    const path = daily.path(key);
    if (this.app.vault.getFileByPath(path)) return this.show(path);
    if (key !== dayKey(/* @__PURE__ */ new Date()))
      throw Error("No existe una nota para esa fecha.");
    const previous = this.state.daily + "/" + key + ".md";
    if (previous !== path && this.app.vault.getFileByPath(previous)) {
      new import_obsidian3.Notice(
        "Ya existe el diario anterior. Revisa la carpeta en Notas diarias antes de crear otra copia."
      );
      return this.show(previous);
    }
    core(this.app).today();
  }
  async addTask(text) {
    const path = this.journal().path(dayKey(/* @__PURE__ */ new Date()));
    const value = text.trim().replace(/[\r\n]+/g, " ");
    if (!value) return;
    const file = this.app.vault.getFileByPath(path);
    if (!file)
      throw Error(
        "Abre primero el diario de hoy para que Obsidian aplique la plantilla."
      );
    await this.app.vault.process(
      file,
      (old) => old + (old.endsWith("\n") ? "" : "\n") + "- [ ] " + value + "\n"
    );
    this.log({ at: Date.now(), kind: "created", path });
  }
  async toggle(task) {
    const file = this.app.vault.getFileByPath(task.path);
    if (!file || !file.path.startsWith(folders.projects + "/") && file.path !== this.journal().path(dayKey(/* @__PURE__ */ new Date())) || file.path.startsWith("Universidad/"))
      throw Error("Tarea fuera del \xE1mbito editable.");
    await this.app.vault.process(
      file,
      (text) => toggleSource(text, task, file.stat.mtime)
    );
    this.log({
      at: Date.now(),
      kind: task.done ? "undo" : "done",
      path: file.path,
      line: task.line
    });
  }
  async show(path) {
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw Error("La nota ya no est\xE1 disponible.");
    await this.app.workspace.getLeaf("tab").openFile(file);
    this.log({ at: Date.now(), kind: "read", path });
  }
};
var Home = class extends import_obsidian3.ItemView {
  constructor(leaf, atlas) {
    super(leaf);
    __publicField(this, "atlas", atlas);
    __publicField(this, "ui");
    __publicField(this, "version", 0);
    __publicField(this, "cache", /* @__PURE__ */ new Map());
  }
  getViewType() {
    return TYPE;
  }
  getDisplayText() {
    return "Ponki Atlas";
  }
  getIcon() {
    return "orbit";
  }
  theme() {
    this.ui?.theme(
      this.contentEl.ownerDocument.body.classList.contains("theme-light")
    );
  }
  async onOpen() {
    const host = this.contentEl.createDiv({ cls: "ponki-atlas-host" });
    this.ui = mount(host, this.atlas);
    this.theme();
    this.reload();
  }
  async onClose() {
    this.version++;
    this.ui?.dispose();
    this.ui = void 0;
    this.cache.clear();
    this.contentEl.empty();
  }
  async note(file, category, day) {
    const path = file.path, modified = file.stat.mtime;
    const metadata = this.app.metadataCache.getFileCache(file);
    const existing = this.cache.get(file);
    if (existing && existing.metadata === metadata && existing.record.modified === modified && existing.record.path === path && existing.record.category === category && existing.record.day === day)
      return existing.record;
    const fm = metadata?.frontmatter ?? {};
    const record = {
      path,
      name: file.basename,
      category,
      day,
      modified,
      events: eventFields(fm),
      tasks: [],
      active: !["archived", "completed", "archivado", "completado"].includes(
        fm.estado ?? fm.status
      )
    };
    const items = metadata?.listItems?.filter((x) => x.task !== void 0);
    if (items?.length && (category === "projects" || day)) {
      const lines = (await this.app.vault.cachedRead(file)).split(/\r?\n/);
      for (const item of items) {
        const n = item.position.start.line;
        const task = parseTask(path, n, lines[n] || "", modified);
        if (task) record.tasks.push(task);
      }
    }
    this.cache.set(file, { metadata, record });
    return record;
  }
  async reload() {
    const version = ++this.version;
    const records = [];
    const visible = /* @__PURE__ */ new Set();
    try {
      let daily;
      try {
        daily = this.atlas.journal();
      } catch (e) {
        message(e);
      }
      for (const file of this.app.vault.getMarkdownFiles()) {
        const day = daily?.identify(file.path) ?? "";
        const category = day ? "daily" : Object.entries(folders).find(
          ([k, dir]) => k !== "daily" && file.path.startsWith(dir + "/")
        )?.[0];
        if (!category || category === "templates" || file.path.includes("/Propuestas/"))
          continue;
        visible.add(file);
        records.push(await this.note(file, category, day));
        if (version !== this.version) return;
      }
      for (const f of this.cache.keys())
        if (!visible.has(f)) this.cache.delete(f);
      if (this.version === version)
        this.ui?.update(
          records.sort((a, b) => b.modified - a.modified),
          daily?.enabled ?? false
        );
    } catch (e) {
      if (version === this.version) message(e);
    }
  }
};
var Preferences = class extends import_obsidian3.PluginSettingTab {
  constructor(atlas) {
    super(atlas.app, atlas);
    __publicField(this, "atlas", atlas);
  }
  display() {
    this.containerEl.empty();
    const atlas = this.atlas;
    let journal2;
    try {
      journal2 = atlas.journal();
    } catch (e) {
      message(e);
      return;
    }
    if (journal2.enabled) {
      new import_obsidian3.Setting(this.containerEl).setName("Notas diarias de Obsidian").setDesc(
        "Carpeta: " + (journal2.folder || "ra\xEDz de la b\xF3veda") + " \xB7 " + journal2.format + ". Ajusta estos valores en Notas diarias."
      );
      return;
    }
    let path = atlas.state.daily;
    new import_obsidian3.Setting(this.containerEl).setName("Diarios existentes sin Notas diarias").setDesc("Ruta relativa a la b\xF3veda. Formato YYYY-MM-DD.md.").addText(
      (t) => t.setValue(path).onChange((v) => {
        path = v;
      })
    ).addButton(
      (b) => b.setButtonText("Guardar").onClick(() => {
        try {
          atlas.state.daily = folderName(path);
          atlas.save();
          atlas.refresh();
          new import_obsidian3.Notice("Carpeta guardada.");
        } catch (e) {
          message(e);
        }
      })
    );
  }
};
module.exports = Atlas;
