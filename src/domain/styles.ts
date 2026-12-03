import {
  type KeyStyle,
  resolveStyleById,
} from "@courcelle/streamdeck-shared/styles";
import type { JsonObject } from "@elgato/utils";

import {
  type CodexState,
  sameModel,
  type SettingsActionKind,
} from "./settings";

function sameValue(a: unknown, b: string): boolean {
  return typeof a === "string" && sameModel(a, b);
}

export type PluginGlobalSettings = JsonObject & {
  customStyles?: KeyStyle[];
  valueCatalog?: JsonObject;
  lastRoute?: { hostId: string; threadId: string };
};

type StyledChoice = {
  effort?: string;
  model?: string;
  styleId?: string;
};

export type StyleActionSettings = {
  models?: StyledChoice[];
  presets?: StyledChoice[];
  shortcuts?: StyledChoice[];
  thinking?: StyledChoice[];
};

export function activeStyleFor(
  kind: SettingsActionKind,
  settings: StyleActionSettings,
  state: Pick<CodexState, "effort" | "model">,
  globalSettings: Pick<PluginGlobalSettings, "customStyles"> = {},
): KeyStyle {
  if (kind === "single")
    return resolveStyleById(settings.presets?.[0]?.styleId, globalSettings);
  const choices =
    kind === "model"
      ? settings.models
      : kind === "thinking"
        ? settings.thinking
        : settings.presets;

  const activeChoice = choices?.find((choice) => {
    const model = sameValue(choice.model, state.model);
    const effort = sameValue(choice.effort, state.effort);
    return kind === "model"
      ? model
      : kind === "thinking"
        ? effort
        : model && effort;
  });

  return resolveStyleById(activeChoice?.styleId, globalSettings);
}
