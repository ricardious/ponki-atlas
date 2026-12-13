import {
  ItemView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  WorkspaceLeaf,
} from "obsidian";
import {
  advance,
  readState,
  dayKey,
  defaults,
  eventFields,
  folderName,
  folders,
  freshTimer,
  parseTask,
  toggleSource,
  type Entry,
  type Task,
} from "./model.ts";
import { mount } from "./view.js";

import { core } from "./core.ts";
import { ensureBase, prepareLibrary, type Collection } from "./native.ts";
const TYPE = "ponki-atlas";
const message = (e: unknown) =>
  new Notice(
    e instanceof Error ? e.message : "No se pudo completar la operación.",
  );
type RecordNote = {
  path: string;
  name: string;
  modified: number;
  category: string;
  events: ReturnType<typeof eventFields>;
  tasks: Task[];
  day: string;
  active: boolean;
};

class Atlas extends Plugin {
  state = defaults();
  private saving = Promise.resolve();
  private refreshId = 0;
  async onload() {
    const data = await this.loadData();
    this.state = readState(data);
    this.registerView(TYPE, (leaf) => new Home(leaf, this));
    this.addRibbonIcon("orbit", "Abrir Ponki Atlas", () => this.open());
    this.addCommand({
      id: "home",
      name: "Abrir Inicio",
      callback: () => this.open(),
    });
    this.addCommand({
      id: "setup",
      name: "Crear carpetas PARA que falten",
      callback: () => this.setup().catch(message),
    });
    for (const [id, name] of [
      ["projects", "Proyectos"],
      ["resources", "Recursos"],
    ] as const) {
      this.addCommand({
        id: "open-" + id,
        name: "Abrir base de " + name,
        callback: () => this.openBase(id).catch(message),
      });
    }
    this.addCommand({
      id: "native",
      name: "Preparar PARA y Bases",
      callback: () => this.setup(true).catch(message),
    });
    this.addSettingTab(new Preferences(this));
    this.registerInterval(window.setInterval(() => this.checkTimer(), 500));
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => this.changed(file)),
    );
    this.registerEvent(
      this.app.metadataCache.on("resolved", () => this.refresh()),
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
      }),
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (leaf) => {
        if (leaf?.view instanceof Home) this.refresh();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("css-change", () =>
        this.views().forEach((v) => v.theme()),
      ),
    );
    this.register(() => window.clearTimeout(this.refreshId));
  }
  views() {
    return this.app.workspace
      .getLeavesOfType(TYPE)
      .map((l) => l.view)
      .filter((v) => v instanceof Home);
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
  async openBase(key: Collection) {
    core(this.app).checkBases();
    await this.ensureDir("Atlas");
    const path = await ensureBase(this.app.vault, key);
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw Error("No se encontró la base.");
    await this.app.workspace.getLeaf("tab").openFile(file);
  }
  async setup(withBases = false) {
    const daily = this.journal();

    for (const dir of [
      ...Object.values(folders).filter(
        (d) => d !== folders.daily && d !== folders.courses,
      ),
      daily.folder,
    ])
      if (dir) await this.ensureDir(dir);
    if (withBases) {
      await this.ensureDir("Atlas");
      await prepareLibrary(this.app.vault);
      new Notice("Carpetas y bases de Atlas listas.");
      return;
    }
    new Notice("Carpetas de Atlas listas.");
  }
  async ensureDir(dir: string) {
    if (this.app.vault.getFileByPath(dir))
      throw Error("Ya hay un archivo en " + dir);
    if (!this.app.vault.getAbstractFileByPath(dir))
      await this.app.vault.createFolder(dir);
  }
  save() {
    this.saving = this.saving
      .then(() => this.saveData(this.state))
      .catch(() => {
        new Notice("No se pudo guardar el estado de Atlas.");
      });
  }
  log(item: Entry) {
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
      new Notice("Sesión de concentración completada.");
    }
  }
  timer(action: number | "play") {
    this.checkTimer();
    const t = this.state.timer;
    if (action === "play") {
      if (t.until) t.until = 0;
      else {
        if (!t.remaining) t.remaining = t.lengthMin * 60;
        t.until = Date.now() + t.remaining * 1000;
      }
    } else if ([15, 25, 50].includes(action))
      this.state.timer = freshTimer(action);
    this.save();
    this.views().forEach((v) => v.ui?.tick());
  }
  changed(file: TFile) {
    if (file.extension === "md") this.refresh();
  }
  refresh() {
    window.clearTimeout(this.refreshId);
    this.refreshId = window.setTimeout(
      () => this.views().forEach((v) => v.reload()),
      200,
    );
  }
  async openDay(key: string) {
    const daily = this.journal();
    const path = daily.path(key);
    if (this.app.vault.getFileByPath(path)) return this.show(path);
    if (key !== dayKey(new Date()))
      throw Error("No existe una nota para esa fecha.");
    const previous = this.state.daily + "/" + key + ".md";
    if (previous !== path && this.app.vault.getFileByPath(previous)) {
      new Notice(
        "Ya existe el diario anterior. Revisa la carpeta en Notas diarias antes de crear otra copia.",
      );
      return this.show(previous);
    }
    core(this.app).today();
  }
  async addTask(text: string) {
    const path = this.journal().path(dayKey(new Date()));
    const value = text.trim().replace(/[\r\n]+/g, " ");
    if (!value) return;
    const file = this.app.vault.getFileByPath(path);
    if (!file)
      throw Error(
        "Abre primero el diario de hoy para que Obsidian aplique la plantilla.",
      );
    await this.app.vault.process(
      file,
      (old) => old + (old.endsWith("\n") ? "" : "\n") + "- [ ] " + value + "\n",
    );
    this.log({ at: Date.now(), kind: "created", path });
  }
  async toggle(task: Task) {
    const file = this.app.vault.getFileByPath(task.path);
    if (
      !file ||
      (!file.path.startsWith(folders.projects + "/") &&
        file.path !== this.journal().path(dayKey(new Date()))) ||
      file.path.startsWith("Universidad/")
    )
      throw Error("Tarea fuera del ámbito editable.");
    await this.app.vault.process(file, (text) =>
      toggleSource(text, task, file.stat.mtime),
    );
    this.log({
      at: Date.now(),
      kind: task.done ? "undo" : "done",
      path: file.path,
      line: task.line,
    });
  }
  async show(path: string) {
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw Error("La nota ya no está disponible.");
    await this.app.workspace.getLeaf("tab").openFile(file);
    this.log({ at: Date.now(), kind: "read", path });
  }
}
class Home extends ItemView {
  ui?: ReturnType<typeof mount>;
  private version = 0;
  private cache = new Map<TFile, { metadata: unknown; record: RecordNote }>();
  constructor(
    leaf: WorkspaceLeaf,
    private atlas: Atlas,
  ) {
    super(leaf);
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
      this.contentEl.ownerDocument.body.classList.contains("theme-light"),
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
    this.ui = undefined;
    this.cache.clear();
    this.contentEl.empty();
  }
  private async note(file: TFile, category: string, day: string) {
    const path = file.path,
      modified = file.stat.mtime;
    const metadata = this.app.metadataCache.getFileCache(file);
    const existing = this.cache.get(file);
    if (
      existing &&
      existing.metadata === metadata &&
      existing.record.modified === modified &&
      existing.record.path === path &&
      existing.record.category === category &&
      existing.record.day === day
    )
      return existing.record;
    const fm = metadata?.frontmatter ?? {};
    const record: RecordNote = {
      path,
      name: file.basename,
      category,
      day,
      modified,
      events: eventFields(fm),
      tasks: [],
      active: !["archived", "completed", "archivado", "completado"].includes(
        fm.estado ?? fm.status,
      ),
    };
    const items = metadata?.listItems?.filter((x) => x.task !== undefined);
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
    const records: RecordNote[] = [];

    const visible = new Set<TFile>();
    try {
      let daily;
      try {
        daily = this.atlas.journal();
      } catch (e) {
        message(e);
      }
      for (const file of this.app.vault.getMarkdownFiles()) {
        const day = daily?.identify(file.path) ?? "";
        const category = day
          ? "daily"
          : Object.entries(folders).find(
              ([k, dir]) => k !== "daily" && file.path.startsWith(dir + "/"),
            )?.[0];
        if (
          !category ||
          category === "templates" ||
          file.path.includes("/Propuestas/")
        )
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
          daily?.enabled ?? false,
        );
    } catch (e) {
      if (version === this.version) message(e);
    }
  }
}
class Preferences extends PluginSettingTab {
  constructor(private atlas: Atlas) {
    super(atlas.app, atlas);
  }
  display() {
    this.containerEl.empty();
    const atlas = this.atlas;
    let journal;
    try {
      journal = atlas.journal();
    } catch (e) {
      message(e);
      return;
    }
    if (journal.enabled) {
      new Setting(this.containerEl)
        .setName("Notas diarias de Obsidian")
        .setDesc(
          "Carpeta: " +
            (journal.folder || "raíz de la bóveda") +
            " · " +
            journal.format +
            ". Ajusta estos valores en Notas diarias.",
        );
      return;
    }
    let path = atlas.state.daily;
    new Setting(this.containerEl)
      .setName("Diarios existentes sin Notas diarias")
      .setDesc("Ruta relativa a la bóveda. Formato YYYY-MM-DD.md.")
      .addText((t) =>
        t.setValue(path).onChange((v) => {
          path = v;
        }),
      )
      .addButton((b) =>
        b.setButtonText("Guardar").onClick(() => {
          try {
            atlas.state.daily = folderName(path);
            atlas.save();
            atlas.refresh();
            new Notice("Carpeta guardada.");
          } catch (e) {
            message(e);
          }
        }),
      );
  }
}
export = Atlas;
