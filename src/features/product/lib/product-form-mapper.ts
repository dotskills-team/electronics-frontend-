import type { ProductFormValues } from "@/features/product/schemas/product.schema";

export interface ProductMutationPayload {
  sku?: string;
  name: string;
  categoryId?: string;
  baseUnitId: string;
  barcode?: string;
  costPrice?: number;
  salePrice?: number;
  reorderLevel?: number;
  sellByWeight: boolean;
  /** `null` (not undefined) so an Edit can explicitly clear an existing warranty; the backend treats null/0 as "no warranty". */
  warrantyMonths: number | null;
  warrantyType: "WARRANTY" | "GUARANTEE" | null;
  /** Base-unit price for WHOLESALE customers; null removes it. */
  wholesalePrice?: number | null;
  /** The product's other units (replaces the whole list when sent). */
  units?: { unitId: string; conversionFactor: number; salePrice: number | null; wholesalePrice: number | null }[];
  /** Shelf code per branch; `null` removes that branch's code. */
  binLocations?: { locationId: string; binCode: string | null }[];
}

export function toProductPayload(values: ProductFormValues): ProductMutationPayload {
  const warrantyMonths = values.warrantyMonths ? Number(values.warrantyMonths) : 0;
  return {
    sku: values.sku.trim(),
    name: values.name.trim(),
    categoryId: values.categoryId || undefined,
    baseUnitId: values.baseUnitId,
    barcode: values.barcode?.trim() || undefined,
    costPrice: values.costPrice ? Number(values.costPrice) : undefined,
    salePrice: values.salePrice ? Number(values.salePrice) : undefined,
    reorderLevel: values.reorderLevel ? Number(values.reorderLevel) : undefined,
    sellByWeight: values.sellByWeight,
    warrantyMonths: warrantyMonths > 0 ? warrantyMonths : null,
    warrantyType: warrantyMonths > 0 ? (values.warrantyType ?? "WARRANTY") : null,
    wholesalePrice: values.wholesalePrice?.trim() ? Number(values.wholesalePrice) : null,
    // Always sent from the form (it shows the full list), so a removed row is removed.
    units: (values.units ?? []).map((unit) => ({
      unitId: unit.unitId,
      conversionFactor: Number(unit.conversionFactor),
      salePrice: unit.salePrice?.trim() ? Number(unit.salePrice) : null,
      wholesalePrice: unit.wholesalePrice?.trim() ? Number(unit.wholesalePrice) : null,
    })),
    // Every branch shown in the form is sent, so clearing a box removes that code.
    // No branch boxes at all (no branches) -> the field is left out.
    binLocations:
      values.binCodes && Object.keys(values.binCodes).length > 0
        ? Object.entries(values.binCodes).map(([locationId, code]) => ({
            locationId,
            binCode: code.trim() ? code.trim() : null,
          }))
        : undefined,
  };
}
