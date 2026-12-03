import streamDeck from "@elgato/streamdeck";
import { StyleService } from "@courcelle/streamdeck-shared/plugin";

import type { PluginGlobalSettings } from "../domain/styles";
import {
  addToCatalog,
  type CatalogAdditions,
  sanitizeCatalog,
  type ValueCatalog,
} from "../domain/catalog";
import { sanitizeCodexRoute, type CodexRoute } from "../domain/route";

/** The global settings: custom colors, the value catalog, and the last route. */
class CodexStyleService extends StyleService<PluginGlobalSettings> {
  readonly #catalogListeners = new Set<() => void>();

  get catalog(): ValueCatalog {
    return sanitizeCatalog(this.settings.valueCatalog);
  }

  get lastRoute(): CodexRoute | undefined {
    return sanitizeCodexRoute(this.settings.lastRoute);
  }

  onCatalogChange(listener: () => void): () => void {
    this.#catalogListeners.add(listener);
    return () => this.#catalogListeners.delete(listener);
  }

  /** Adds the models and thinking levels that a key uses to the catalog. */
  addToCatalog(additions: CatalogAdditions): Promise<void> {
    if (!addToCatalog(this.catalog, additions)) return Promise.resolve();
    return this.updateSettings((settings) => {
      const next = addToCatalog(
        sanitizeCatalog(settings.valueCatalog),
        additions,
      );
      return next ? { ...settings, valueCatalog: next } : settings;
    });
  }

  saveLastRoute(route: CodexRoute | undefined): Promise<void> {
    const sanitized = sanitizeCodexRoute(route);
    const current = this.lastRoute;
    if (
      current?.hostId === sanitized?.hostId &&
      current?.threadId === sanitized?.threadId
    )
      return Promise.resolve();
    return this.updateSettings((settings) => ({
      ...settings,
      lastRoute: sanitized,
    }));
  }

  protected override applied(
    previous: PluginGlobalSettings,
    next: PluginGlobalSettings,
  ): void {
    if (
      JSON.stringify(previous.valueCatalog ?? null) !==
      JSON.stringify(next.valueCatalog ?? null)
    )
      for (const listener of this.#catalogListeners) listener();
  }
}

export const styleService = new CodexStyleService(streamDeck);
