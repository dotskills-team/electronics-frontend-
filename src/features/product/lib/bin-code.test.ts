import { describe, expect, it } from "vitest";

import { banglaOrdinal, describeBinCode, parseBinCode } from "./bin-code";

describe("parseBinCode", () => {
  it.each([
    ["A-1-1", "A-1-1"],
    ["a-2-3", "A-2-3"],
    [" b - 01 - 07 ", "B-1-7"],
    ["A-১-২", "A-1-2"],
    ["Z-99-99", "Z-99-99"],
  ])("accepts %s as %s", (input, code) => {
    expect(parseBinCode(input)?.code).toBe(code);
  });

  it.each(["", "A", "A-1", "A-1-1-1", "AA-1-1", "A-0-1", "A-1-100", "A 1 1", "অ-1-1"])("rejects %s", (input) => {
    expect(parseBinCode(input)).toBeNull();
  });
});

describe("describeBinCode", () => {
  it("matches the shop's own examples in Bangla", () => {
    expect(describeBinCode(parseBinCode("A-1-1")!, "bn")).toBe("A র‍্যাক, ১ম তাক, ১ম খোপ");
    expect(describeBinCode(parseBinCode("A-2-3")!, "bn")).toBe("A র‍্যাক, ২য় তাক, ৩য় খোপ");
  });

  it("uses Bangla ordinals beyond ten", () => {
    expect(banglaOrdinal(4)).toBe("৪র্থ");
    expect(banglaOrdinal(6)).toBe("৬ষ্ঠ");
    expect(banglaOrdinal(12)).toBe("১২তম");
  });

  it("describes in English", () => {
    expect(describeBinCode(parseBinCode("C-12-3")!, "en")).toBe("Rack C, 12th shelf, 3rd bin");
    expect(describeBinCode(parseBinCode("A-21-22")!, "en")).toBe("Rack A, 21st shelf, 22nd bin");
  });
});
