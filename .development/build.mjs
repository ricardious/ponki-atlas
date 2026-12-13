import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
const base = "../.obsidian";
const plugin = base + "/plugins/ponki-atlas",
  theme = base + "/themes/Ponki Atlas";
await mkdir(plugin, { recursive: true });
await mkdir(theme, { recursive: true });
await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: "es2020",
  external: ["obsidian"],
  loader: { ".css": "text" },
  outfile: plugin + "/main.js",
});
for (const name of ["manifest.json", "NOTICE.txt", "styles.css"])
  await copyFile(name, plugin + "/" + name);
for (const name of ["theme.css", "manifest.json"])
  await copyFile("theme/" + name, theme + "/" + name);
