import { describe, expect, it } from "vitest";

import { NEUTRAL_STYLE } from "@courcelle/streamdeck-shared/styles";

import { activeStyleFor } from "../src/domain/styles";

const customStyle = {
  backgroundColor: "#112233",
  borderColor: "#AABBCC",
  fontColor: "#FFFFFF",
  id: "custom:night",
  name: "Night",
};

describe("active key style", () => {
  it("selects the style from the matching model row", () => {
    expect(
      activeStyleFor(
        "model",
        {
          models: [
            { model: "gpt-5.6-sol", styleId: "builtin:ocean" },
            { model: "gpt-5.6-luna", styleId: "custom:night" },
          ],
        },
        { effort: "high", model: "gpt-5.6-luna" },
        { customStyles: [customStyle] },
      ),
    ).toEqual(customStyle);
  });

  it("matches thinking by effort and presets by both values", () => {
    const state = { effort: "high", model: "gpt-5.6-luna" };
    expect(
      activeStyleFor(
        "thinking",
        { thinking: [{ effort: "high", styleId: "builtin:violet" }] },
        state,
      ).id,
    ).toBe("builtin:violet");
    expect(
      activeStyleFor(
        "preset",
        {
          presets: [
            {
              effort: "medium",
              model: "gpt-5.6-luna",
              styleId: "builtin:coral",
            },
            {
              effort: "high",
              model: "gpt-5.6-luna",
              styleId: "builtin:emerald",
            },
          ],
        },
        state,
      ).id,
    ).toBe("builtin:emerald");
  });

  it("uses the neutral style when no configured row matches", () => {
    expect(
      activeStyleFor(
        "model",
        { models: [{ model: "gpt-5.6-sol", styleId: "builtin:ocean" }] },
        { effort: "high", model: "gpt-5.6-luna" },
      ),
    ).toBe(NEUTRAL_STYLE);
  });

  it("uses the configured colors of a single preset key in each state", () => {
    const settings = {
      presets: [
        { effort: "high", model: "gpt-5.6-luna", styleId: "custom:night" },
      ],
    };
    const globals = { customStyles: [customStyle] };
    for (const state of [
      { effort: "high", model: "gpt-5.6-luna" },
      { effort: "medium", model: "gpt-5.6-sol" },
    ])
      expect(activeStyleFor("single", settings, state, globals).id).toBe(
        "custom:night",
      );
  });
});
