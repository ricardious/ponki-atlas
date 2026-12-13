import { folders, folderName, dayKey, dayFromKey } from "./model.ts";

export const baseFiles = {
  projects: {
    name: "Projects",
    scope: [folders.projects],
    columns: ["estado", "entrega", "examen", "file.tags"],
  },
  resources: {
    name: "Resources",
    scope: [folders.resources, folders.areas, folders.courses],
    columns: ["file.folder", "tipo", "curso", "file.tags"],
  },
};
export type Collection = keyof typeof baseFiles;
export function baseSpec(key: Collection) {
  const { name, scope, columns } = baseFiles[key];
  const label = key === "projects" ? "Proyectos" : "Recursos";
  const order = ["file.name", ...columns, "file.mtime"]
    .map((c) => "      - " + c)
    .join("\n");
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
    displayName: Actualización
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

type BaseVault = {
  getFileByPath: (path: string) => unknown;
  create: (path: string, content: string) => Promise<unknown>;
};
export async function ensureBase(vault: BaseVault, key: Collection) {
  const { path, content } = baseSpec(key);
  if (!vault.getFileByPath(path)) await vault.create(path, content);
  return path;
}

export type DailyOptions = { folder?: string; format?: string };
export type DateCodec = {
  format: (date: Date, pattern: string) => string;
  parse: (text: string, pattern: string) => Date | null;
};
export function journal(
  options: DailyOptions | null,
  fallback: string,
  codec: DateCodec,
) {
  const folder = options
    ? (options.folder || "").trim().replace(/^\/+|\/+$/g, "")
    : fallback;
  const prefix = folder ? folderName(folder) + "/" : "";
  const format = options?.format || "YYYY-MM-DD";
  // A monthly or yearly filename cannot identify a daily note safely.
  if (
    !/Y/.test(format.replace(/\[[^\]]*\]/g, "")) ||
    codec.format(new Date(2028, 0, 1, 12), format) ===
      codec.format(new Date(2028, 0, 2, 12), format) ||
    codec.format(new Date(2028, 0, 1, 12), format) ===
      codec.format(new Date(2028, 1, 1, 12), format)
  ) {
    throw Error("El formato del diario debe incluir año, mes y día.");
  }
  function path(key: string) {
    const date = dayFromKey(key);
    if (!date) throw Error("Fecha no válida.");
    const name = codec.format(date, format);
    const result = prefix + name + ".md";
    if (!name || folderName(result) !== result || identify(result) !== key)
      throw Error(
        "Revisa el formato de Notas diarias. Debe identificar una fecha completa.",
      );
    return result;
  }
  function identify(file: string) {
    if (!file.startsWith(prefix) || !file.endsWith(".md")) return "";
    const stem = file.slice(prefix.length, -3);
    if (format === "YYYY-MM-DD") return dayFromKey(stem) ? stem : "";
    const date = codec.parse(stem, format);
    return date && codec.format(date, format) === stem ? dayKey(date) : "";
  }
  return { folder, format, enabled: !!options, path, identify };
}

export const landingPath = "Atlas/Inicio.md";
export async function prepareLibrary(vault: BaseVault) {
  await ensureBase(vault, "projects");
  await ensureBase(vault, "resources");
  if (!vault.getFileByPath(landingPath)) {
    await vault.create(
      landingPath,
      `## Proyectos

![[Atlas/Projects.base]]

## Recursos

![[Atlas/Resources.base]]
`,
    );
  }
}
