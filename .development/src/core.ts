import { moment as obsidianMoment, type App } from "obsidian";
import type Moment from "moment";
import { journal, type DailyOptions, type DateCodec } from "./native.ts";

const moment = obsidianMoment as unknown as typeof Moment;

// Obsidian does not expose the core plugin registry in its public types.
// Keep optional integration here. Never change core settings or enable a plugin.
type CoreHost = {
  internalPlugins?: {
    getEnabledPluginById?: (
      id: string,
    ) => { options?: DailyOptions } | undefined;
  };
  commands?: { executeCommandById?: (id: string) => boolean };
};
const codec: DateCodec = {
  format: (date, pattern) => moment(date).format(pattern),
  parse: (value, pattern) => {
    const d = moment(value, pattern, true);
    return d.isValid() ? d.toDate() : null;
  },
};
export function core(app: App) {
  const host = app as CoreHost;
  const enabled = (id: string) =>
    host.internalPlugins?.getEnabledPluginById?.(id);
  return {
    journal(fallback: string) {
      const plugin = enabled("daily-notes");
      return journal(plugin ? (plugin.options ?? {}) : null, fallback, codec);
    },
    checkBases() {
      if (!enabled("bases"))
        throw Error("Activa Bases en Ajustes → Complementos principales.");
    },
    today() {
      if (
        !enabled("daily-notes") ||
        !host.commands?.executeCommandById?.("daily-notes")
      )
        throw Error(
          "Activa Notas diarias en Ajustes → Complementos principales.",
        );
    },
  };
}
