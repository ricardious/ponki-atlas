import test from "node:test";
import assert from "node:assert/strict";
import {
  dayFromKey,
  dayKey,
  folderName,
  eventFields,
  parseTask,
  toggleSource,
  freshTimer,
  advance,
  readState,
} from "../src/model.ts";

test("calendar validates dates in local time and keeps simultaneous events", () => {
  assert.equal(dayFromKey("2027-02-29"), null);
  assert.equal(dayKey(dayFromKey("2028-02-29")), "2028-02-29");
  assert.deepEqual(
    eventFields({ entrega: "2027-10-01", examen: "2027-10-01" }).map(
      (e) => e.kind,
    ),
    ["due", "exam"],
  );
  assert.deepEqual(eventFields({ due: "2028-02-31", exam: "text" }), []);
});
test("journal must stay outside hidden, absolute, and worker folders", () => {
  for (const path of [
    "..",
    "/tmp",
    "../x",
    "sub/../x",
    "foo\\bar",
    ".obsidian",
    "Universidad",
    "universidad/Demo",
    "sub//day",
    "",
  ])
    assert.throws(() => folderName(path));
  assert.equal(folderName("Notas/Diario"), "Notas/Diario");
});
test("only the selected checkbox changes, retaining indentation and CRLF", () => {
  const line = "  - [ ] Demo 📅 2028-01-03";
  const task = parseTask("01 Projects/Demo.md", 1, line, 123);
  assert.equal(task.date, "2028-01-03");
  const input = line + "\r\n" + line + "\r\n";
  assert.equal(
    toggleSource(input, task, 123),
    line + "\r\n" + line.replace("[ ]", "[x]") + "\r\n",
  );
  assert.equal(parseTask("x", 0, "- [-] Done", 0), null);
  assert.equal(
    toggleSource("1. [X] X", parseTask("x", 0, "1. [X] X", 1), 1),
    "1. [ ] X",
  );
});
test("conflicting edits are rejected", () => {
  const t = parseTask("x", 0, "- [ ] X", 1);
  assert.throws(() => toggleSource("- [ ] X", t, 2));
  assert.throws(() => toggleSource("- [ ] Y", t, 1));
});
test("focus uses its deadline even across suspension and only credits once", () => {
  for (const length of [15, 25, 50]) {
    const t = freshTimer(length);
    assert.equal(advance(t, 5000), 0);
    t.until = 8000;
    assert.equal(advance(t, 7500), 0);
    assert.equal(t.remaining, 1);
    const restored = readState({ timer: t });
    assert.equal(advance(restored.timer, 9000), 8000);
    assert.equal(advance(restored.timer, 9000), 0);
    assert.equal(restored.timer.remaining, 0);
  }
});
test("invalid persisted data cannot become markup or arbitrary paths", () => {
  const state = readState({
    daily: "../",
    history: [{ kind: "unknown", at: 1 }],
    totals: { "2027-01-01": "<tag>" },
    timer: { lengthMin: 1 },
  });
  assert.deepEqual(state, readState(null));
});
import { showToday } from "../src/model.ts";
test("the agenda retains completed tasks for undo and omits future deadlines", () => {
  const task = parseTask("x", 0, "- [ ] Demo @2028-02-12", 0);
  const completed = new Set(["x#0"]);
  assert.equal(showToday(task, "", "2028-02-11", completed), false);
  assert.equal(showToday(task, "", "2028-02-13", completed), true);
  assert.equal(
    showToday({ ...task, done: true }, "", "2028-02-13", completed),
    true,
  );
  assert.equal(
    showToday({ ...task, done: true }, "", "2028-02-13", new Set()),
    false,
  );
});
