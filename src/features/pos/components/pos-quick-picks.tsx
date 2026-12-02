"use client";

import { Flame } from "lucide-react";
import { useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/skeleton";
import { ProductThumbnail } from "@/features/product/components/product-thumbnail";
import { useListPosQuickPicksQuery } from "@/features/pos/api/pos-insights.api";
import type { Product } from "@/types/product";

/** Backend caps this at 24 (PosQuickPicksQueryDto). */
const QUICK_PICK_LIMIT = 24;


interface PosQuickPicksProps {
  companyId: string;
  locationId: string;
  onSelectProduct: (product: Product) => void;
}

/**
 * The branch's best sellers (last 30 days) as one-tap buttons under the POS
 * search box — the products a cashier rings up most, without typing.
 *
 * Renders nothing for a new branch with no sales yet, and never blocks the
 * screen: the row only appears once it has loaded.
 */
export function PosQuickPicks({ companyId, locationId, onSelectProduct }: PosQuickPicksProps) {
  const t = useTranslations("pos.quickPicks");
  const { data, isLoading } = useListPosQuickPicksQuery(
    { companyId, locationId, limit: QUICK_PICK_LIMIT },
    { skip: !companyId || !locationId },
  );

  if (isLoading) {
    return (
      <div className="flex gap-1.5 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-36 shrink-0 rounded-md" />
        ))}
      </div>
    );
  }
  if (!data || data.length === 0) return null;

  return (
    <section aria-label={t("title")} className="space-y-1">
      <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
        <Flame className="size-3 text-orange-500" aria-hidden="true" />
        {t("title")}
      </p>
      <ul className="grid max-h-[50dvh] grid-cols-2 overflow-auto rounded-lg border bg-card[&>li]:border-b">
        {data.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              onClick={() => onSelectProduct(product)}
              title={`${product.name} (${product.sku})`}
              className="group flex w-full min-w-0 items-center gap-2 border-l-4 border-transparent px-2 py-1.5 text-left transition-all duration-150 hover:border-indigo-500 hover:bg-indigo-100 hover:pl-3 hover:shadow-sm focus-visible:border-indigo-500 focus-visible:bg-indigo-100 focus-visible:outline-none active:scale-[0.98] dark:hover:bg-indigo-950 dark:focus-visible:bg-indigo-950"
            >
              <ProductThumbnail imageUrl={product.imageUrl} size={32} fallbackClassName="bg-muted text-foreground/50" />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{product.name}</span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground transition-colors group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                ৳ {Number(product.salePrice).toLocaleString("en-BD")}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
