"use client";

import { useTranslations } from "next-intl";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListUnitsQuery } from "@/features/unit/api/unit.api";
import { productUnitOptions } from "@/features/product/lib/product-units";
import type { Product } from "@/types/product";

interface UnitPickerFieldProps {
  companyId: string;
  product: Product | undefined;
  value: string;
  onChange: (unitId: string) => void;
}

const BASE_UNIT_VALUE = "__base__";

/**
 * Lets a Purchase line be entered in another unit than the Product's base
 * unit (e.g. buying screws by the "Packet" of 100). Offered: the product's
 * own units (with its own rate), then company units that convert directly to
 * its base unit — the same list and order the backend accepts
 * (UnitConversionService.resolveProductUnit). The backend converts to the
 * base unit and freezes the rate on the order line.
 *
 * Renders nothing when the product has no other unit.
 */
export function UnitPickerField({ companyId, product, value, onChange }: UnitPickerFieldProps) {
  const t = useTranslations("products");
  const { data: units } = useListUnitsQuery(companyId, { skip: !companyId });

  if (!product) return null;
  const options = productUnitOptions(product, units ?? []);
  if (options.length <= 1) return null;

  return (
    <Select value={value || BASE_UNIT_VALUE} onValueChange={(v) => onChange(v === BASE_UNIT_VALUE ? "" : v)}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={t("variants.selectUnitPlaceholder")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={BASE_UNIT_VALUE}>{options[0].name || t("variants.baseUnitOption")}</SelectItem>
        {options.slice(1).map((option) => (
          <SelectItem key={option.unitId} value={option.unitId}>
            {option.name} ({option.factor}x)
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
