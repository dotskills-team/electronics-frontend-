import { z } from "zod";

import { parseBinCode } from "@/features/product/lib/bin-code";

/** Backend `CreateProductDto`/`UpdateProductDto` mirrored exactly (verified product/dto/product.dto.ts). `sku` is immutable after creation (not in `UpdateProductDto`). */
export interface ProductFormMessages {
  skuRequired: string;
  skuLength: string;
  nameRequired: string;
  nameLength: string;
  baseUnitRequired: string;
  pricePositive: string;
  warrantyMonthsInvalid: string;
  binCodeInvalid: string;
  unitRequired: string;
  unitFactorInvalid: string;
  unitDuplicate: string;
  unitIsBase: string;
}

export function createProductSchema(messages: ProductFormMessages) {
  return z.object({
    sku: z
      .string({ error: messages.skuRequired })
      .min(1, { error: messages.skuRequired })
      .max(60, { error: messages.skuLength }),
    name: z
      .string({ error: messages.nameRequired })
      .min(1, { error: messages.nameRequired })
      .min(2, { error: messages.nameLength })
      .max(200, { error: messages.nameLength }),
    categoryId: z.string().optional().or(z.literal("")),
    baseUnitId: z.string({ error: messages.baseUnitRequired }).min(1, { error: messages.baseUnitRequired }),
    barcode: z.string().max(64).optional().or(z.literal("")),
    costPrice: nonNegativePriceField(messages.pricePositive),
    salePrice: nonNegativePriceField(messages.pricePositive),
    reorderLevel: nonNegativePriceField(messages.pricePositive),
    sellByWeight: z.boolean(),
    /** Whole months, 0–240 (matches the backend's @Min(0) @Max(240)); empty = no warranty. */
    warrantyMonths: z
      .string()
      .optional()
      .or(z.literal(""))
      .refine((value) => !value || (/^\d+$/.test(value) && Number(value) <= 240), {
        error: messages.warrantyMonthsInvalid,
      }),
    warrantyType: z.enum(["WARRANTY", "GUARANTEE"]).optional(),
    /** Base-unit price for WHOLESALE customers; empty = they pay the sale price. */
    wholesalePrice: nonNegativePriceField(messages.pricePositive),
    /**
     * The product's other units with its own rate and prices, e.g.
     * Packet = 100 Piece at ৳170. Prices empty = base price x rate.
     */
    units: z
      .array(
        z.object({
          unitId: z.string().min(1, { error: messages.unitRequired }),
          conversionFactor: z
            .string()
            .refine((v) => /^\d+(\.\d{1,4})?$/.test(v.trim()) && Number(v) > 0 && Number(v) <= 1_000_000, {
              error: messages.unitFactorInvalid,
            }),
          salePrice: nonNegativePriceField(messages.pricePositive),
          wholesalePrice: nonNegativePriceField(messages.pricePositive),
        }),
      )
      .optional(),
    /** Shelf code per branch (locationId -> "A-2-3"); empty = none. */
    binCodes: z
      .record(z.string(), z.string())
      .optional()
      .superRefine((codes, ctx) => {
        for (const [locationId, code] of Object.entries(codes ?? {})) {
          if (code.trim() && !parseBinCode(code)) {
            ctx.addIssue({ code: "custom", path: [locationId], message: messages.binCodeInvalid });
          }
        }
      }),
  }).superRefine((values, ctx) => {
    const seen = new Set<string>();
    (values.units ?? []).forEach((unit, index) => {
      if (!unit.unitId) return;
      if (unit.unitId === values.baseUnitId) {
        ctx.addIssue({ code: "custom", path: ["units", index, "unitId"], message: messages.unitIsBase });
      } else if (seen.has(unit.unitId)) {
        ctx.addIssue({ code: "custom", path: ["units", index, "unitId"], message: messages.unitDuplicate });
      }
      seen.add(unit.unitId);
    });
  });
}

function nonNegativePriceField(message: string) {
  return z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((value) => !value || Number(value) >= 0, { error: message });
}

export type ProductFormValues = z.infer<ReturnType<typeof createProductSchema>>;
