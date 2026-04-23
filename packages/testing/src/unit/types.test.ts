import { describe, expect, it } from "vitest";
import { toOrbitUserId, type OrbitUserId } from "@packages/types";
import { TEST_CLERK_SUB, testOrbitUserId } from "../index";

describe("toOrbitUserId", () => {
  it("brands a non-empty string", () => {
    const id = toOrbitUserId("sub_123");
    expect(String(id)).toBe("sub_123");
  });
});

describe("testOrbitUserId", () => {
  it("returns a stable id by default", () => {
    const a: OrbitUserId = testOrbitUserId();
    const b: OrbitUserId = testOrbitUserId();
    expect(a).toBe(b);
    expect(String(a)).toBe(TEST_CLERK_SUB);
  });

  it("accepts an override", () => {
    expect(String(testOrbitUserId("user_custom"))).toBe("user_custom");
  });
});
