import { describe, expect, it } from "vitest";
import { buildDemoReport, evaluateCommercialReadiness } from "../src/index.js";

describe("licenselint v0.6.0 evaluateCommercialReadiness", () => {
  it("flags strong-copyleft blockers and summarizes permissive vs review-needed packages", () => {
    const res = evaluateCommercialReadiness(buildDemoReport());
    expect(res.ready).toBe(false);
    expect(res.blockers.length).toBeGreaterThan(0);
    expect(res.summary).toContain("BLOCKED");
  });
});
