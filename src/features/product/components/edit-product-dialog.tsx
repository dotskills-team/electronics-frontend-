"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductImageField } from "@/features/product/components/product-image-field";
import { useProductImageDraft } from "@/features/product/hooks/use-product-image-draft";
import { ProductForm } from "@/features/product/components/product-form";
import {
  useGetProductQuery,
  useUpdateProductMutation,
} from "@/features/product/api/product.api";
import { warnSharedBins } from "@/features/product/lib/warn-shared-bins";
import { Skeleton } from "@/components/ui/skeleton";
import { toProductPayload } from "@/features/product/lib/product-form-mapper";
import { normalizeApiError } from "@/lib/api-error";
import type { ProductFormValues } from "@/features/product/schemas/product.schema";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";
import type { Unit } from "@/types/unit";

interface EditProductDialogProps {
  companyId: string;
  product: Product;
  categories: Category[];
  units: Unit[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditProductDialog({
  companyId,
  product,
  categories,
  units,
  open,
  onOpenChange,
}: EditProductDialogProps) {
  const t = useTranslations("products");
  const tCommon = useTranslations("common");
  const [updateProduct, { isLoading }] = useUpdateProductMutation();
  const image = useProductImageDraft();

  function handleOpenChange(next: boolean) {
    if (!next) image.reset();
    onOpenChange(next);
  }
  // Shelf codes live on the product detail, not the list row. The form waits
  // for them: opening it with empty boxes and saving would erase them.
  const { data: detail, isFetching: isLoadingDetail } = useGetProductQuery(
    { companyId, id: product.id },
    { skip: !open, refetchOnMountOrArgChange: true },
  );

  async function handleSubmit(values: ProductFormValues) {
    const payload = toProductPayload(values);
    const result = await updateProduct({
      companyId,
      id: product.id,
      body: {
        name: payload.name,
        categoryId: payload.categoryId,
        baseUnitId: payload.baseUnitId,
        barcode: payload.barcode,
        costPrice: payload.costPrice,
        salePrice: payload.salePrice,
        reorderLevel: payload.reorderLevel,
        sellByWeight: payload.sellByWeight,
        warrantyMonths: payload.warrantyMonths,
        warrantyType: payload.warrantyType,
        wholesalePrice: payload.wholesalePrice,
        units: payload.units,
        binLocations: payload.binLocations,
      },
    });

    if ("error" in result) {
      toast.error(normalizeApiError(result.error).message);
      return;
    }

    await image.save(companyId, product.id, Boolean(detail?.imageUrl));
    toast.success(t("form.editSuccess"));
    warnSharedBins(result.data, t);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("form.editTitle")}</DialogTitle>
          <DialogDescription>
            {t("form.editDescription", { name: product.name })}
          </DialogDescription>
        </DialogHeader>
        {!detail || isLoadingDetail ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <ProductForm
            companyId={companyId}
            productId={product.id}
            defaultValues={{
              sku: product.sku,
              name: product.name,
              categoryId: product.categoryId ?? "",
              baseUnitId: product.baseUnitId,
              barcode: product.barcode ?? "",
              costPrice: product.costPrice,
              salePrice: product.salePrice,
              reorderLevel: product.reorderLevel,
              sellByWeight: product.sellByWeight,
              warrantyMonths: product.warrantyMonths
                ? String(product.warrantyMonths)
                : "",
              warrantyType: product.warrantyType ?? "WARRANTY",
              binCodes: Object.fromEntries(
                detail.binLocations.map((b) => [b.locationId, b.binCode]),
              ),
            wholesalePrice: detail.wholesalePrice ?? "",
            units: detail.productUnits.map((u) => ({
              unitId: u.unitId,
              conversionFactor: String(Number(u.conversionFactor)),
              salePrice: u.salePrice ?? "",
              wholesalePrice: u.wholesalePrice ?? "",
            })),
            }}
            categories={categories}
            units={units}
            isSkuEditable={false}
            isSubmitting={isLoading || image.isSaving}
            imageField={
              <ProductImageField draft={image} currentUrl={detail.imageUrl} disabled={isLoading || image.isSaving} />
            }
            submitLabel={tCommon("update")}
            cancelLabel={tCommon("cancel")}
            onCancel={() => handleOpenChange(false)}
            onSubmit={handleSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
