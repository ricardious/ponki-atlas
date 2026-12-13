export const folders = {
  inbox: "00 Inbox",
  projects: "01 Projects",
  areas: "02 Areas",
  resources: "03 Resources",
  archive: "04 Archives",
  daily: "05 Daily",
  templates: "06 Templates",
  courses: "Universidad",
};
export function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dayFromKey(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const d = new Date(key + "T12:00:00");
  return dayKey(d) === key ? d : null;
}
export function folderName(value: string) {
  const path = value.trim();
  if (
    !path ||
    path
      .split("/")
      .some((p) => !p.trim() || p.startsWith(".") || /[\\:*?"<>|]/.test(p)) ||
    path.split("/")[0].trim().toLowerCase() === folders.courses.toLowerCase()
  )
    throw Error("Elige una carpeta relativa del diario fuera de Universidad.");
  return path;
}
export type Task = {
  path: string;
  line: number;
  source: string;
  label: string;
  done: boolean;
  date: string;
  mtime: number;
};
export function parseTask(
  path: string,
  line: number,
  source: string,
  mtime: number,
): Task | null {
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
    mtime,
  };
}
export function toggleSource(text: string, task: Task, mtime: number) {
  const lines = text.split("\n");
  if (
    mtime !== task.mtime ||
    lines[task.line]?.replace(/\r$/, "") !== task.source
  )
    throw Error(
      "La tarea cambió. Actualiza el panel antes de volver a marcarla.",
    );
  lines[task.line] = lines[task.line].replace(
    /\[[ xX]\]/,
    task.done ? "[ ]" : "[x]",
  );
  return lines.join("\n");
}
export function eventFields(fields: Record<string, unknown>) {
  const events: { date: string; kind: string }[] = [];
  for (const [kind, value] of [
    ["due", fields.entrega ?? fields.due],
    ["exam", fields.examen ?? fields.exam],
  ] as const) {
    if (typeof value === "string" && dayFromKey(value))
      events.push({ date: value, kind });
  }
  return events;
}
export type Timer = { lengthMin: number; remaining: number; until: number };
export function freshTimer(lengthMin = 25): Timer {
  return { lengthMin, remaining: lengthMin * 60, until: 0 };
}
export function advance(timer: Timer, now: number) {
  if (!timer.until) return 0;
  timer.remaining = Math.max(0, Math.ceil((timer.until - now) / 1000));
  if (timer.remaining) return 0;
  const finished = timer.until;
  timer.until = 0;
  return finished;
}
export type Entry = {
  kind: string;
  at: number;
  path?: string;
  minutes?: number;
  line?: number;
};
export function defaults() {
  return {
    daily: folders.daily,
    square: false,
    timer: freshTimer(),
    history: [] as Entry[],
    totals: {} as Record<string, number>,
  };
}

export function readState(data: unknown) {
  const state = defaults();
  if (!data || typeof data !== "object") return state;
  const raw = data as Partial<typeof state>;
  if (typeof raw.daily === "string") {
    try {
      state.daily = folderName(raw.daily);
    } catch {
      /* Retain the safe default. */
    }
  }
  state.square = raw.square === true;
  const timer = raw.timer;
  if (
    timer &&
    [15, 25, 50].includes(timer.lengthMin) &&
    Number.isSafeInteger(timer.remaining) &&
    timer.remaining >= 0 &&
    timer.remaining <= timer.lengthMin * 60 &&
    Number.isSafeInteger(timer.until) &&
    timer.until >= 0
  )
    state.timer = timer;
  for (const [day, value] of Object.entries(raw.totals ?? {})) {
    if (dayFromKey(day) && Number.isSafeInteger(value) && value >= 0)
      state.totals[day] = value;
  }
  if (Array.isArray(raw.history))
    state.history = raw.history.filter(
      (e) =>
        e &&
        Number.isSafeInteger(e.at) &&
        (e.kind === "focus"
          ? Number.isSafeInteger(e.minutes)
          : ["note", "created", "done", "undo", "read"].includes(e.kind) &&
            typeof e.path === "string" &&
            e.path.endsWith(".md")),
    );
  return state;
}

// Avoid storing task text. A completion today can be undone at the same line.
export function showToday(
  task: Task,
  day: string,
  today: string,
  completed: Set<string>,
) {
  if (day) return day === today;
  if (task.done)
    return task.date === today || completed.has(task.path + "#" + task.line);
  return !task.date || !dayFromKey(task.date) || task.date <= today;
}
