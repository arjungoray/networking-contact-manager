import { describe, expect, it } from "vitest";
import { subjectToOrbitUserId } from "@packages/auth";
import { TEST_CLERK_SUB, testOrbitUserId } from "../index";

describe("subjectToOrbitUserId", () => {
  it("returns null for nullish or empty", () => {
    expect(subjectToOrbitUserId(null)).toBeNull();
    expect(subjectToOrbitUserId(undefined)).toBeNull();
    expect(subjectToOrbitUserId("")).toBeNull();
  });

  it("maps a Clerk subject to a stable Orbit user id", () => {
    const out = subjectToOrbitUserId(TEST_CLERK_SUB);
    expect(out).toEqual(testOrbitUserId());
  });
});
