import { useState } from "react";

import { formatVariantLabel } from "@/features/product/lib/format-variant-label";
import { unitPrice, type UnitOption } from "@/features/product/lib/product-units";
import type { Product, ProductUnit } from "@/types/product";
import type { ProductVariant } from "@/types/product-variant";

export interface CartLine {
  productId: string;
  productName: string;
  imageUrl?: string | null;
  sku: string;
  sellByWeight: boolean;
  /** The Product's own base unit (e.g. "Piece") — with `productUnits`, decides which units this line may switch to. */
  baseUnitId: string;
  /** The product's own units (e.g. "Packet = 100", with its own prices). */
  productUnits: ProductUnit[];
  /** Price per ONE base unit (the variant's, for a variant line). */
  baseSalePrice: number;
  /** Base-unit wholesale price; always null on a variant line (wholesale prices are per product). */
  baseWholesalePrice: number | null;
  /** The selected unit, as offered by productUnitOptions() — the base unit by default. */
  unit: Pick<UnitOption, "factor" | "isBase" | "salePrice" | "wholesalePrice">;
  /**
   * Price per ONE of the selected unit — derived, never stored: always
   * unitPrice(line, wholesale) from product-units.ts, the same rule the
   * server applies, so the cart total always equals the sale total.
   */
  unitPrice: number;
  quantity: number;
  discountAmount: number;
  variantId?: string;
  /** "Red / S" — undefined for a non-variant line, so `pos-cart.tsx` can decide whether to render the sub-label at all. */
  variantLabel?: string;
  /** Undefined = the Product's own base unit. Set when the cashier switches this line to another unit (e.g. "Packet"). */
  unitId?: string;
  unitLabel?: string;
  /** Free-text serial/IMEI captured at sale time — a manual note only, never validated or checked for uniqueness. */
  serialNote?: string;
  /** Warranty length for THIS sale line, defaulted from the Product when added and editable per line. 0 = sell this line with no warranty. */
  warrantyMonths: number;
  warrantyType: "WARRANTY" | "GUARANTEE";
}

type StoredLine = Omit<CartLine, "unitPrice">;

const BASE_UNIT: StoredLine["unit"] = { factor: 1, isBase: true, salePrice: null, wholesalePrice: null };

/**
 * Local component state, not Redux — the cart only ever exists for the
 * duration of one POS session and is never read anywhere else. A
 * scanned/re-selected weight-based product always gets its own new line
 * (each weigh-in is a distinct measurement); a non-weight product already
 * in the cart (same variant, same unit) just has its quantity incremented.
 *
 * `wholesale` = the selected customer is a WHOLESALE customer: every line is
 * priced at wholesale, and switching the customer re-prices the whole cart.
 */
export function useCart(wholesale = false) {
  const [stored, setStored] = useState<StoredLine[]>([]);

  const lines: CartLine[] = stored.map((line) => ({
    ...line,
    unitPrice: unitPrice({
      baseSalePrice: line.baseSalePrice,
      baseWholesalePrice: line.baseWholesalePrice,
      unit: line.unit,
      isVariant: Boolean(line.variantId),
      wholesale,
    }),
  }));

  /**
   * `variant` is required by the caller whenever `product.hasVariants` is
   * true (enforced in `pos/page.tsx` via `VariantSelectDialog`) — a
   * variant-tracked product is never added as a bare product line.
   */
  function addProduct(product: Product, variant?: ProductVariant) {
    setStored((prev) => {
      if (!product.sellByWeight) {
        const existingIndex = prev.findIndex(
          (line) => line.productId === product.id && line.variantId === variant?.id && !line.unitId,
        );
        if (existingIndex !== -1) {
          return prev.map((line, index) => (index === existingIndex ? { ...line, quantity: line.quantity + 1 } : line));
        }
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          imageUrl: product.imageUrl,
          sku: variant?.sku ?? product.sku,
          sellByWeight: product.sellByWeight,
          baseUnitId: product.baseUnitId,
          productUnits: product.productUnits ?? [],
          baseSalePrice: Number(variant?.salePrice ?? product.salePrice),
          baseWholesalePrice: !variant && product.wholesalePrice != null ? Number(product.wholesalePrice) : null,
          unit: BASE_UNIT,
          quantity: 1,
          discountAmount: 0,
          variantId: variant?.id,
          variantLabel: variant ? formatVariantLabel(variant) : undefined,
          warrantyMonths: product.warrantyMonths ?? 0,
          warrantyType: product.warrantyType ?? "WARRANTY",
        },
      ];
    });
  }

  function updateWarrantyMonths(index: number, warrantyMonths: number) {
    setStored((prev) => prev.map((line, i) => (i === index ? { ...line, warrantyMonths } : line)));
  }

  function updateQuantity(index: number, quantity: number) {
    setStored((prev) => prev.map((line, i) => (i === index ? { ...line, quantity } : line)));
  }

  function updateDiscount(index: number, discountAmount: number) {
    setStored((prev) => prev.map((line, i) => (i === index ? { ...line, discountAmount } : line)));
  }

  function updateSerialNote(index: number, serialNote: string) {
    setStored((prev) => prev.map((line, i) => (i === index ? { ...line, serialNote } : line)));
  }

  /**
   * Switches a line to another unit (an option from productUnitOptions();
   * `isBase` = back to the base unit). The price follows from the unit (its
   * own price or base x factor); `quantity` is left as-is and now means
   * "quantity in the newly selected unit".
   */
  function updateUnit(index: number, option: UnitOption) {
    setStored((prev) =>
      prev.map((line, i) =>
        i === index
          ? {
              ...line,
              unitId: option.isBase ? undefined : option.unitId,
              unitLabel: option.isBase ? undefined : option.name,
              unit: {
                factor: option.factor,
                isBase: option.isBase,
                salePrice: option.salePrice,
                wholesalePrice: option.wholesalePrice,
              },
            }
          : line,
      ),
    );
  }

  function removeLine(index: number) {
    setStored((prev) => prev.filter((_, i) => i !== index));
  }

  function clear() {
    setStored([]);
  }

  return {
    lines,
    addProduct,
    updateQuantity,
    updateDiscount,
    updateSerialNote,
    updateWarrantyMonths,
    updateUnit,
    removeLine,
    clear,
  };
}
