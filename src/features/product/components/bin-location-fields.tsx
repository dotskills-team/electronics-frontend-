"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFormState, useWatch, type Control } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useListLocationsQuery } from "@/features/location/api/location.api";
import { useCheckBinCodeQuery } from "@/features/product/api/product.api";
import { describeBinCode, parseBinCode } from "@/features/product/lib/bin-code";
import type { ProductFormValues } from "@/features/product/schemas/product.schema";

interface BinLocationFieldsProps {
  companyId: string;
  control: Control<ProductFormValues>;
  /** The product being edited — it doesn't count as "already in this bin". */
  productId?: string;
}

/**
 * Shelf code per active branch (RACK-SHELF-BIN, e.g. A-2-3), as one
 * collapsible row so the product dialog stays short: closed it is a single
 * line ("2 of 5 branches set"); open, the boxes sit two per row. It opens by
 * itself when the product already has codes or a code fails validation.
 */
export function BinLocationFields({ companyId, control, productId }: BinLocationFieldsProps) {
  const t = useTranslations("products.binLocation");
  const { data: locations } = useListLocationsQuery(companyId, { skip: !companyId });
  const codes = useWatch({ control, name: "binCodes" }) ?? {};
  const { errors } = useFormState({ control, name: "binCodes" });
  const active = (locations ?? []).filter((location) => location.status === "ACTIVE");
  const setCount = active.filter((location) => codes[location.id]?.trim()).length;
  const [openedByUser, setOpenedByUser] = useState<boolean | null>(null);
  const open = openedByUser ?? (setCount > 0 || Boolean(errors.binCodes));

  if (active.length === 0) return null;

  return (
    <div className="rounded-md border border-border">
      <button
        type="button"
        onClick={() => setOpenedByUser(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <MapPin className="size-3.5" aria-hidden="true" />
          {t("title")}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {t("summary", { set: setCount, total: active.length })}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div className="space-y-2 border-t border-border px-3 pt-2 pb-3">
          <p className="text-xs text-muted-foreground">{t("help")}</p>
          <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2">
            {active.map((location) => (
              <FormField
                key={location.id}
                control={control}
                name={`binCodes.${location.id}`}
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-1">
                    <label
                      htmlFor={`bin-${location.id}`}
                      className="block truncate text-xs font-medium text-foreground"
                      title={location.name}
                    >
                      {location.name}
                    </label>
                    <FormControl>
                      <Input
                        {...field}
                        id={`bin-${location.id}`}
                        value={field.value ?? ""}
                        placeholder={t("placeholder")}
                        autoComplete="off"
                        className="h-8 font-mono uppercase"
                      />
                    </FormControl>
                    <BinCodeFeedback
                      companyId={companyId}
                      locationId={location.id}
                      value={field.value ?? ""}
                      productId={productId}
                    />
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BinCodeFeedback({
  companyId,
  locationId,
  value,
  productId,
}: {
  companyId: string;
  locationId: string;
  value: string;
  productId?: string;
}) {
  const t = useTranslations("products.binLocation");
  const locale = useLocale();
  const parsed = value.trim() ? parseBinCode(value) : null;
  // Ask the server only for a well-formed code, after typing pauses.
  const debouncedCode = useDebouncedValue(parsed?.code ?? "", 400);
  const { data: check } = useCheckBinCodeQuery(
    { companyId, locationId, code: debouncedCode, excludeProductId: productId },
    { skip: !debouncedCode },
  );

  if (!value.trim()) return null;
  if (!parsed) {
    return <p className="text-[11px] leading-tight text-destructive">{t("formatHintShort")}</p>;
  }

  const shared = check?.valid && check.code === parsed.code ? check : null;
  return (
    <div className="space-y-0.5 text-[11px] leading-tight">
      <p className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{describeBinCode(parsed, locale)}</span>
      </p>
      {shared && shared.occupiedCount > 0 && (
        <p
          className="flex items-start gap-1 text-amber-700 dark:text-amber-400"
          title={shared.occupiedBy.map((p) => p.name).join(", ")}
        >
          <AlertTriangle className="mt-px size-3 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">
            {t("sharedWarning", { count: shared.occupiedCount })} {shared.occupiedBy.map((p) => p.name).join(", ")}
            {shared.occupiedCount > shared.occupiedBy.length ? " …" : ""}
          </span>
        </p>
      )}
    </div>
  );
}
