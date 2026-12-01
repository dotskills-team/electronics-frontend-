import { describe, expect, it } from "vitest";

import { productUnitOptions, unitPrice } from "./product-units";
import type { Unit } from "@/types/unit";

const unit = (id: string, name: string, baseUnitId: string | null, conversionFactor: string) =>
  ({ id, name, code: name.toUpperCase(), baseUnitId, conversionFactor }) as unknown as Unit;

const companyUnits = [
  unit("piece", "Piece", null, "1"),
  unit("dozen", "Dozen", "piece", "12"),
  unit("packet", "Packet", "piece", "10"), // company-wide packet = 10 ...
  unit("meter", "Meter", null, "1"),
];
// ... but THIS product's packet holds 100 and has its own prices.
const screw = {
  baseUnitId: "piece",
  productUnits: [
    {
      unitId: "packet",
      conversionFactor: "100",
      salePrice: "170",
      wholesalePrice: null,
      unit: { name: "Packet", code: "PKT" },
    },
  ],
};

describe("productUnitOptions", () => {
  it("base first, then the product's own units, then company units it does not override", () => {
    const options = productUnitOptions(screw, companyUnits);
    expect(options.map((o) => [o.name, o.factor])).toEqual([
      ["Piece", 1],
      ["Packet", 100],
      ["Dozen", 12],
    ]);
    expect(options[1].salePrice).toBe(170);
  });
});

describe("unitPrice (mirror of the server rule)", () => {
  const [base, packet, dozen] = productUnitOptions(screw, companyUnits);
  const line = { baseSalePrice: 2, baseWholesalePrice: 1.6, isVariant: false };

  it("retail", () => {
    expect(unitPrice({ ...line, unit: base, wholesale: false })).toBe(2);
    expect(unitPrice({ ...line, unit: packet, wholesale: false })).toBe(170);
    expect(unitPrice({ ...line, unit: dozen, wholesale: false })).toBe(24);
  });

  it("wholesale falls back: unit wholesale -> base wholesale x factor -> retail", () => {
    expect(unitPrice({ ...line, unit: base, wholesale: true })).toBe(1.6);
    expect(unitPrice({ ...line, unit: packet, wholesale: true })).toBeCloseTo(160);
    expect(unitPrice({ ...line, baseWholesalePrice: null, unit: packet, wholesale: true })).toBe(170);
  });

  it("variant lines ignore product-unit prices", () => {
    expect(unitPrice({ ...line, baseSalePrice: 3, isVariant: true, unit: packet, wholesale: true })).toBe(300);
  });
});
