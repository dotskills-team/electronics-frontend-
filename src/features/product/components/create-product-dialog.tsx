"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CompanyPermissionGate } from "@/components/shared/permission-gate";
import { ProductImageField } from "@/features/product/components/product-image-field";
import { useProductImageDraft } from "@/features/product/hooks/use-product-image-draft";
import { ProductForm } from "@/features/product/components/product-form";
import { useCreateProductMutation } from "@/features/product/api/product.api";
import { toProductPayload } from "@/features/product/lib/product-form-mapper";
import { warnSharedBins } from "@/features/product/lib/warn-shared-bins";
import { COMPANY_PERMISSIONS } from "@/constants/permissions";
import { normalizeApiError } from "@/lib/api-error";
import type { ProductFormValues } from "@/features/product/schemas/product.schema";
import type { Category } from "@/types/category";
import type { Unit } from "@/types/unit";

const EMPTY_VALUES: ProductFormValues = {
  sku: "",
  name: "",
  categoryId: "",
  baseUnitId: "",
  barcode: "",
  costPrice: "",
  salePrice: "",
  reorderLevel: "",
  sellByWeight: false,
  warrantyMonths: "",
  warrantyType: "WARRANTY",
  binCodes: {},
  wholesalePrice: "",
  units: [],
};

export function CreateProductDialog({
  companyId,
  categories,
  units,
}: {
  companyId: string;
  categories: Category[];
  units: Unit[];
}) {
  const t = useTranslations("products");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [createProduct, { isLoading }] = useCreateProductMutation();
  const image = useProductImageDraft();

  // A closed dialog forgets the picked image, so it can't end up on the next product.
  function handleOpenChange(next: boolean) {
    if (!next) image.reset();
    setOpen(next);
  }

  async function handleSubmit(values: ProductFormValues) {
    const result = await createProduct({ companyId, body: toProductPayload(values) });

    if ("error" in result) {
      toast.error(normalizeApiError(result.error).message);
      return;
    }

    await image.save(companyId, result.data.id, false);
    toast.success(t("form.createSuccess"));
    warnSharedBins(result.data, t);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <CompanyPermissionGate permission={COMPANY_PERMISSIONS.PRODUCT_CREATE}>
        <DialogTrigger asChild>
          <Button>
            <Plus aria-hidden="true" />
            {t("form.createTitle")}
          </Button>
        </DialogTrigger>
      </CompanyPermissionGate>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("form.createTitle")}</DialogTitle>
          <DialogDescription>{t("form.createDescription")}</DialogDescription>
        </DialogHeader>
        <ProductForm
          companyId={companyId}
          defaultValues={EMPTY_VALUES}
          categories={categories}
          units={units}
          isSkuEditable
          isSubmitting={isLoading || image.isSaving}
          imageField={<ProductImageField draft={image} disabled={isLoading || image.isSaving} />}
          submitLabel={tCommon("create")}
          cancelLabel={tCommon("cancel")}
          onCancel={() => handleOpenChange(false)}
          onSubmit={handleSubmit}
        />
      </DialogContent>
    </Dialog>
  );
}
