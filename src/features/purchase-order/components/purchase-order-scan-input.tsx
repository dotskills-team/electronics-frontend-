"use client";

import { forwardRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, ScanBarcode } from "lucide-react";

import { Input } from "@/components/ui/input";
import { useLazyLookupProductByBarcodeQuery } from "@/features/product/api/product.api";
import { normalizeApiError } from "@/lib/api-error";
import type { Product } from "@/types/product";
import type { ProductVariant } from "@/types/product-variant";

interface PurchaseOrderScanInputProps {
  companyId: string;
  /** Scanning is blocked until a branch is chosen, so goods are never ordered for the wrong one. */
  disabled: boolean;
  onScanned: (product: Product, variant?: ProductVariant) => void;
}

/**
 * Barcode box for the purchase-order form. A HID scanner types the code and
 * presses Enter; Enter is always swallowed here so it never submits the
 * surrounding <form>. Typing a barcode by hand + Enter works the same way.
 */
export const PurchaseOrderScanInput = forwardRef<HTMLInputElement, PurchaseOrderScanInputProps>(
  function PurchaseOrderScanInput({ companyId, disabled, onScanned }, ref) {
    const t = useTranslations("purchaseOrders.form.scan");
    const [value, setValue] = useState("");
    const [triggerLookup, { isFetching }] = useLazyLookupProductByBarcodeQuery();

    async function lookup(code: string) {
      const result = await triggerLookup({ companyId, code });
      setValue("");

      if (result.error) {
        toast.error(normalizeApiError(result.error).message);
        return;
      }
      const match = result.data;
      if (!match) {
        toast.error(t("notFound", { code }));
        return;
      }
      if (match.product.status !== "ACTIVE" || (match.variant && match.variant.status !== "ACTIVE")) {
        toast.error(t("inactive", { code }));
        return;
      }
      onScanned(match.product, match.variant ?? undefined);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (event.key !== "Enter") return;
      event.preventDefault();
      const code = value.trim();
      if (!code || isFetching || !companyId) return;
      void lookup(code);
    }

    return (
      <div className="space-y-1.5">
        <div className="relative">
          <ScanBarcode
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-indigo-500"
            aria-hidden="true"
          />
          <Input
            ref={ref}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={disabled ? t("selectLocationFirst") : t("placeholder")}
            aria-label={t("label")}
            autoComplete="off"
            className="h-11 border-2 border-indigo-300 pl-9 focus-visible:border-indigo-500 dark:border-indigo-800"
          />
          {isFetching && (
            <Loader2
              className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      </div>
    );
  },
);
