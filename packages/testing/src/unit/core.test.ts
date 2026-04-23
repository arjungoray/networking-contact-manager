import { describe, expect, it } from "vitest";
import { assertNever, displayUserId, ORBIT_APP_NAME } from "@packages/core";
import { testOrbitUserId } from "../index";
import { toOrbitUserId } from "@packages/types";

describe("ORBIT_APP_NAME", () => {
  it("is defined", () => {
    expect(ORBIT_APP_NAME).toBe("Orbit");
  });
});

describe("assertNever", () => {
  it("throws for unreachable branches", () => {
    expect(() => assertNever(undefined as never)).toThrow(/unexpected branch/);
  });
});

describe("displayUserId", () => {
  it("stringifies a branded id", () => {
    const id = testOrbitUserId();
    expect(displayUserId(id)).toBe(String(id));
  });

  it("stringifies a plain string", () => {
    expect(displayUserId("plain")).toBe("plain");
  });

  it("stringifies a freshly branded value", () => {
    const id = toOrbitUserId("x");
    expect(displayUserId(id)).toBe("x");
  });
});
