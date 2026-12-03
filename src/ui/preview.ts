/**
 * The browser bundle of the property inspector. It draws the key previews
 * with the same renderer as the keys, and has the shared inspector parts.
 */
export * as inspector from "@courcelle/streamdeck-shared/inspector";
export { modelLabel } from "../domain/model-label";
export { renderKey, renderShortcutKey, renderSingleKey } from "./key-renderer";
