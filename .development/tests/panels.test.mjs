import test from "node:test";
import assert from "node:assert/strict";
import { panels, revealPanel } from "../src/panels.ts";

function workspace() {
  const leaves = [];
  function create(location) {
    const leaf = {
      location,
      async setViewState({ type }) {
        this.type = type;
      },
    };
    leaves.push(leaf);
    return leaf;
  }
  return {
    leaves,
    getLeftLeaf: () => create("left"),
    getRightLeaf: () => create("right"),
    getLeaf: create,
    getLeavesOfType: (type) => leaves.filter((leaf) => leaf.type === type),
    async revealLeaf(leaf) {
      this.visible = leaf;
    },
  };
}
test("Atlas opens separate tabs and respects user placement", async () => {
  const ws = workspace();
  for (const name of ["navigation", "focus", "home"])
    await revealPanel(ws, name);
  assert.deepEqual(
    ws.leaves.map((l) => l.location),
    ["left", "right", "tab"],
  );
  assert.equal(ws.visible.type, panels.home.type);
  const moved = ws.leaves[1];
  moved.location = "tab";
  await revealPanel(ws, "focus");
  assert.equal(ws.visible, moved);
  assert.equal(ws.visible.location, "tab");
  assert.equal(ws.leaves.length, 3);
});
test("A missing sidebar falls back to a new tab", async () => {
  const ws = workspace();
  ws.getLeftLeaf = () => null;
  await revealPanel(ws, "navigation");
  assert.equal(ws.visible.location, "tab");
  assert.equal(ws.visible.type, panels.navigation.type);
});
