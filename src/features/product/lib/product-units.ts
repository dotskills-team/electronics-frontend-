import type { Product, ProductUnit } from "@/types/product";
import type { Unit } from "@/types/unit";

/**
 * One unit a product line can be bought/sold in.
 * `unitId` "" = the product's base unit (factor 1).
 */
export interface UnitOption {
  unitId: string;
  name: string;
  code?: string;
  factor: number;
  isBase: boolean;
  /** Price of ONE of this unit set on the product (null = base price x factor). */
  salePrice: number | null;
  wholesalePrice: number | null;
}

/**
 * The units offered for a product, in this order: its base unit, its own
 * units (ProductUnit — e.g. screws "Packet = 100", with their own prices),
 * then company-wide units that convert directly to its base unit ("Dozen =
 * 12 Piece") unless the product already defines that unit itself.
 * Mirrors the backend lookup order (UnitConversionService.resolveProductUnit).
 */
export function productUnitOptions(
  product: Pick<Product, "baseUnitId"> & { productUnits?: ProductUnit[] },
  companyUnits: Unit[],
): UnitOption[] {
  const base = companyUnits.find((u) => u.id === product.baseUnitId);
  const own = product.productUnits ?? [];
  const ownIds = new Set(own.map((u) => u.unitId));
  return [
    {
      unitId: "",
      name: base?.name ?? "",
      code: base?.code,
      factor: 1,
      isBase: true,
      salePrice: null,
      wholesalePrice: null,
    },
    ...own.map((u) => ({
      unitId: u.unitId,
      name: u.unit.name,
      code: u.unit.code,
      factor: Number(u.conversionFactor),
      isBase: false,
      salePrice: u.salePrice === null ? null : Number(u.salePrice),
      wholesalePrice: u.wholesalePrice === null ? null : Number(u.wholesalePrice),
    })),
    ...companyUnits
      .filter((u) => u.baseUnitId === product.baseUnitId && !ownIds.has(u.id))
      .map((u) => ({
        unitId: u.id,
        name: u.name,
        code: u.code,
        factor: Number(u.conversionFactor),
        isBase: false,
        salePrice: null,
        wholesalePrice: null,
      })),
  ];
}

/**
 * Price of ONE of a line's unit — exact mirror of the backend's
 * unit-pricing.util.ts, so the POS total always equals the server's total:
 *
 *   base unit:  retail = base price; wholesale = base wholesale, else retail
 *   other unit: retail = the unit's own price, else base x factor
 *               wholesale = the unit's own wholesale, else base wholesale x
 *               factor, else that unit's retail
 *   variant lines ignore the product's unit / wholesale prices.
 */
export function unitPrice(input: {
  baseSalePrice: number;
  baseWholesalePrice: number | null;
  unit: Pick<UnitOption, "factor" | "isBase" | "salePrice" | "wholesalePrice">;
  isVariant: boolean;
  wholesale: boolean;
}): number {
  const { baseSalePrice, unit } = input;
  if (input.isVariant) return baseSalePrice * unit.factor;
  if (unit.isBase) {
    return input.wholesale && input.baseWholesalePrice !== null ? input.baseWholesalePrice : baseSalePrice;
  }
  const retail = unit.salePrice ?? baseSalePrice * unit.factor;
  if (!input.wholesale) return retail;
  if (unit.wholesalePrice !== null) return unit.wholesalePrice;
  if (input.baseWholesalePrice !== null) return input.baseWholesalePrice * unit.factor;
  return retail;
}
