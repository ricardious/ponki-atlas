import test from "node:test";
import assert from "node:assert/strict";
import moment from "moment";
import { baseSpec, prepareLibrary, journal } from "../src/native.ts";
const codec = {
  format: (date, pattern) => moment(date).format(pattern),
  parse: (text, pattern) => {
    const d = moment(text, pattern, true);
    return d.isValid() ? d.toDate() : null;
  },
};
test("library creation preserves customized bases and Markdown on repeated setup", async () => {
  const files = new Map([["Atlas/Projects.base", "custom"]]);
  const vault = {
    getFileByPath: (path) => files.get(path),
    create: async (path, text) => {
      assert.ok(!files.has(path));
      files.set(path, text);
    },
  };
  await prepareLibrary(vault);
  assert.equal(files.size, 3);
  assert.equal(files.get("Atlas/Projects.base"), "custom");
  for (const key of ["projects", "resources"]) {
    const { path, content } = baseSpec(key);
    assert.ok(files.get("Atlas/Inicio.md").includes("![[" + path + "]]"));
    assert.match(content, /file.ext == "md"/);
    assert.match(content, /type: table/);
    assert.match(content, /type: cards/);
  }
  files.set("Atlas/Inicio.md", "my notes");
  await prepareLibrary(vault);
  assert.equal(files.get("Atlas/Inicio.md"), "my notes");
});
test("native nested daily format and default vault root work without duplicate folders", () => {
  const nested = journal(
    { folder: "Diario/", format: "YYYY/MM/YYYY-MM-DD" },
    "05 Daily",
    codec,
  );
  assert.equal(nested.path("2028-02-29"), "Diario/2028/02/2028-02-29.md");
  assert.equal(nested.identify("Diario/2028/02/2028-02-29.md"), "2028-02-29");
  assert.equal(nested.identify("05 Daily/2028-02-29.md"), "");
  assert.equal(nested.identify("Diario/2027/02/2027-02-29.md"), "");
  const root = journal({}, "05 Daily", codec);
  assert.equal(root.path("2027-12-31"), "2027-12-31.md");
  assert.equal(root.identify("03 Resources/2027-12-31.md"), "");
});
test("fallback only addresses existing journal layout and unsafe paths are rejected", () => {
  const legacy = journal(null, "05 Daily", codec);
  assert.equal(legacy.enabled, false);
  assert.equal(legacy.path("2027-01-01"), "05 Daily/2027-01-01.md");
  assert.throws(() => journal({ folder: "Universidad" }, "", codec));
  for (const format of [
    "[../]YYYY-MM-DD",
    "[Universidad/]YYYY-MM-DD",
    "[.obsidian/]YYYY-MM-DD",
  ]) {
    assert.throws(() => journal({ format }, "", codec).path("2027-01-01"));
  }
});
test("partial calendar formats cannot identify a daily note", () => {
  for (const format of ["YYYY", "YYYY-MM", "MM-DD", "[YYYY-]MM-DD"])
    assert.throws(() => journal({ format }, "", codec));
});
