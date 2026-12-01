import { toast } from "sonner";

import type { ProductDetail } from "@/types/product";

type Translate = (key: string, values?: Record<string, string | number>) => string;

/** After a save: one warning per bin that the product now shares with other products. */
export function warnSharedBins(product: ProductDetail | undefined, t: Translate) {
  for (const warning of product?.binWarnings ?? []) {
    toast.warning(
      t("binLocation.savedSharedWarning", {
        code: warning.binCode,
        names: warning.sharedWith.map((p) => p.name).join(", "),
      }),
    );
  }
}
