import {
  alphabeticBaseline,
  type DisplayOptions as SharedDisplayOptions,
  escapeXml,
  fitSize,
  clip,
  fontSize,
  FONT_FAMILY,
  keySvg,
  renderErrorKey,
  renderSingleValueKey,
  renderStatusKey,
  renderValueKey,
} from "@courcelle/streamdeck-shared/key";
import type { KeyStyle } from "@courcelle/streamdeck-shared/styles";

import { modelLabel } from "../domain/model-label";
import {
  type ActionKind,
  type CodexState,
  type ModelChoice,
  type PresetChoice,
  type SettingsActionKind,
  type ShortcutChoice,
  type ShortcutId,
  type ThinkingChoice,
} from "../domain/settings";

type DisplayOptions = SharedDisplayOptions & {
  modelFontSize?: number;
  thinkingFontSize?: number;
};

const COLORS: Record<ActionKind, string> = {
  model: "#2f80ed",
  preset: "#7b61ff",
  shortcut: "#34d399",
  single: "#a78bfa",
  thinking: "#f2994a",
};

function titleOf(kind: ActionKind): string {
  return kind === "single" ? "PRESET" : kind.toUpperCase();
}

function currentLines(
  kind: SettingsActionKind,
  state: CodexState,
  choice: ModelChoice | ThinkingChoice | PresetChoice | undefined,
): [string, string?] {
  const model = (choice as ModelChoice | PresetChoice | undefined)?.label;
  const label = (model ?? modelLabel(state.model)).toUpperCase();
  if (kind === "model") return [label];
  if (kind === "thinking") return [state.effort.toUpperCase()];
  return [label, state.effort.toUpperCase()];
}

function nextLines(
  kind: SettingsActionKind,
  choice: ModelChoice | ThinkingChoice | PresetChoice | undefined,
): string[] {
  if (!choice) return ["NO CHOICES"];
  if (kind === "preset") {
    const preset = choice as PresetChoice;
    return [preset.label.toUpperCase(), preset.effort.toUpperCase()];
  }
  if (kind === "thinking")
    return [(choice as ThinkingChoice).effort.toUpperCase()];
  return [(choice as ModelChoice).label.toUpperCase()];
}

/** Shows the current value and, at the bottom, the value of the next press. */
export function renderKey(
  kind: SettingsActionKind,
  state: CodexState,
  next: ModelChoice | ThinkingChoice | PresetChoice | undefined,
  style?: KeyStyle,
  borderColor?: string,
  display: DisplayOptions = {},
  current?: ModelChoice | ThinkingChoice | PresetChoice,
): string {
  const [primary, secondary] = currentLines(kind, state, current);
  return renderValueKey({
    accent: COLORS[kind],
    borderColor,
    display,
    next: nextLines(kind, next),
    primary,
    primarySize:
      kind === "thinking"
        ? fontSize(display.thinkingFontSize, 21)
        : fontSize(display.modelFontSize, 21),
    secondary,
    secondarySize: fontSize(display.thinkingFontSize, 18),
    style,
    title: titleOf(kind),
  });
}

/**
 * A single preset key always shows its own preset. While the task uses other
 * values, the key fades by `inactiveFade` percent and has no border.
 */
export function renderSingleKey(
  preset: PresetChoice,
  active: boolean,
  style?: KeyStyle,
  borderColor?: string,
  display: DisplayOptions & { inactiveFade?: number } = {},
): string {
  return renderSingleValueKey({
    accent: COLORS.single,
    active,
    borderColor,
    display,
    primary: preset.label.toUpperCase(),
    primarySize: fontSize(display.modelFontSize, 21),
    secondary: preset.effort.toUpperCase(),
    secondarySize: fontSize(display.thinkingFontSize, 18),
    style,
    title: titleOf("single"),
  });
}

function shortcutIcon(
  shortcut: ShortcutId,
  color: string,
  background: string,
): string {
  if (shortcut === "terminal")
    return `<polygon points="47,47 66,62 47,77 47,69 57,62 47,55" fill="${color}"/><rect x="67" y="74" width="28" height="6" rx="3" fill="${color}"/>`;
  if (shortcut === "browser")
    return `<circle cx="72" cy="62" r="26" fill="${color}"/><circle cx="72" cy="62" r="20" fill="${background}"/><ellipse cx="72" cy="62" rx="10" ry="23" fill="${color}"/><ellipse cx="72" cy="62" rx="6" ry="20" fill="${background}"/><rect x="47" y="60" width="50" height="4" fill="${color}"/>`;
  if (shortcut === "files")
    return `<polygon points="40,48 65,48 72,55 104,55 104,87 40,87" fill="${color}"/><rect x="46" y="62" width="52" height="19" rx="2" fill="${background}"/>`;
  if (shortcut === "side-chat")
    return `<polygon points="40,43 89,43 89,75 60,75 46,86 46,75 40,75" fill="${color}"/><polygon points="70,57 104,57 104,83 91,83 79,92 79,83 70,83" fill="${color}"/><rect x="75" y="62" width="24" height="16" rx="2" fill="${background}"/>`;
  return `<rect x="41" y="46" width="29" height="35" rx="3" fill="${color}"/><rect x="74" y="46" width="29" height="35" rx="3" fill="${color}"/><rect x="47" y="54" width="17" height="4" rx="2" fill="${background}"/><rect x="47" y="63" width="12" height="4" rx="2" fill="${background}"/><rect x="80" y="54" width="17" height="4" rx="2" fill="${background}"/><rect x="80" y="63" width="12" height="4" rx="2" fill="${background}"/>`;
}

export function renderShortcutKey(
  current: ShortcutChoice,
  style?: KeyStyle,
  borderColor?: string,
  display: DisplayOptions & { shortcutFontSize?: number } = {},
): string {
  const showTitle = display.showTitle === true;
  const accent = style?.borderColor ?? COLORS.shortcut;
  const font = style?.fontColor ?? "#ffffff";
  const background = style?.backgroundColor ?? "#101319";
  const fit = display.fitText !== false;
  const text = current.label.toUpperCase();
  const labelSize = fit
    ? fitSize(text, 22)
    : fontSize(display.shortcutFontSize, 18);
  const label = fit ? clip(text, labelSize) : text.slice(0, 18);
  const titleHeight = 15 * 0.7;
  const iconHeight = 56;
  const labelHeight = labelSize * 0.7;
  const totalHeight =
    iconHeight + labelHeight + 4 + (showTitle ? titleHeight + 6 : 0);
  let top = 72 - totalHeight / 2;
  const headerCenter = showTitle ? top + titleHeight / 2 : undefined;
  if (showTitle) top += titleHeight + 6;
  const iconCenter = top + iconHeight / 2;
  top += iconHeight + 4;
  const labelCenter = top + labelHeight / 2;
  const headerMarkup = showTitle
    ? `<text x="72" y="${alphabeticBaseline(headerCenter!, 15)}" text-anchor="middle" fill="${font}" font-family="${FONT_FAMILY}" font-size="15" font-weight="800" letter-spacing="1.2">SHORTCUT</text>`
    : "";
  return keySvg(
    `
		${headerMarkup}
		<g transform="translate(0 ${Number((iconCenter - 62).toFixed(2))})">${shortcutIcon(current.shortcut, font, background)}</g>
		<text x="72" y="${alphabeticBaseline(labelCenter, labelSize)}" text-anchor="middle" fill="${font}" font-family="${FONT_FAMILY}" font-size="${labelSize}" font-weight="800">${escapeXml(label)}</text>
	`,
    borderColor ?? accent,
    style?.backgroundColor,
  );
}

export function renderLoading(
  kind: ActionKind,
  status = "UPDATING…",
  display: DisplayOptions = {},
): string {
  const inactive = status === "NOT IN ACTIVE CHAT";
  return renderStatusKey({
    accent: COLORS[kind],
    emphasis: inactive,
    lines: inactive ? ["NOT IN", "ACTIVE", "CHAT"] : [status],
    title: display.showTitle === true ? titleOf(kind) : undefined,
  });
}

export function renderError(
  kind: ActionKind,
  error: unknown,
  context: "refresh" | "update" = "refresh",
  display: DisplayOptions = {},
): string {
  const message = error instanceof Error ? error.message : "Unknown error";
  const code =
    error && typeof error === "object" && "code" in error
      ? error.code
      : undefined;
  if (code === "resolving-task")
    return renderLoading(kind, "NOT IN ACTIVE CHAT", display);

  const short =
    code === "accessibility"
      ? "ALLOW ACCESS"
      : code === "select-task" || message.includes("Select a task")
        ? "SELECT CHAT"
        : code === "task-state-unavailable"
          ? "CHAT UNREADY"
          : kind === "shortcut" && message.includes("not available")
            ? "UNAVAILABLE"
            : message.includes("choice") ||
                (kind === "shortcut" && message.includes("shortcut"))
              ? "CHECK SETTINGS"
              : context === "update" && code !== "offline"
                ? kind === "shortcut"
                  ? "OPEN FAILED"
                  : "UPDATE FAILED"
                : "APP OFFLINE";
  return renderErrorKey(
    short,
    display.showTitle === true ? titleOf(kind) : undefined,
  );
}
