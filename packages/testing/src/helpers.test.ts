import { describe, expect, it } from "vitest";
import { withOrbitTestPrefix } from "./index";

describe("withOrbitTestPrefix", () => {
  it("prefixes display names for test reports", () => {
    expect(withOrbitTestPrefix("user signs in")).toBe("Orbit: user signs in");
  });
});
