import { describe, expect, it } from "vitest";

import { createProductSchema } from "./product.schema";

const messages = {
  skuRequired: "sku-required",
  skuLength: "sku-length",
  nameRequired: "name-required",
  nameLength: "name-length",
  baseUnitRequired: "base-unit-required",
  pricePositive: "price-positive",
  warrantyMonthsInvalid: "warranty-months-invalid",
  binCodeInvalid: "bin-code-invalid",
  unitRequired: "unit-required",
  unitFactorInvalid: "unit-factor-invalid",
  unitDuplicate: "unit-duplicate",
  unitIsBase: "unit-is-base",
};
const schema = createProductSchema(messages);
const baseUnitId = "11111111-1111-1111-1111-111111111111";

describe("createProductSchema", () => {
  describe("units (the product's own units)", () => {
    const base = { sku: "SCREW", name: "Screw", baseUnitId, sellByWeight: false };
    const row = (over: Record<string, string>) => ({ unitId: "packet", conversionFactor: "100", salePrice: "", wholesalePrice: "", ...over });
    const issues = (units: unknown[]) => schema.safeParse({ ...base, units }).error?.issues.map((i) => i.message) ?? [];

    it("accepts a valid unit with or without its own prices", () => {
      expect(issues([row({}), row({ unitId: "box", conversionFactor: "12.5", salePrice: "170", wholesalePrice: "150" })])).toEqual([]);
    });
    it("rejects a missing unit, a zero/negative/garbage rate, the base unit and duplicates", () => {
      expect(issues([row({ unitId: "" })])).toContain("unit-required");
      expect(issues([row({ conversionFactor: "0" })])).toContain("unit-factor-invalid");
      expect(issues([row({ conversionFactor: "-5" })])).toContain("unit-factor-invalid");
      expect(issues([row({ conversionFactor: "abc" })])).toContain("unit-factor-invalid");
      expect(issues([row({ unitId: baseUnitId })])).toContain("unit-is-base");
      expect(issues([row({}), row({})])).toContain("unit-duplicate");
    });
  });

  describe("binCodes (shelf code per branch)", () => {
    const base = { sku: "BULB", name: "LED Bulb", baseUnitId, sellByWeight: false };
    const branch = "33333333-3333-3333-3333-333333333333";

    it("accepts valid codes and empty boxes", () => {
      expect(schema.safeParse({ ...base, binCodes: { [branch]: "a-2-3", other: "" } }).success).toBe(true);
    });

    it("rejects a wrong code on that branch field", () => {
      const result = schema.safeParse({ ...base, binCodes: { [branch]: "A1-1" } });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toEqual(["binCodes", branch]);
      expect(result.error?.issues[0].message).toBe("bin-code-invalid");
    });
  });

  it("accepts a minimal valid payload", () => {
    expect(schema.safeParse({ sku: "RICE-5KG", name: "Rice 5kg", baseUnitId, sellByWeight: false }).success).toBe(
      true,
    );
  });

  it("accepts a full payload", () => {
    expect(
      schema.safeParse({
        sku: "RICE-5KG",
        name: "Rice 5kg",
        categoryId: "22222222-2222-2222-2222-222222222222",
        baseUnitId,
        barcode: "8901234567890",
        costPrice: "50",
        salePrice: "60",
        reorderLevel: "10",
        sellByWeight: true,
      }).success,
    ).toBe(true);
  });

  it("rejects a missing sku", () => {
    expect(schema.safeParse({ name: "Rice", baseUnitId, sellByWeight: false }).success).toBe(false);
  });

  it("rejects a missing name", () => {
    expect(schema.safeParse({ sku: "RICE", baseUnitId, sellByWeight: false }).success).toBe(false);
  });

  it("rejects a missing baseUnitId", () => {
    expect(schema.safeParse({ sku: "RICE", name: "Rice", sellByWeight: false }).success).toBe(false);
  });

  it("rejects a negative costPrice", () => {
    expect(
      schema.safeParse({ sku: "RICE", name: "Rice", baseUnitId, costPrice: "-1", sellByWeight: false }).success,
    ).toBe(false);
  });

  it("accepts whole-number warranty months from 0 to 240, or blank", () => {
    for (const warrantyMonths of ["", "0", "12", "240"]) {
      expect(
        schema.safeParse({ sku: "P", name: "Phone", baseUnitId, sellByWeight: false, warrantyMonths }).success,
      ).toBe(true);
    }
  });

  it("rejects warranty months that are negative, fractional, non-numeric or above 240", () => {
    for (const warrantyMonths of ["-1", "1.5", "abc", "241"]) {
      expect(
        schema.safeParse({ sku: "P", name: "Phone", baseUnitId, sellByWeight: false, warrantyMonths }).success,
      ).toBe(false);
    }
  });

  it("accepts blank optional price fields", () => {
    expect(
      schema.safeParse({
        sku: "RICE",
        name: "Rice",
        baseUnitId,
        costPrice: "",
        salePrice: "",
        reorderLevel: "",
        sellByWeight: false,
      }).success,
    ).toBe(true);
  });
});
