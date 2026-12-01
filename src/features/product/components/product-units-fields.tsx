"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, Layers, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFieldArray, useFormState, useWatch, type Control } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useListUnitsQuery } from "@/features/unit/api/unit.api";
import type { ProductFormValues } from "@/features/product/schemas/product.schema";

interface ProductUnitsFieldsProps {
  companyId: string;
  control: Control<ProductFormValues>;
}

const money = (n: number) => `৳${Number.isInteger(n) ? n : n.toFixed(2)}`;

/**
 * "Sold / bought in" units of THIS product with its own rate and prices —
 * screws: Packet = 100 Piece at ৳170; tiles: Box = 4 Piece at ৳580.
 * Collapsible like the shelf-code section so the dialog stays short; it opens
 * by itself when the product already has units or a row fails validation.
 */
export function ProductUnitsFields({ companyId, control }: ProductUnitsFieldsProps) {
  const t = useTranslations("products.productUnits");
  const { data: units } = useListUnitsQuery(companyId, { skip: !companyId });
  const { fields, append, remove } = useFieldArray({ control, name: "units" });
  const { errors } = useFormState({ control, name: "units" });
  const [baseUnitId, salePrice, wholesalePrice, rows] = useWatch({
    control,
    name: ["baseUnitId", "salePrice", "wholesalePrice", "units"],
  });
  const [openedByUser, setOpenedByUser] = useState<boolean | null>(null);
  const open = openedByUser ?? (fields.length > 0 || Boolean(errors.units));

  const activeUnits = (units ?? []).filter((u) => u.status === "ACTIVE");
  const baseUnitName = activeUnits.find((u) => u.id === baseUnitId)?.name ?? t("baseUnitFallback");
  const basePrice = Number(salePrice) || 0;
  const baseWholesale = wholesalePrice?.trim() ? Number(wholesalePrice) : null;

  return (
    <div className="rounded-md border border-border">
      <button
        type="button"
        onClick={() => setOpenedByUser(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <Layers className="size-3.5" aria-hidden="true" />
          {t("title")}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {fields.length > 0 ? t("summary", { count: fields.length }) : t("summaryNone")}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div className="space-y-2 border-t border-border px-3 pt-2 pb-3">
          <p className="text-xs text-muted-foreground">{t("help", { base: baseUnitName })}</p>

          <FormField
            control={control}
            name="wholesalePrice"
            render={({ field }) => (
              <FormItem className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-2 space-y-0">
                <label htmlFor="wholesale-base" className="text-xs font-medium">
                  {t("baseWholesale", { base: baseUnitName })}
                </label>
                <FormControl>
                  <Input
                    {...field}
                    id="wholesale-base"
                    value={field.value ?? ""}
                    inputMode="decimal"
                    placeholder={basePrice ? money(basePrice) : "0.00"}
                    className="h-8"
                  />
                </FormControl>
                <FormMessage className="col-span-2 text-xs" />
              </FormItem>
            )}
          />

          {fields.length > 0 && (
            <div className="hidden grid-cols-[minmax(0,1.2fr)_4.5rem_minmax(0,1fr)_minmax(0,1fr)_2rem] gap-1.5 text-[11px] font-medium text-muted-foreground sm:grid">
              <span>{t("colUnit")}</span>
              <span>{t("colFactor", { base: baseUnitName })}</span>
              <span>{t("colSalePrice")}</span>
              <span>{t("colWholesale")}</span>
              <span />
            </div>
          )}

          {fields.map((row, index) => {
            const value = rows?.[index];
            const unitName = activeUnits.find((u) => u.id === value?.unitId)?.name;
            const factor = Number(value?.conversionFactor) || 0;
            const ownPrice = value?.salePrice?.trim() ? Number(value.salePrice) : null;
            const computed = basePrice * factor;
            const pricierThanLoose = ownPrice !== null && factor > 0 && basePrice > 0 && ownPrice > computed;
            return (
              <div key={row.id} className="space-y-1 rounded-md bg-muted/40 p-1.5 sm:bg-transparent sm:p-0">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[minmax(0,1.2fr)_4.5rem_minmax(0,1fr)_minmax(0,1fr)_2rem]">
                  <FormField
                    control={control}
                    name={`units.${index}.unitId`}
                    render={({ field }) => (
                      <FormItem className="min-w-0 space-y-0.5">
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="h-8 w-full text-xs" aria-label={t("colUnit")}>
                              <SelectValue placeholder={t("pickUnit")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {activeUnits
                              .filter((u) => u.id !== baseUnitId)
                              .map((u) => (
                                <SelectItem key={u.id} value={u.id}>
                                  {u.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={control}
                    name={`units.${index}.conversionFactor`}
                    render={({ field }) => (
                      <FormItem className="space-y-0.5">
                        <FormControl>
                          <Input
                            {...field}
                            inputMode="decimal"
                            placeholder="12"
                            className="h-8 text-xs"
                            aria-label={t("colFactor", { base: baseUnitName })}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={control}
                    name={`units.${index}.salePrice`}
                    render={({ field }) => (
                      <FormItem className="space-y-0.5">
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ""}
                            inputMode="decimal"
                            placeholder={computed ? money(computed) : t("colSalePrice")}
                            className="h-8 text-xs"
                            aria-label={t("colSalePrice")}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={control}
                    name={`units.${index}.wholesalePrice`}
                    render={({ field }) => (
                      <FormItem className="space-y-0.5">
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ""}
                            inputMode="decimal"
                            placeholder={
                              baseWholesale !== null && factor ? money(baseWholesale * factor) : t("colWholesale")
                            }
                            className="h-8 text-xs"
                            aria-label={t("colWholesale")}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 justify-self-end"
                    onClick={() => remove(index)}
                    aria-label={t("remove")}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
                {unitName && factor > 0 && (
                  <p className="text-[11px] leading-tight text-muted-foreground">
                    {t("rowHint", { unit: unitName, factor, base: baseUnitName })}
                    {ownPrice === null && computed > 0 && ` · ${t("rowAutoPrice", { price: money(computed) })}`}
                  </p>
                )}
                {pricierThanLoose && (
                  <p className="flex items-center gap-1 text-[11px] leading-tight text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                    {t("pricierWarning", { unit: unitName ?? "", total: money(computed), base: baseUnitName })}
                  </p>
                )}
              </div>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => append({ unitId: "", conversionFactor: "", salePrice: "", wholesalePrice: "" })}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("add")}
          </Button>
        </div>
      )}
    </div>
  );
}
