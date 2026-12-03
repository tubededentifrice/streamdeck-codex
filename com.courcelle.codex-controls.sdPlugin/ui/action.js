(() => {
  "use strict";
  const lib = window.CodexPreview.inspector;
  let inspector;
  let catalog;
  let kind = "preset";
  let settings = {};
  let pickers = [];
  let currentState;
  let recentModels = [];
  let suggestionKey;
  const defaults = {
    model: [
      { label: "Sol", model: "gpt-5.6-sol", styleId: "builtin:ocean" },
      { label: "Luna", model: "gpt-5.6-luna", styleId: "builtin:violet" },
    ],
    thinking: [
      { label: "Medium", effort: "medium", styleId: "builtin:amber" },
      { label: "High", effort: "high", styleId: "builtin:rose" },
    ],
    preset: [
      {
        label: "Sol",
        model: "gpt-5.6-sol",
        effort: "medium",
        styleId: "builtin:ocean",
      },
      {
        label: "Luna",
        model: "gpt-5.6-luna",
        effort: "high",
        styleId: "builtin:violet",
      },
    ],
    shortcut: [
      {
        label: "Review",
        shortcut: "review",
        styleId: "builtin:emerald",
      },
    ],
    single: [
      {
        label: "Sol",
        model: "gpt-5.6-sol",
        effort: "medium",
        styleId: "builtin:ocean",
      },
    ],
  };
  const settingKey = {
    model: "models",
    thinking: "thinking",
    preset: "presets",
    shortcut: "shortcuts",
    single: "presets",
  };
  // A Shortcut or Single Preset key has exactly one value and no cycle.
  const singleValue = () => kind === "shortcut" || kind === "single";
  const shortcutOptions = [
    ["review", "Review"],
    ["terminal", "Terminal"],
    ["browser", "Browser"],
    ["files", "Files"],
    ["side-chat", "Side chat"],
  ];
  const thinkingLevels = [
    "none",
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
    "ultra",
  ];

  lib.connectInspector((connection) => {
    inspector = connection;
    const actionUuid = inspector.action;
    kind = actionUuid.endsWith(".model")
      ? "model"
      : actionUuid.endsWith(".thinking")
        ? "thinking"
        : actionUuid.endsWith(".shortcut")
          ? "shortcut"
          : actionUuid.endsWith(".single-preset")
            ? "single"
            : "preset";
    settings = inspector.settings;
    const key = settingKey[kind];
    if (!Array.isArray(settings[key]) || settings[key].length === 0)
      settings[key] = structuredClone(defaults[kind]);
    const settingsBeforeNormalization = JSON.stringify(settings);
    if (kind === "shortcut") {
      const configured = settings[key].find((value) =>
        shortcutOptions.some(([id]) => id === value?.shortcut),
      );
      settings[key] = [configured || structuredClone(defaults.shortcut[0])];
      settings.showNext = false;
    }
    if (kind === "single") {
      const [preset] = settings[key];
      if (preset && typeof preset === "object") delete preset.enabled;
      settings[key] = [preset || structuredClone(defaults.single[0])];
      settings.showNext = false;
      settings.inactiveFade = validFade(settings.inactiveFade);
    }
    const normalizedSettingsChanged =
      settingsBeforeNormalization !== JSON.stringify(settings);
    inspector.onSettings(mergeIncoming);
    inspector.onMessage((payload) => {
      if (payload.type !== "state/current") return;
      currentState =
        typeof payload.model === "string" && typeof payload.effort === "string"
          ? payload
          : undefined;
      recentModels = Array.isArray(payload.models)
        ? payload.models.filter((model) => typeof model === "string")
        : [];
      renderCurrent();
      renderSuggestions();
    });
    catalog = new lib.StyleCatalog(inspector);
    catalog.onChange(render);
    lib.mountStyleManager(document.querySelector("main"), inspector, catalog);
    if (!singleValue()) {
      sendToPlugin({ type: "state/get" });
      window.setInterval(() => sendToPlugin({ type: "state/get" }), 1500);
    }
    const intro = document.querySelector("#intro");
    intro.hidden = kind === "single";
    intro.textContent =
      kind === "shortcut"
        ? "Select the Codex shortcut that this key opens."
        : "Add one value for a direct set key. Add more values to cycle in this order.";
    document.querySelector(".add-row").hidden = singleValue();
    renderDisplayOptions();
    render();
    if (normalizedSettingsChanged) save();
  });

  function sendToPlugin(payload) {
    inspector?.send(payload);
  }

  function values() {
    return settings[settingKey[kind]];
  }

  function comparable(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function isEnabled(value) {
    return value?.enabled !== false;
  }

  function identity(value) {
    if (kind === "model") return comparable(value?.model);
    if (kind === "thinking") return comparable(value?.effort);
    return `${comparable(value?.model)} ${comparable(value?.effort)}`;
  }

  function effortLabel(effort) {
    if (effort === "xhigh") return "Extra high";
    return effort ? effort[0].toUpperCase() + effort.slice(1) : "";
  }

  const modelLabel = (model) => window.CodexPreview.modelLabel(model);

  function currentText() {
    if (!currentState) return "";
    if (kind === "thinking") return currentState.effort;
    if (kind === "model") return currentState.model;
    return `${currentState.model} · ${currentState.effort}`;
  }

  function renderCurrent() {
    const element = document.querySelector("#current");
    const text = currentText();
    element.hidden = !text;
    element.textContent = text;
    element.title = text;
  }

  // Sends the models and thinking levels of a value to the shared catalog,
  // so the plug-in can add them to the other keys as disabled values.
  function shareValue(value) {
    const models =
      kind !== "thinking" && value?.model
        ? [
            {
              label: value.label || modelLabel(value.model),
              model: value.model,
            },
          ]
        : [];
    const efforts =
      kind !== "model" && value?.effort
        ? [
            {
              effort: value.effort,
              label:
                kind === "thinking" ? value.label : effortLabel(value.effort),
            },
          ]
        : [];
    if (models.length || efforts.length)
      sendToPlugin({ type: "catalog/add", efforts, models });
  }

  // Keeps local edits and adds the values that the plug-in linked to this key.
  function mergeIncoming(incoming) {
    const list = incoming?.[settingKey[kind]];
    if (!Array.isArray(list)) return;
    const known = new Set(values().map(identity));
    const added = list.filter((value) => !known.has(identity(value)));
    if (Number.isFinite(incoming.catalogRevision))
      settings.catalogRevision = incoming.catalogRevision;
    if (added.length === 0 || singleValue()) return;
    values().push(...added.map((value) => structuredClone(value)));
    render();
  }
  function save() {
    inspector?.save();
  }

  function inputRow(container, label, field, value, placeholder) {
    const row = document.createElement("div");
    row.className = "row";
    const labelElement = document.createElement("label");
    labelElement.textContent = label;
    const input = document.createElement("input");
    input.value = value[field] || "";
    input.placeholder = placeholder;
    input.maxLength = field === "label" ? 32 : 128;
    input.required = field !== "label" || kind === "shortcut";
    input.dataset.field = field;
    input.addEventListener("input", () => {
      value[field] = input.value;
      if (field === "model") {
        const labelInput = row.parentElement?.querySelector(
          'input[data-field="label"]',
        );
        if (labelInput) labelInput.placeholder = modelLabel(input.value);
      }
      refreshPreviews();
      save();
    });
    if (field === "model")
      input.addEventListener("change", () => shareValue(value));
    row.append(labelElement, input);
    container.append(row);
  }

  function thinkingRow(container, value) {
    const row = document.createElement("div");
    row.className = "row";
    const labelElement = document.createElement("label");
    labelElement.textContent = "Thinking";
    const select = document.createElement("select");
    const current = value.effort || "medium";
    value.effort = current;
    const options = thinkingLevels.includes(current)
      ? thinkingLevels
      : [current, ...thinkingLevels];
    for (const effort of options) {
      const option = document.createElement("option");
      option.value = effort;
      option.textContent = effort[0].toUpperCase() + effort.slice(1);
      option.selected = effort === current;
      select.append(option);
    }
    select.addEventListener("change", () => {
      value.effort = select.value;
      refreshPreviews();
      save();
      shareValue(value);
    });
    row.append(labelElement, select);
    container.append(row);
  }

  function shortcutRow(container, value) {
    const row = document.createElement("div");
    row.className = "row";
    const labelElement = document.createElement("label");
    labelElement.textContent = "Shortcut";
    const select = document.createElement("select");
    const current = shortcutOptions.some(([id]) => id === value.shortcut)
      ? value.shortcut
      : "review";
    value.shortcut = current;
    for (const [id, label] of shortcutOptions) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = label;
      option.selected = id === current;
      select.append(option);
    }
    select.addEventListener("change", () => {
      value.shortcut = select.value;
      const option = shortcutOptions.find(([id]) => id === select.value);
      if (
        !value.label ||
        shortcutOptions.some(([, label]) => label === value.label)
      )
        value.label = option?.[1] || "Open";
      render();
      save();
    });
    row.append(labelElement, select);
    container.append(row);
  }

  function renderDisplayOptions() {
    document.querySelector("#show-title").checked = settings.showTitle === true;
    const fit = settings.fitText !== false;
    document.querySelector("#fit-text").checked = fit;
    document.querySelector("#show-next").checked = settings.showNext !== false;
    document.querySelector("#show-next-row").hidden = singleValue();
    document.querySelector("#fade-row").hidden = kind !== "single";
    document.querySelector("#inactive-fade").value = validFade(
      settings.inactiveFade,
    );
    const modelFontRow = document.querySelector("#model-font-row");
    const thinkingFontRow = document.querySelector("#thinking-font-row");
    const shortcutFontRow = document.querySelector("#shortcut-font-row");
    modelFontRow.hidden = fit || kind === "thinking" || kind === "shortcut";
    thinkingFontRow.hidden = fit || kind === "model" || kind === "shortcut";
    shortcutFontRow.hidden = fit || kind !== "shortcut";
    document.querySelector("#model-font-size").value = validFontSize(
      settings.modelFontSize,
      21,
    );
    document.querySelector("#thinking-font-size").value = validFontSize(
      settings.thinkingFontSize,
      hasPresetLayout() ? 18 : 21,
    );
    document.querySelector("#shortcut-font-size").value = validFontSize(
      settings.shortcutFontSize,
      18,
    );
  }

  function hasPresetLayout() {
    return kind === "preset" || kind === "single";
  }

  // Same default and range as the plug-in key renderer.
  function validFade(value) {
    return Number.isFinite(value)
      ? Math.max(0, Math.min(100, Math.round(value)))
      : 75;
  }

  function validFontSize(value, fallback) {
    return Number.isFinite(value)
      ? Math.max(10, Math.min(48, Math.round(value)))
      : fallback;
  }

  const fallbackStyle = {
    backgroundColor: "#303030",
    borderColor: "#A3A3A3",
    fontColor: "#F5F5F5",
  };

  function withDefaults(value) {
    const model = value?.model || "";
    return {
      effort: value?.effort || "medium",
      label: value?.label || (model ? modelLabel(model) : "Model"),
      model,
    };
  }

  // Draws a value with the plug-in key renderer, as the key shows it while the
  // task uses that value. `inactive` shows a Single Preset key while the task
  // uses other values.
  function previewImage(value, style, inactive) {
    const preview = window.CodexPreview;
    const keyStyle = style || fallbackStyle;
    if (kind === "shortcut")
      return preview.renderShortcutKey(
        {
          label: value.label || "Review",
          shortcut: value.shortcut || "review",
        },
        keyStyle,
        undefined,
        settings,
      );
    const current = withDefaults(value);
    if (kind === "single")
      return preview.renderSingleKey(
        current,
        !inactive,
        keyStyle,
        undefined,
        settings,
      );
    const cycle = values().filter(isEnabled);
    const position = cycle.indexOf(value);
    const target =
      cycle.length > 1 && position >= 0
        ? cycle[(position + 1) % cycle.length]
        : cycle[0];
    return preview.renderKey(
      kind,
      {
        effort: current.effort,
        hostId: "",
        model: current.model,
        threadId: "",
      },
      target && withDefaults(target),
      keyStyle,
      undefined,
      settings,
      current,
    );
  }

  function refreshPreviews() {
    for (const picker of pickers) picker.refresh();
  }

  function styleRow(container, value, index) {
    if (!value.styleId) {
      value.styleId = lib.cycleStyleId(index);
      save();
    }
    const previews =
      kind === "single"
        ? [
            (style) => previewImage(value, style, false),
            (style) => previewImage(value, style, true),
          ]
        : [(style) => previewImage(value, style, false)];
    const picker = lib.stylePicker({
      catalog,
      onSelect: (styleId) => {
        value.styleId = styleId;
        render();
        save();
      },
      previews,
      styleId: value.styleId,
    });
    pickers.push(picker);
    container.append(lib.fieldRow("Colors", picker.element, "style-field"));
  }

  function render() {
    const scroll = window.scrollY;
    const container = document.querySelector("#choices");
    container.replaceChildren();
    pickers = [];
    values().forEach((value, index) => {
      const choice = document.createElement("section");
      choice.className = "choice";
      choice.classList.toggle("off", !isEnabled(value));
      if (kind === "shortcut") {
        shortcutRow(choice, value);
        inputRow(choice, "Label", "label", value, "Short key label");
      } else if (kind !== "thinking")
        inputRow(
          choice,
          hasPresetLayout() ? "Model label" : "Label",
          "label",
          value,
          value.model ? modelLabel(value.model) : "Sol",
        );
      if (kind !== "thinking" && kind !== "shortcut")
        inputRow(choice, "Model", "model", value, "gpt-5.6-sol");
      if (kind !== "model" && kind !== "shortcut") thinkingRow(choice, value);
      styleRow(choice, value, index);
      if (singleValue()) {
        container.append(choice);
        return;
      }
      const buttons = lib.choiceControls({
        count: values().length,
        enabled: isEnabled(value),
        enabledCount: values().filter(isEnabled).length,
        index,
        onMove: (from, to) => {
          lib.swap(values(), from, to);
          render();
          save();
        },
        onRemove: (position) => {
          values().splice(position, 1);
          render();
          save();
        },
        onToggle: (enabled) => {
          if (enabled) delete value.enabled;
          else value.enabled = false;
          render();
          save();
        },
      });
      choice.append(buttons);
      container.append(choice);
    });
    renderSuggestions();
    window.scrollTo(0, scroll);
  }

  // The models that tasks used and that this key does not have yet.
  function renderSuggestions() {
    const element = document.querySelector("#suggestions");
    const models =
      kind === "model" || kind === "preset"
        ? recentModels.filter(
            (model) =>
              !values().some(
                (value) => comparable(value?.model) === comparable(model),
              ),
          )
        : [];
    const full = values().length >= 20;
    const key = `${full}\n${models.join("\n")}`;
    if (key === suggestionKey) return;
    suggestionKey = key;
    element.replaceChildren(
      ...models.map((model) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "suggestion";
        button.textContent = `+ ${modelLabel(model)}`;
        button.title = model;
        button.disabled = full;
        button.addEventListener("click", () => addValue(model));
        return button;
      }),
    );
    element.hidden = models.length === 0;
  }

  function addValue(model = currentState?.model || "") {
    if (singleValue()) return;
    if (values().length >= 20) return;
    const styleId = lib.cycleStyleId(values().length);
    const effort =
      currentState?.effort && currentState.effort !== "default"
        ? currentState.effort
        : "";
    const value =
      kind === "model"
        ? { label: model ? modelLabel(model) : "", model, styleId }
        : kind === "thinking"
          ? { label: effortLabel(effort), effort, styleId }
          : { label: model ? modelLabel(model) : "", model, effort, styleId };
    if (values().some((item) => identity(item) === identity(value))) {
      value.model = kind === "thinking" ? undefined : "";
      value.effort = kind === "model" ? undefined : "";
      value.label = "";
    }
    values().push(value);
    render();
    save();
    shareValue(value);
    document
      .querySelector("#choices .choice:last-child")
      ?.scrollIntoView({ block: "nearest" });
  }

  document.querySelector("#add").addEventListener("click", () => addValue());

  for (const [selector, setting] of [
    ["#show-title", "showTitle"],
    ["#fit-text", "fitText"],
    ["#show-next", "showNext"],
  ]) {
    document.querySelector(selector).addEventListener("change", (event) => {
      settings[setting] = event.currentTarget.checked;
      renderDisplayOptions();
      render();
      save();
    });
  }

  for (const [selector, setting] of [
    ["#model-font-size", "modelFontSize"],
    ["#thinking-font-size", "thinkingFontSize"],
    ["#shortcut-font-size", "shortcutFontSize"],
  ]) {
    document.querySelector(selector).addEventListener("change", (event) => {
      const fallback =
        setting === "shortcutFontSize"
          ? 18
          : setting === "modelFontSize" || !hasPresetLayout()
            ? 21
            : 18;
      const value = validFontSize(event.currentTarget.valueAsNumber, fallback);
      event.currentTarget.value = value;
      settings[setting] = value;
      render();
      save();
    });
  }

  document
    .querySelector("#inactive-fade")
    .addEventListener("change", (event) => {
      const value = validFade(event.currentTarget.valueAsNumber);
      event.currentTarget.value = value;
      settings.inactiveFade = value;
      render();
      save();
    });
})();
