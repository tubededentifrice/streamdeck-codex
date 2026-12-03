import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const uiDirectory = new URL(
  "../com.courcelle.codex-controls.sdPlugin/ui/",
  import.meta.url,
);
const require = createRequire(import.meta.url);

describe("property inspector visibility", () => {
  it("hides the add button for the single-value actions", () => {
    const script = readFileSync(new URL("action.js", uiDirectory), "utf8");
    const page = readFileSync(new URL("action.html", uiDirectory), "utf8");
    const styles = readFileSync(
      require.resolve("@courcelle/streamdeck-shared/inspector.css"),
      "utf8",
    );

    expect(script).toContain(
      'const singleValue = () => kind === "shortcut" || kind === "single";',
    );
    expect(script).toContain(
      'document.querySelector(".add-row").hidden = singleValue();',
    );
    expect(page).toContain('href="../bin/inspector.css"');
    expect(styles).toMatch(/\[hidden\]\s*{\s*display:\s*none\s*!important;/);
  });
});
