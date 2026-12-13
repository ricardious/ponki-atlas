import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { prepareLibrary } from "./src/native.ts";
await mkdir("../Atlas", { recursive: true });
await prepareLibrary({
  getFileByPath: (path) => existsSync("../" + path),
  create: (path, content) => writeFile("../" + path, content, { flag: "wx" }),
});
