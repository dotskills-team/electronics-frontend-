"use client";

import { useTranslations } from "next-intl";
import { ZoomIn } from "lucide-react";

import { StatusBadge } from "@/components/shared/status-badge";
import { ProductThumbnail } from "@/features/product/components/product-thumbnail";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";
import type { Unit } from "@/types/unit";

/** The product's picture and key facts, shown at the top of its details. */
export function ProductOverview({
  product,
  categories,
  units,
}: {
  product: Product;
  categories: Category[];
  units: Unit[];
}) {
  const t = useTranslations("products");
  const facts = [
    { label: "SKU", value: product.sku },
    { label: t("form.barcode"), value: product.barcode },
    { label: t("columns.category"), value: categories.find((c) => c.id === product.categoryId)?.name },
    { label: t("columns.unit"), value: units.find((u) => u.id === product.baseUnitId)?.name },
  ];
  const picture = <ProductThumbnail imageUrl={product.imageUrl} size={160} className="rounded-xl" />;

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-muted/30 p-3 sm:flex-row sm:items-start">
      {product.imageUrl ? (
        <a
          href={product.imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={t("image.openFull")}
          aria-label={t("image.openFull")}
          className="group relative shrink-0 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {picture}
          <span className="absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-80 group-hover:opacity-100">
            <ZoomIn className="size-4" aria-hidden="true" />
          </span>
        </a>
      ) : (
        picture
      )}

      <div className="w-full min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-semibold break-words text-foreground">{product.name}</p>
          <StatusBadge status={product.status} />
        </div>
        <p className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
          ৳ {Number(product.salePrice).toLocaleString()}
        </p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="font-medium break-words text-foreground">{fact.value || "—"}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
