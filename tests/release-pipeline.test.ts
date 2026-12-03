import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const repositoryRoot = new URL("../", import.meta.url);

describe("release pipeline", () => {
  it("packages the plug-in with the shared package command", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("package.json", repositoryRoot), "utf8"),
    ) as { scripts: Record<string, string> };

    expect(manifest.scripts["package:plugin"]).toBe(
      "streamdeck-package com.courcelle.codex-controls.sdPlugin",
    );
  });

  it("checks every required submission image size", () => {
    const script = readFileSync(
      new URL("scripts/generate-publication-assets.mjs", repositoryRoot),
      "utf8",
    );

    expect(script).toContain(
      'verifyDimensions(join(marketplaceDirectory, "icon.png"), 288, 288);',
    );
    expect(script).toContain(
      'verifyDimensions(join(marketplaceDirectory, "thumbnail.png"), 1920, 960);',
    );
    expect(script).toContain('"03-shortcuts.png"');
  });
});
