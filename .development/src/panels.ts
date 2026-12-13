import type { Workspace } from "obsidian";
export const panels = {
  home: { type: "ponki-atlas", title: "Ponki Atlas", icon: "orbit" },
  navigation: {
    type: "ponki-atlas-navigation",
    title: "Navegación",
    icon: "calendar-days",
  },
  focus: { type: "ponki-atlas-focus", title: "Focus y diario", icon: "timer" },
} as const;
export type Panel = keyof typeof panels;

export async function revealPanel(ws: Workspace, panel: Panel) {
  const { type } = panels[panel];
  let leaf = ws.getLeavesOfType(type)[0];
  if (!leaf) {
    const side =
      panel === "navigation"
        ? ws.getLeftLeaf(false)
        : panel === "focus"
          ? ws.getRightLeaf(false)
          : null;
    leaf = side ?? ws.getLeaf("tab");
    await leaf.setViewState({ type, active: true });
  }
  await ws.revealLeaf(leaf);
}
