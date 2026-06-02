import { describe, expect, it } from "vitest";
import { createDefaultSettings, validateSettings } from "../src/index";

describe("settings", () => {
  it("creates approved defaults", () => {
    expect(createDefaultSettings()).toEqual({
      mode: "easy",
      maxPlayers: 8,
      globalLives: 3,
      turnTimerSeconds: 15
    });
  });

  it("rejects invalid settings", () => {
    expect(() =>
      validateSettings({
        mode: "hard",
        maxPlayers: 9,
        globalLives: 3,
        turnTimerSeconds: 15
      })
    ).toThrow();
  });
});
