import { pluginBuild } from "@courcelle/streamdeck-shared/rollup";

export default pluginBuild({
  sdPlugin: "com.courcelle.codex-controls.sdPlugin",
  // The key renderer and the shared inspector parts for the property inspector.
  inspector: {
    file: "preview.js",
    input: "src/ui/preview.ts",
    name: "CodexPreview",
  },
});
