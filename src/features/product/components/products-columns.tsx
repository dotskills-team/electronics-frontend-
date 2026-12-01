"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import type { AppTableFeatures } from "@/components/data-table/table-features";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";
import type { Unit } from "@/types/unit";
import { ProductRowActions } from "@/features/product/components/product-actions";
import { ProductThumbnail } from "@/features/product/components/product-thumbnail";
import { ProductStockCell } from "@/features/product/components/product-stock-cell";

export function buildProductsColumns(
  companyId: string,
  categories: Category[],
  units: Unit[],
  labels: {
    product: string;
    category: string;
    unit: string;
    salePrice: string;
    stock: string;
    status: string;
    hasVariants: string;
  },
): ColumnDef<AppTableFeatures, Product, unknown>[] {
  return [
    {
      accessorKey: "name",
      header: labels.product,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <ProductThumbnail imageUrl={row.original.imageUrl} size={40} />
          <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium text-foreground">{row.original.name}</p>
            {row.original.hasVariants && (
              <Badge variant="secondary" className="text-xs">
                {labels.hasVariants}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{row.original.sku}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "categoryId",
      header: labels.category,
      cell: ({ row }) =>
        categories.find((category) => category.id === row.original.categoryId)?.name ?? "—",
    },
    {
      accessorKey: "baseUnitId",
      header: labels.unit,
      cell: ({ row }) =>
        units.find((unit) => unit.id === row.original.baseUnitId)?.code ?? "—",
    },
    
    {
      accessorKey: "salePrice",
      header: labels.salePrice,
      cell: ({ row }) => (
        <span className="tabular-nums">৳ {Number(row.original.salePrice).toLocaleString()}</span>
      ),
    },
    {
      accessorKey: "stock",
      header: labels.stock,
      cell: ({ row }) => <ProductStockCell companyId={companyId} product={row.original} />,
    },
    {
      accessorKey: "status",
      header: labels.status,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <ProductRowActions
          companyId={companyId}
          product={row.original}
          categories={categories}
          units={units}
        />
      ),
    },
  ];
}