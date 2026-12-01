"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
// import { Loader2 } from "lucide-react";
import { Barcode as BarcodeIcon, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

import { createProductSchema, type ProductFormValues } from "@/features/product/schemas/product.schema";
import { BinLocationFields } from "@/features/product/components/bin-location-fields";
import { ProductUnitsFields } from "@/features/product/components/product-units-fields";
import type { Category } from "@/types/category";
import type { Unit } from "@/types/unit";
import { useEffect } from "react";

interface ProductFormProps {
  /** For the per-branch shelf codes (branch list + live bin check). */
  companyId: string;
  /** Set when editing: this product doesn't count as "already in that bin". */
  productId?: string;
  defaultValues: ProductFormValues;
  categories: Category[];
  units: Unit[];
  isSkuEditable: boolean;
  isSubmitting: boolean;
  submitLabel: string;
  cancelLabel: string;
  onCancel: () => void;
  onSubmit: (values: ProductFormValues) => void;
  /** Rendered above the fields; the image is saved by the dialog, not as a form value. */
  imageField?: React.ReactNode;
}

const NONE_VALUE = "__none__";

export function ProductForm({
  companyId,
  productId,
  defaultValues,
  categories,
  units,
  isSkuEditable,
  isSubmitting,
  submitLabel,
  cancelLabel,
  onCancel,
  onSubmit,
  imageField,
}: ProductFormProps) {
  const t = useTranslations("products");

  const schema = createProductSchema({
    skuRequired: t("form.skuRequired"),
    skuLength: t("form.skuLength"),
    nameRequired: t("form.nameRequired"),
    nameLength: t("form.nameLength"),
    baseUnitRequired: t("form.baseUnitRequired"),
    pricePositive: t("form.pricePositive"),
    warrantyMonthsInvalid: t("form.warrantyMonthsInvalid"),
    binCodeInvalid: t("binLocation.formatHint"),
    unitRequired: t("productUnits.unitRequired"),
    unitFactorInvalid: t("productUnits.factorInvalid"),
    unitDuplicate: t("productUnits.duplicate"),
    unitIsBase: t("productUnits.isBase"),
  });

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

useEffect(() => {
  if (!isSkuEditable) return; // edit mode-এ কখনো নয়
  if (!form.getValues("barcode")?.trim()) {
    form.setValue("barcode", generateInternalBarcode());
  }
}, [form, isSkuEditable]);


//   function generateInternalBarcode(): string {
//   const bytes = new Uint8Array(6);
//   crypto.getRandomValues(bytes);
//   const random = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
//     .join("")
//     .toUpperCase();
//   return `DS${random}`;
// }
function generateInternalBarcode(): string {
  const range = 900_000_000_000; // 100000000000 – 999999999999, সবসময় ঠিক ১২ digit
  const space = 2 ** 48; // 48-bit random, Number-এ নিরাপদ (2^53-এর নিচে)
  const max = Math.floor(space / range) * range;
  const buf = new Uint32Array(2);

  let value: number;
  // modulo bias এড়াতে বাইরের মান বাদ দেওয়া হয়
  do {
    crypto.getRandomValues(buf);
    value = (buf[0] & 0xffff) * 2 ** 32 + buf[1];
  } while (value >= max);

  return String(100_000_000_000 + (value % range));
}
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {imageField}
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="sku"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("form.sku")} <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder={t("form.skuPlaceholder")} disabled={!isSkuEditable} />
                </FormControl>
                {!isSkuEditable && <FormDescription>{t("form.skuDescription")}</FormDescription>}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* <FormField
            control={form.control}
            name="barcode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.barcode")}</FormLabel>
                <FormControl>
                  <Input {...field} placeholder={t("form.barcodePlaceholder")} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          /> */}
          <FormField
            control={form.control}
            name="barcode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.barcode")}</FormLabel>

                <div className="flex gap-2">
                  <FormControl>
                    <div className="relative flex-1">
                      <BarcodeIcon
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />

                      <Input
                        {...field}
                        value={field.value ?? ""}
                        className="pl-9 font-mono"
                        placeholder={t("form.barcodePlaceholder")}
                      />
                    </div>
                  </FormControl>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      field.onChange(generateInternalBarcode())
                    }
                    disabled={isSubmitting}
                    title="Generate barcode"
                    aria-label="Generate barcode"
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                  </Button>
                </div>

                <FormDescription>
                  Leave empty to generate automatically, or generate a new barcode.
                </FormDescription>

                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("form.name")} <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input {...field} placeholder={t("form.namePlaceholder")} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.category")}</FormLabel>
                <Select
                  value={field.value || NONE_VALUE}
                  onValueChange={(value) => field.onChange(value === NONE_VALUE ? "" : value)}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("form.categoryPlaceholder")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>{t("form.categoryNone")}</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="baseUnitId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("form.baseUnit")} <span className="text-destructive">*</span>
                </FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("form.baseUnitPlaceholder")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {units.map((unit) => (
                      <SelectItem key={unit.id} value={unit.id}>
                        {unit.name} ({unit.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="costPrice"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.costPrice")}</FormLabel>
                <FormControl>
                  <Input {...field} type="number" step="0.01" min="0" placeholder={t("form.costPricePlaceholder")} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="salePrice"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.salePrice")}</FormLabel>
                <FormControl>
                  <Input {...field} type="number" step="0.01" min="0" placeholder={t("form.salePricePlaceholder")} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="reorderLevel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.reorderLevel")}</FormLabel>
                <FormControl>
                  <Input {...field} type="number" step="1" min="0" placeholder={t("form.reorderLevelPlaceholder")} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormDescription>{t("form.reorderLevelDescription")}</FormDescription>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="warrantyMonths"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.warrantyMonths")}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    type="number"
                    step="1"
                    min="0"
                    max="240"
                    placeholder={t("form.warrantyMonthsPlaceholder")}
                  />
                </FormControl>
                <FormDescription>{t("form.warrantyMonthsDescription")}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="warrantyType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("form.warrantyType")}</FormLabel>
                <Select value={field.value ?? "WARRANTY"} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="WARRANTY">{t("form.warrantyTypeWarranty")}</SelectItem>
                    <SelectItem value="GUARANTEE">{t("form.warrantyTypeGuarantee")}</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <ProductUnitsFields companyId={companyId} control={form.control} />

        <BinLocationFields companyId={companyId} control={form.control} productId={productId} />

        <FormField
          control={form.control}
          name="sellByWeight"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start gap-3 space-y-0">
              <FormControl>
                <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel className="font-normal">{t("form.sellByWeight")}</FormLabel>
                <FormDescription>{t("form.sellByWeightDescription")}</FormDescription>
              </div>
            </FormItem>
          )}
        />

        {/* Stays visible at the bottom when the dialog scrolls. */}
        <DialogFooter className="sticky -bottom-4 z-10 bg-muted">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            {cancelLabel}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
