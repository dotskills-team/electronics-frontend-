"use client";

import { useTranslations } from "next-intl";
import { Inbox, Minus, Plus, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { ProductThumbnail } from "@/features/product/components/product-thumbnail";
import type { CartLine } from "@/features/pos/hooks/use-cart";
import type { Unit } from "@/types/unit";
import { productUnitOptions, type UnitOption } from "@/features/product/lib/product-units";

const BASE_UNIT_VALUE = "__base__";

interface PosCartProps {
  lines: CartLine[];
  units: Unit[];
  onUpdateQuantity: (index: number, quantity: number) => void;
  onUpdateDiscount: (index: number, discountAmount: number) => void;
  onUpdateSerialNote: (index: number, serialNote: string) => void;
  onUpdateWarrantyMonths: (index: number, warrantyMonths: number) => void;
  onUpdateUnit: (index: number, option: UnitOption) => void;
  onRemove: (index: number) => void;
}

/**
 * Dense cart: one product = one short row (name + SKU on a single line, then
 * unit / serial / warranty as small inline controls under it) instead of a
 * tall stack — a laptop screen shows many lines at once. The list scrolls
 * inside its own box (sticky header) so the totals/payment column beside it
 * never leaves the screen. The table keeps a minimum width and scrolls
 * sideways on a phone rather than squashing the inputs.
 */
export function PosCart({
  lines,
  units,
  onUpdateQuantity,
  onUpdateDiscount,
  onUpdateSerialNote,
  onUpdateWarrantyMonths,
  onUpdateUnit,
  onRemove,
}: PosCartProps) {
  const t = useTranslations("pos");

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-indigo-300 bg-white/70 py-10 text-center dark:border-indigo-800 dark:bg-card/60">
        <span className="grid size-12 place-items-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
          <Inbox className="size-6" aria-hidden="true" />
        </span>
        <p className="text-xs text-muted-foreground">{t("cartEmpty")}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-200 bg-card shadow-sm dark:border-indigo-900">
      <div className="max-h-[60dvh] overflow-auto lg:max-h-[50dvh]">
        <Table className="min-w-[44rem] table-fixed text-xs lg:min-w-0">
          <TableHeader className="sticky top-0 z-10 bg-indigo-700 [&_tr]:hover:bg-indigo-700 dark:bg-indigo-900 dark:[&_tr]:hover:bg-indigo-900">
            <TableRow>
              <TableHead className="h-9 px-2 text-xs text-white pl-3 text-left">{t("cart.product")}</TableHead>
              <TableHead className="h-9 px-2 text-xs text-white w-28 text-center">{t("cart.quantity")}</TableHead>
              <TableHead className="h-9 px-2 text-xs text-white w-24 text-right">{t("cart.unitPriceShort")}</TableHead>
              <TableHead className="h-9 px-2 text-xs text-white w-20 text-center">{t("cart.discountShort")}</TableHead>
              <TableHead className="h-9 px-2 text-xs text-white w-24 text-right">{t("cart.subtotal")}</TableHead>
              <TableHead className="h-9 w-10 px-1" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line, index) => {
              const subtotal = line.quantity * line.unitPrice - line.discountAmount;
              // Base unit, the product's own units (its own rate/prices), then company units.
              const unitOptions = productUnitOptions(line, units);
              const baseUnitName = unitOptions[0].name || t("cart.baseUnitOption");
              return (
                <TableRow key={`${line.productId}-${index}`} className="even:bg-indigo-50/60 dark:even:bg-indigo-950/30">
                  <TableCell className="py-2 pr-2 pl-3 align-middle whitespace-normal">
                    <div className="flex items-start gap-2">
                    <ProductThumbnail imageUrl={line.imageUrl} size={40} />
                    <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
                      <span className="text-[13px] leading-tight font-medium text-foreground">
                        {line.productName}
                        {line.variantLabel && <span className="text-muted-foreground"> — {line.variantLabel}</span>}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{line.sku}</span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {unitOptions.length > 1 && (
                        <Select
                          value={line.unitId ?? BASE_UNIT_VALUE}
                          onValueChange={(value) =>
                            onUpdateUnit(
                              index,
                              unitOptions.find((o) => (o.isBase ? BASE_UNIT_VALUE : o.unitId) === value) ?? unitOptions[0],
                            )
                          }
                        >
                          <SelectTrigger className="h-6 w-[5.5rem] px-2 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={BASE_UNIT_VALUE}>{baseUnitName}</SelectItem>
                            {unitOptions.slice(1).map((option) => (
                              <SelectItem key={option.unitId} value={option.unitId}>
                                {option.name} ({option.factor}x)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <Input
                        value={line.serialNote ?? ""}
                        onChange={(event) => onUpdateSerialNote(index, event.target.value)}
                        placeholder={t("cart.serialShort")}
                        aria-label={t("cart.serialNotePlaceholder")}
                        className="h-6 min-w-[4.5rem] flex-1 px-2 text-[11px] md:text-[11px]"
                      />
                      <div
                        className="flex items-center gap-1"
                        title={
                          line.warrantyMonths > 0
                            ? `${line.warrantyMonths} ${t(line.warrantyType === "GUARANTEE" ? "cart.guaranteeMonths" : "cart.warrantyMonths")}`
                            : t("cart.noWarranty")
                        }
                      >
                        <ShieldCheck
                          className={`size-3.5 shrink-0 ${line.warrantyMonths > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground/60"}`}
                          aria-hidden="true"
                        />
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          max="240"
                          value={line.warrantyMonths}
                          onChange={(event) =>
                            onUpdateWarrantyMonths(index, Math.max(0, Math.floor(Number(event.target.value) || 0)))
                          }
                          aria-label={t("cart.warrantyMonthsLabel")}
                          className="h-6 w-10 px-1 text-center text-[11px] md:text-[11px]"
                        />
                        <span className="text-[11px] text-muted-foreground">{t("cart.monthsShort")}</span>
                      </div>
                    </div>
                    </div>
                    </div>
                  </TableCell>

                  <TableCell className="px-2 py-2 align-middle">
                    {line.sellByWeight ? (
                      <Input
                        type="number"
                        step="1"
                        min="0"
                        value={line.quantity}
                        onChange={(event) => onUpdateQuantity(index, Number(event.target.value))}
                        className="mx-auto h-7 w-20 text-center text-xs md:text-xs"
                      />
                    ) : (
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => onUpdateQuantity(index, Math.max(1, line.quantity - 1))}
                          aria-label={t("cart.decrease")}
                        >
                          <Minus aria-hidden="true" />
                        </Button>
                        <Input
                          type="number"
                          step="1"
                          min="1"
                          value={line.quantity}
                          onChange={(event) => onUpdateQuantity(index, Number(event.target.value))}
                          className="h-7 w-11 px-1 text-center text-xs md:text-xs"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => onUpdateQuantity(index, line.quantity + 1)}
                          aria-label={t("cart.increase")}
                        >
                          <Plus aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </TableCell>

                  <TableCell className="px-2 py-2 text-right align-middle text-[13px] tabular-nums">
                    ৳ {line.unitPrice.toLocaleString("en-BD")}
                  </TableCell>

                  <TableCell className="px-2 py-2 align-middle">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.discountAmount}
                      onChange={(event) => onUpdateDiscount(index, Number(event.target.value))}
                      aria-label={t("cart.discount")}
                      className="mx-auto h-7 w-16 px-1.5 text-center text-xs md:text-xs"
                    />
                  </TableCell>

                  <TableCell className="px-2 py-2 text-right align-middle text-[13px] font-semibold tabular-nums text-indigo-700 dark:text-indigo-300">
                    ৳ {subtotal.toLocaleString("en-BD")}
                  </TableCell>

                  <TableCell className="px-1 py-2 text-center align-middle">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="text-rose-600 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950"
                      onClick={() => onRemove(index)}
                      aria-label={t("cart.remove")}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
