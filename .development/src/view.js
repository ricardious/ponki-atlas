import { Notice } from "obsidian";
import style from "./dashboard.css";
import icons from "./icons.json";
import { mark, networkArt, booksArt } from "./art.js";
import { localClock, timeCycles } from "./landscape.js";
import { focusWeek } from "./chart.js";
import { timerUI, tick } from "./timer.js";
import { dayKey, dayFromKey, showToday } from "./model.ts";

const format = (d, opts) => d.toLocaleDateString("es-ES", opts);
const shortDate = (d) => format(d, { day: "numeric", month: "short" });
const pretty = (d) =>
  format(d, { weekday: "long", day: "numeric", month: "long" });
const shift = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const groups = {
  inbox: ["Bandeja", "FileText"],
  projects: ["Proyectos", "PanelsTopLeft"],
  areas: ["Áreas", "Layers"],
  resources: ["Recursos", "Library"],
  courses: ["Universidad", "BookOpen"],
  archive: ["Archivo", "Archive"],
};
const types = {
  created: ["Check", "Tarea añadida", "red"],
  note: ["NotebookPen", "Nota editada", "sea"],
  done: ["CircleCheck", "Tarea completada", "red"],
  undo: ["CircleDashed", "Tarea reabierta", "red"],
  read: ["BookOpen", "Lectura", "sea"],
  focus: ["Timer", "Focus completado", "gold"],
  project: ["PanelsTopLeft", "Proyecto actualizado", "violet"],
};
// Only static markup and numeric IDs enter templates. Vault text is escaped.
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function taskProgress(note) {
  const total = note.tasks.length;
  if (!total) return "";
  const pct = Math.round(
    (100 * note.tasks.filter((t) => t.done).length) / total,
  );
  return `<span class="progress"><i style="--amount:${pct}%"></i>${pct}%</span>`;
}
function card(note, i) {
  const project = note.category === "projects",
    tone = (project ? 3 : 1) + (i % 2);
  const art = i % 2 ? booksArt : networkArt;
  return `<button data-open="${note.index}" title="${esc(note.path)}" class="card ${project ? "project" : "reading"} tone${tone}">
 ${project ? `<svg class="drawing" aria-hidden="true" viewBox="0 0 155 108" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.25">${art}</svg>` : ""}
 <span class="symbol">${icons[["", "GitFork", "Database", "Network", "Library"][tone]]}</span>
 <span class="words"><b>${esc(note.name)}</b><small>${esc(note.path.split("/").at(-2))}</small>${project ? taskProgress(note) : ""}</span>
 ${project ? "" : icons.ArrowUpRight}</button>`;
}
function shell(panel) {
  if (panel === "navigation")
    return `
 <nav id="tree"><strong>${mark}Ponki Atlas</strong><button class="active" data-action="home">${icons.House}Inicio</button>
 <small>Second Brain</small><div id="groups"></div><section id="calendar"></section>
 <section id="recent"><h2>Actividad reciente<button data-action="history">Ver todo</button></h2><div id="recentList"></div></section></nav>
 <dialog id="logbook"><h2>Historial de actividad<button aria-label="Cerrar" data-action="close">${icons.X}</button></h2><div class="entries"></div></dialog>`;
  if (panel === "home")
    return ` <main><header><button data-action="panel" aria-label="Abrir Navegación">${icons.PanelLeft}</button><button data-action="home">Second Brain</button>› Inicio<button data-action="focus" aria-label="Abrir Focus y diario">${icons.Timer}</button><button id="mode" data-action="theme" aria-label="Alternar tema del panel"></button></header>
 <article>
 <div class="overview"><canvas id="valley" aria-hidden="true" width="1800" height="530"></canvas><div id="local">
 ${timeCycles()}<div><h1><span class="sr">Inicio · Hora local </span><time class="readout"></time></h1><p class="date"></p></div></div></div>
 <section><h2>Hoy <small id="count"></small><button id="shape" aria-label="Cambiar forma de casillas" data-action="shape"></button></h2>
 <div id="tasks"></div><button class="action" id="startDay" data-action="startDay">Abrir diario de hoy</button><form id="quick"><input type="text" aria-label="Nueva tarea" placeholder="Añadir al diario de hoy" required><button class="action">Añadir</button></form></section>
 <div id="next"></div><div id="week"></div>
 <h2 class="collection">Proyectos activos<button data-base="projects">Abrir base ${icons.ArrowUpRight}</button></h2><div class="cols" id="projects"></div>
 <h2 class="collection">Seguir leyendo<button data-base="resources">Abrir base ${icons.ArrowUpRight}</button></h2><div class="cols" id="reading"></div>
 </article></main>`;
  return `<aside>${timerUI()}
 <section><h2>${icons.CalendarDays}Actividad</h2><span id="detail"></span>
 <div class="heat" role="group" aria-label="Minutos de enfoque de las últimas 17 semanas"></div><div class="legend"></div></section>
 <section id="journal"><h2>${icons.NotebookPen}Nota diaria<button data-action="today">Hoy</button></h2>
 <small id="noteDate"></small><div id="appointments"></div>
 <div class="actions"><button class="action" id="openDay" data-action="openDay">Abrir nota</button></div>
 <p id="journalHint" class="quiet"></p>
 </section></aside>`;
}
export function mount(host, plugin, panel) {
  const home = panel === "home",
    nav = panel === "navigation",
    focus = panel === "focus";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML =
    "<style>" + style + '</style><div class="atlas">' + shell(panel) + "</div>";
  const q = (s) => shadow.querySelector(s);
  const root = q(".atlas"),
    win = host.ownerDocument.defaultView;
  const state = plugin.state;
  let today = shift(new Date(), 0),
    chosen = plugin.selectedDay ? dayFromKey(plugin.selectedDay) : today,
    month = new Date(chosen.getFullYear(), chosen.getMonth(), 1);
  let notes = [],
    timeline = [],
    tasks = [],
    activeDay = 6;
  const events = new Map(),
    daily = new Map();
  const amount = (d) => state.totals[dayKey(d)] || 0;
  const describe = (d) => shortDate(d) + " · " + amount(d) + " min de enfoque";
  function theme(light) {
    root.classList.toggle("light", light);
    if (home) q("#mode").innerHTML = light ? icons.Moon : icons.Sun;
  }
  function shape() {
    root.classList.toggle("square", state.square);
    q("#shape").innerHTML = state.square ? icons.Circle : icons.Square;
  }
  function calendar() {
    const offset = (month.getDay() + 6) % 7;
    const count = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
    ).getDate();
    q("#calendar").innerHTML =
      `<div class="month"><span>${format(month, { month: "long", year: "numeric" })}</span>
  <button aria-label="Mes anterior" data-step="-1">${icons.ChevronLeft}</button><button aria-label="Mes siguiente" data-step="1">${icons.ChevronRight}</button></div>
  <div class="dates">${[..."LMXJVSD"].map((l) => "<span>" + l + "</span>").join("")}${"<i></i>".repeat(offset)}
  ${Array.from({ length: count }, (_, i) => {
    const d = shift(month, i),
      key = dayKey(d),
      items = events.get(key) || [];
    const kinds = new Set(items.map((e) => e.kind));
    if (daily.has(key)) kinds.add("note-dot");
    const title = [
      pretty(d),
      ...items.map((item) => item.text),
      ...(daily.has(key) ? ["Nota diaria"] : []),
    ].join(" · ");
    return `<button data-day="${key}" class="${key === dayKey(chosen) ? "picked" : ""} ${key === dayKey(today) ? "current" : ""}" title="${esc(title)}" aria-label="${esc(title)}">${i + 1}<i class="dots">${[...kinds].map((k) => `<i class="${k}"></i>`).join("")}</i></button>`;
  }).join(
    "",
  )}</div><div class="keys"><span><i class="due"></i>Entrega</span><span><i class="exam"></i>Examen</span><span><i class="note-dot"></i>Nota</span></div>`;
  }
  function journal() {
    const key = dayKey(chosen);
    q("#noteDate").textContent = pretty(chosen);
    q("#appointments").innerHTML = (events.get(key) || [])
      .map(
        (e) =>
          `<button data-open="${e.index}" class="${e.kind}">${esc(e.text)}</button>`,
      )
      .join("");
    const exists = daily.has(key),
      isToday = key === dayKey(today);

    q("#openDay").hidden = !exists && (!isToday || !native);
    q("#openDay").textContent = exists
      ? "Abrir nota"
      : "Crear con Notas diarias";
    q("#journalHint").textContent = exists
      ? ""
      : !native
        ? "Activa Notas diarias para crear el diario."
        : isToday
          ? "Obsidian aplicará tu plantilla si tienes una."
          : "No hay nota para esta fecha.";
    q("#detail").textContent = describe(chosen);
  }
  function week() {
    q("#week").innerHTML = focusWeek(
      today,
      activeDay,
      amount,
      describe,
      format,
      shortDate,
    );
  }
  function activity() {
    const start = shift(today, -112 - ((today.getDay() + 6) % 7));
    q(".heat").innerHTML = Array.from({ length: 119 }, (_, i) => {
      const d = shift(start, i),
        key = dayKey(d);
      return `<button style="--intensity:${Math.min(100, amount(d))}%" class="${key === dayKey(chosen) ? "chosen" : ""}" data-day="${key}" aria-label="${describe(d)}" ${d > today ? "disabled" : ""}></button>`;
    }).join("");
    q(".legend").innerHTML =
      `<span>${shortDate(start)} – ${shortDate(today)}</span>Menos ${[0, 25, 50, 75, 100].map((n) => `<i style="--intensity:${n}%"></i>`).join("")} Más`;
  }
  function select(key, reveal) {
    chosen = dayFromKey(key);
    month = new Date(chosen.getFullYear(), chosen.getMonth(), 1);
    if (nav) calendar();
    if (focus) {
      journal();
      activity();
      if (reveal) q("#journal").scrollIntoView({ block: "nearest" });
    }
  }
  function feed(full = false) {
    const box = q(full ? ".entries" : "#recentList");
    box.replaceChildren();
    for (const item of full ? timeline : timeline.slice(0, 4)) {
      const [icon, title, tone] = types[item.kind];
      const row = host.ownerDocument.createElement("button");
      row.className = "event";
      row.style.setProperty("--event", "var(--" + tone + ")");
      row.innerHTML = icons[icon] + "<b></b><time></time><span></span>";
      row.querySelector("b").textContent = title;
      row.querySelector("span").textContent =
        item.path?.split("/").pop().replace(/\.md$/, "") ||
        item.minutes + " min";
      const d = new Date(item.at),
        age = Math.max(0, Math.floor((Date.now() - item.at) / 60000));
      row.querySelector("time").textContent = full
        ? shortDate(d) + " · " + d.toTimeString().slice(0, 5)
        : age < 1
          ? "Ahora"
          : age < 60
            ? age + " min"
            : age < 1440
              ? Math.floor(age / 60) + " h"
              : shortDate(d);
      row.onclick = () => {
        if (full) q("dialog").close();

        if (item.path) plugin.show(item.path).catch(fail);
        else plugin.open("focus").catch(fail);
      };
      box.append(row);
    }
    if (full && !timeline.length) box.textContent = "Todavía no hay actividad.";
  }
  let native = false;
  function update(records, enabled) {
    native = enabled;
    notes = records.map((r, index) => ({ ...r, index }));
    if (nav) {
      const expanded = new Set(
        Array.from(
          shadow.querySelectorAll("details[open]"),
          (el) => el.dataset.folder,
        ),
      );
      q("#groups").innerHTML = Object.entries(groups)
        .map(([key, [title, icon]]) => {
          const files = notes.filter((n) => n.category === key);
          return `<details data-folder="${key}" ${expanded.has(key) ? "open" : ""}><summary>${icons[icon]}${title}${icons.ChevronRight}</summary>${files.map((n) => `<button data-open="${n.index}" title="${esc(n.path)}">${esc(n.name)}</button>`).join("") || "<small>Sin notas</small>"}</details>`;
        })
        .join("");
    }
    const now = dayKey(today);
    const completed = new Set(
      state.history
        .filter((e) => e.kind === "done" && dayKey(new Date(e.at)) === now)
        .map((e) => e.path + "#" + e.line),
    );
    tasks = [];
    events.clear();
    daily.clear();
    function add(date, kind, index, label) {
      if (!events.has(date)) events.set(date, []);
      events.get(date).push({
        kind,
        index,
        text: (kind === "due" ? "Entrega" : "Examen") + " · " + label,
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
    if (focus) {
      journal();
      activity();
      return;
    }
    if (nav) {
      calendar();
      renderTimeline();
      return;
    }
    const hasToday = daily.has(now);
    q("#quick").hidden = !hasToday;
    q("#startDay").hidden = hasToday || !native;
    tasks.sort((a, b) => (a.date || now).localeCompare(b.date || now));
    q("#count").textContent = tasks.length
      ? tasks.filter((t) => t.done).length + " de " + tasks.length
      : "";
    q("#tasks").innerHTML =
      tasks
        .map(
          (t, i) =>
            `<label title="${esc(t.path)}"><input type="checkbox" data-task="${i}" ${t.done ? "checked" : ""}><span>${esc(t.label)}</span></label>`,
        )
        .join("") || '<p class="quiet">Sin tareas pendientes.</p>';
    const projects = notes.filter((n) => n.category === "projects" && n.active);
    const reading = notes.filter((n) =>
      ["courses", "resources", "areas"].includes(n.category),
    );
    const lastRead = state.history
      .filter((e) => e.kind === "read")
      .map((e) => e.path);
    const rank = (n) =>
      lastRead.includes(n.path) ? lastRead.indexOf(n.path) : Infinity;
    reading.sort((a, b) => rank(a) - rank(b));
    q("#projects").innerHTML =
      projects.slice(0, 4).map(card).join("") ||
      '<p class="quiet">Añade una nota a 01 Projects para empezar.</p>';
    q("#reading").innerHTML =
      reading.slice(0, 4).map(card).join("") ||
      '<p class="quiet">Aquí aparecerán tus recursos y apuntes de Universidad.</p>';
    const upcoming = [...events]
      .filter(([day]) => day >= now)
      .sort(([a], [b]) => a.localeCompare(b))[0];
    const suggestion = upcoming?.[1][0] || reading[0];
    q("#next").innerHTML = suggestion
      ? `<button class="suggestion" data-open="${suggestion.index}">${icons.Lightbulb}<span><b>${esc(suggestion.text || suggestion.name)}</b><small>${upcoming ? "Próxima fecha · " + pretty(dayFromKey(upcoming[0])) : "Retoma esta lectura"}</small></span>${icons.ArrowUpRight}</button>`
      : "";
    week();
  }
  function renderTimeline() {
    const lastEvent = new Map();
    for (const e of state.history)
      if (e.path && !lastEvent.has(e.path)) lastEvent.set(e.path, e.at);
    timeline = [
      ...state.history,
      ...notes
        .filter(
          (n) =>
            n.category !== "archive" &&
            Math.abs((lastEvent.get(n.path) ?? 0) - n.modified) >= 3000,
        )
        .map((n) => ({
          at: n.modified,
          path: n.path,
          kind: n.category === "projects" ? "project" : "note",
        })),
    ].sort((a, b) => b.at - a.at);

    feed();
  }
  function fail(error) {
    new Notice(error.message || "No se pudo completar la operación.");
  }
  const refreshTimer = () => tick(root, state.timer);
  function zoom() {
    const enabled = root.classList.toggle("zen");
    q("#expand").innerHTML = enabled ? icons.Minimize2 : icons.Maximize2;
    q("aside").scrollTop = 0;
  }
  if (home)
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
    if (input.dataset.task === undefined) return;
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
    if (d.open !== undefined) {
      plugin.show(notes[d.open].path).catch(fail);
      return;
    }
    if (d.base) {
      plugin.openBase(d.base).catch(fail);
      return;
    }
    if (d.day) return plugin.selectDay(d.day, nav).catch(fail);
    if (d.step) {
      month.setMonth(month.getMonth() + Number(d.step));
      calendar();
      return;
    }
    switch (d.action) {
      case "panel":
        plugin.open("navigation").catch(fail);
        break;
      case "focus":
        plugin.open("focus").catch(fail);
        break;
      case "home":
        if (home) q("main").scrollTop = 0;
        else plugin.open().catch(fail);
        break;
      case "theme":
        theme(!root.classList.contains("light"));
        break;
      case "shape":
        state.square = !state.square;
        if (home) shape();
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
        plugin.selectDay(dayKey(today), false).catch(fail);
        break;
      case "openDay":
      case "startDay":
        plugin
          .openDay(dayKey(d.action === "startDay" ? today : chosen))
          .catch(fail);
        break;
    }
  };
  if (focus) {
    root.onkeydown = (e) => {
      if (e.key === "Escape" && root.classList.contains("zen")) zoom();
    };
    const heat = q(".heat");
    heat.onmouseover = heat.onfocusin = (e) => {
      if (e.target.dataset.day)
        q("#detail").textContent = describe(dayFromKey(e.target.dataset.day));
    };
    heat.onmouseleave = heat.onfocusout = () =>
      (q("#detail").textContent = describe(chosen));
  }
  function pulse() {
    if (focus) refreshTimer();
    if (home && host.clientWidth) localClock(q(".overview"));
    const now = shift(new Date(), 0);
    if (dayKey(now) !== dayKey(today)) {
      const follow = dayKey(chosen) === dayKey(today);
      today = now;
      if (follow) plugin.selectDay(dayKey(today), false).catch(fail);
      plugin.refresh();
    }
  }
  if (home) shape();
  pulse();
  const timer = win.setInterval(pulse, home ? 100 : focus ? 500 : 30000);
  const recent =
    nav &&
    win.setInterval(() => {
      if (!q("#recentList").contains(shadow.activeElement)) feed();
    }, 60000);
  return {
    theme,
    update,
    select,
    tick: refreshTimer,
    dispose() {
      win.clearInterval(timer);
      if (recent) win.clearInterval(recent);
      host.remove();
    },
  };
}
