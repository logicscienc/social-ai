import { describe, it, expect } from "vitest";
import { findUnsupportedClaims } from "../src/lib/claims";

describe("claim validation", () => {
  it("flags claims the business never made", () => {
    expect(findUnsupportedClaims("The best cake, 50% off", "A home bakery")).toHaveLength(2);
  });
  it("allows claims found in the business details", () => {
    expect(findUnsupportedClaims("Get 50% off", "We offer 50% off on Sundays")).toEqual([]);
  });
  it("accepts normal text", () => {
    expect(findUnsupportedClaims("Fresh cakes for Christmas", "A home bakery")).toEqual([]);
  });
});