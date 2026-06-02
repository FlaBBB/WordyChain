import { describe, expect, it } from "vitest";
import {
  getPlayerDangerTier,
  getRoundPressureLabel,
  getTimerUrgency
} from "../src/lib/ui/presentation";

describe("getPlayerDangerTier", () => {
  it("marks three lives as aman", () => {
    expect(getPlayerDangerTier({ globalLives: 3, status: "active" })).toBe("aman");
  });

  it("marks two lives as rawan", () => {
    expect(getPlayerDangerTier({ globalLives: 2, status: "active" })).toBe("rawan");
  });

  it("marks one life as kritis", () => {
    expect(getPlayerDangerTier({ globalLives: 1, status: "active" })).toBe("kritis");
  });
});

describe("getTimerUrgency", () => {
  it("returns calm above eight seconds", () => {
    expect(getTimerUrgency(12)).toBe("calm");
  });

  it("returns warning between four and eight seconds", () => {
    expect(getTimerUrgency(6)).toBe("warning");
  });

  it("returns critical at three seconds and below", () => {
    expect(getTimerUrgency(3)).toBe("critical");
  });
});

describe("getRoundPressureLabel", () => {
  it("translates remaining attempts into readable pressure copy", () => {
    expect(getRoundPressureLabel(5)).toBe("aman");
    expect(getRoundPressureLabel(3)).toBe("tekanan naik");
    expect(getRoundPressureLabel(1)).toBe("hampir gugur");
  });
});
