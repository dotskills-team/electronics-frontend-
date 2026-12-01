"use client";

import { Flame } from "lucide-react";
import { useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/skeleton";
import { ProductThumbnail } from "@/features/product/components/product-thumbnail";
import { useListPosQuickPicksQuery } from "@/features/pos/api/pos-insights.api";
import type { Product } from "@/types/product";

const QUICK_PICK_LIMIT = 12;

/** Cycled by position so neighbouring tiles are easy to tell apart. */
const TILE_COLORS = [
  "border-rose-200 bg-rose-100/80 hover:border-rose-400 hover:bg-rose-200/80 dark:border-rose-900 dark:bg-rose-950/50 dark:hover:bg-rose-900/60",
  "border-orange-200 bg-orange-100/80 hover:border-orange-400 hover:bg-orange-200/80 dark:border-orange-900 dark:bg-orange-950/50 dark:hover:bg-orange-900/60",
  "border-amber-200 bg-amber-100/80 hover:border-amber-400 hover:bg-amber-200/80 dark:border-amber-900 dark:bg-amber-950/50 dark:hover:bg-amber-900/60",
  "border-emerald-200 bg-emerald-100/80 hover:border-emerald-400 hover:bg-emerald-200/80 dark:border-emerald-900 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60",
  "border-sky-200 bg-sky-100/80 hover:border-sky-400 hover:bg-sky-200/80 dark:border-sky-900 dark:bg-sky-950/50 dark:hover:bg-sky-900/60",
  "border-violet-200 bg-violet-100/80 hover:border-violet-400 hover:bg-violet-200/80 dark:border-violet-900 dark:bg-violet-950/50 dark:hover:bg-violet-900/60",
];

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
          <Skeleton key={i} className="h-11 w-28 shrink-0 rounded-md" />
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
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {data.map((product, index) => (
          <button
            key={product.id}
            type="button"
            onClick={() => onSelectProduct(product)}
            title={`${product.name} (${product.sku})`}
            className={`flex min-w-0 items-center gap-2 rounded-xl border px-2 py-1.5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${TILE_COLORS[index % TILE_COLORS.length]}`}
          >
            <ProductThumbnail imageUrl={product.imageUrl} size={36} fallbackClassName="bg-white/70 text-foreground/50 dark:bg-white/10" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-foreground">{product.name}</span>
              <span className="block text-[11px] font-semibold tabular-nums text-foreground/70">
                ৳ {Number(product.salePrice).toLocaleString("en-BD")}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
