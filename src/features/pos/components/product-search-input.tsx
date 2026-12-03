"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Layers, MapPin, Mic, Plus, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { useListProductsQuery, useLazyLookupProductByBarcodeQuery } from "@/features/product/api/product.api";
import { useListUnitsQuery } from "@/features/unit/api/unit.api";
import { ProductThumbnail } from "@/features/product/components/product-thumbnail";
import { productUnitOptions } from "@/features/product/lib/product-units";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useBarcodeCapture } from "@/features/pos/hooks/use-barcode-capture";
import { useVoiceSearch } from "@/features/pos/hooks/use-voice-search";
import { normalizeApiError } from "@/lib/api-error";
import type { Product } from "@/types/product";
import type { ProductVariant } from "@/types/product-variant";

const SEARCH_RESULT_LIMIT = 20;

/** Cycled by position so neighbouring results are easy to tell apart. */
const ICON_COLORS = [
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
];

const formatPrice = (value: number) => `৳ ${value.toLocaleString("en-BD")}`;

interface ProductSearchInputProps {
  companyId: string;
  /** Selling branch — each result then shows the product's shelf code there. */
  locationId?: string;
    barcodeEnabled?: boolean;

  /** `variant` is set only when a scanned barcode matched a specific ProductVariant's own barcode — the caller can add it straight to the cart without the manual variant-picker dialog. */
  onSelectProduct: (product: Product, variant?: ProductVariant) => void;
}

/**
 * One always-focused input serves both a human typing a search term and
 * an HID barcode scanner "typing" a code — see `useBarcodeCapture` for
 * the scan/type discriminator. A hand-rolled dropdown (not a new
 * Popover/Command dependency) is enough for a simple type-ahead list.
 *
 * The two paths are deliberately independent queries, not one shared
 * one: manual typing keeps the existing fuzzy, 300ms-debounced
 * `listProducts.search`, while a scan fires `lookupProductByBarcode`
 * directly on Enter — an exact-match query hit immediately, with no
 * debounce to race against. A real USB HID scanner can finish typing a
 * 13-digit code and fire Enter well under 300ms; reusing the debounced
 * search results for a scan meant Enter could land before that timer
 * ever elapsed once, silently selecting a stale/wrong result (or none)
 * — this was a real bug, not just a design choice, fixed by giving scans
 * their own direct lookup instead of reusing the debounced search.
 */
export function ProductSearchInput({ companyId, locationId, onSelectProduct }: ProductSearchInputProps) {
  const t = useTranslations("pos");
  const [value, setValue] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { recordKeystroke, resetCapture, isLikelyScan } = useBarcodeCapture();
  const voice = useVoiceSearch({
    onResult: (text) => {
      // Speech engines often append a full stop; it would break the search term.
      setValue(text.replace(/[.。]+$/, ""));
      setHighlightedIndex(0);
      resetCapture();
      inputRef.current?.focus();
    },
    onError: (error) => {
      toast.error(t(`voice.error.${error}`));
      inputRef.current?.focus();
    },
  });

  const debouncedSearch = useDebouncedValue(value, 300);
  const trimmedSearch = debouncedSearch.trim();

  const { data, isFetching, isError, error } = useListProductsQuery(
    { companyId, search: trimmedSearch, limit: SEARCH_RESULT_LIMIT, binLocationId: locationId || undefined },
    { skip: !companyId || trimmedSearch.length === 0 },
  );
  const results = data?.items ?? [];
  const { data: units } = useListUnitsQuery(companyId, { skip: !companyId });
  // Only claim "nothing found" once the query for exactly what is typed has finished.
  const showNoResults =
    trimmedSearch.length > 0 && value.trim() === trimmedSearch && !isFetching && results.length === 0;
  // A failed search (network down, backend unreachable) used to just
  // leave `results` empty with no indication why — indistinguishable
  // from "no products matched."
  const searchErrorMessage = isError ? normalizeApiError(error).message : null;
  const effectiveHighlightedIndex = Math.min(highlightedIndex, Math.max(results.length - 1, 0));

  const listRef = useRef<HTMLDivElement>(null);
  // Arrow keys can move the highlight past the visible part of the list.
  useEffect(() => {
    listRef.current?.children[effectiveHighlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [effectiveHighlightedIndex]);

  const [triggerBarcodeLookup] = useLazyLookupProductByBarcodeQuery();

  function clearAndRefocus() {
    setValue("");
    resetCapture();
    inputRef.current?.focus();
  }

  /**
   * Every Enter press tries an exact barcode match FIRST, regardless of
   * typing speed — `isLikelyScan` (keystroke-timing) only shapes the UX
   * on a miss (see below), it's never the gate on whether the exact
   * lookup runs at all. A real scanner always wins here since scanned
   * codes match exactly; it also means a developer with no physical
   * scanner can reliably test by typing a real barcode by hand and
   * pressing Enter — the "is this fast enough to be a scan" heuristic
   * would otherwise make manual keyboard testing flaky.
   */
  async function handleEnter(trimmed: string) {
    if (!companyId) return;
    const result = await triggerBarcodeLookup({ companyId, code: trimmed });

    if (result.error) {
      toast.error(normalizeApiError(result.error).message);
      clearAndRefocus();
      return;
    }

    const match = result.data;
    if (match) {
      const isInactive = match.product.status !== "ACTIVE" || (match.variant && match.variant.status !== "ACTIVE");
      if (isInactive) {
        toast.error(t("scanInactive", { code: trimmed }));
        clearAndRefocus();
        return;
      }
      onSelectProduct(match.product, match.variant ?? undefined);
      clearAndRefocus();
      return;
    }

    // No exact barcode match. A real scan (keystroke-timing says so) means
    // this code genuinely isn't in the system — say so plainly, since
    // there's nothing sensible left to fall back to (a scanned code was
    // never meant to be a fuzzy search term). Otherwise, treat it as a
    // normal typed search and select from whatever the debounced search
    // dropdown currently shows, unchanged from before this feature.
    if (isLikelyScan(trimmed.length)) {
      toast.error(t("scanNotFound", { code: trimmed }));
      clearAndRefocus();
      return;
    }

    const selected = results[effectiveHighlightedIndex] ?? results[0];
    if (selected) {
      onSelectProduct(selected);
      clearAndRefocus();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      const trimmed = value.trim();
      if (!trimmed) return;
      void handleEnter(trimmed);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex(Math.min(effectiveHighlightedIndex + 1, Math.max(results.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex(Math.max(effectiveHighlightedIndex - 1, 0));
      return;
    }
    if (event.key === "Escape") {
      setValue("");
      resetCapture();
      return;
    }

    if (event.key.length === 1) recordKeystroke();
  }

  return (
    <div className="relative isolate z-20">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-indigo-500"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("searchPlaceholder")}
        autoFocus
        autoComplete="off"
        className={cn(
          "h-11 rounded-xl border-2 border-indigo-300 bg-white pl-9 shadow-sm focus-visible:border-indigo-500 focus-visible:ring-indigo-500/30 dark:border-indigo-800 dark:bg-card",
          voice.isSupported && "pr-11",
        )}
      />
      {voice.isSupported && (
        <button
          type="button"
          onClick={() => (voice.isListening ? voice.stop() : voice.start())}
          title={voice.isListening ? t("voice.stop") : t("voice.start")}
          aria-label={voice.isListening ? t("voice.stop") : t("voice.start")}
          aria-pressed={voice.isListening}
          className={cn(
            "absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg transition-colors",
            voice.isListening
              ? "animate-pulse bg-rose-600 text-white"
              : "text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950",
          )}
        >
          <Mic className="size-4" aria-hidden="true" />
        </button>
      )}
      {voice.isListening && (
        <div className="absolute z-30 mt-2 w-full rounded-2xl border-2 border-rose-300 bg-popover p-3 text-center text-sm text-rose-700 shadow-xl dark:border-rose-800 dark:text-rose-300">
          {t("voice.listening")}
        </div>
      )}
      {value.trim() && searchErrorMessage && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-destructive/50 bg-popover p-3 text-sm text-destructive shadow-md">
          {searchErrorMessage}
        </div>
      )}
      {value.trim() && !searchErrorMessage && results.length > 0 && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border-2 border-indigo-200 bg-popover shadow-2xl shadow-indigo-900/15 dark:border-indigo-900">
          <div className="flex items-center justify-between gap-2 border-b-2 border-indigo-200 bg-indigo-100 px-3 py-2 text-xs text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-50">
            <span className="text-[13px] font-bold">{t("search.resultCount", { count: results.length })}</span>
            <span className="hidden rounded-md bg-white px-2 py-0.5 font-medium text-indigo-900 sm:block dark:bg-indigo-900 dark:text-indigo-50">{t("search.keyboardHint")}</span>
          </div>
          <div ref={listRef} className="max-h-[min(26rem,60dvh)] divide-y divide-border overflow-y-auto">
            {results.map((product, index) => {
              const [baseUnit, ...otherUnits] = productUnitOptions(product, units ?? []);
              const baseUnitName = baseUnit.name || t("cart.baseUnitOption");
              const isHighlighted = index === effectiveHighlightedIndex;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => {
                    onSelectProduct(product);
                    clearAndRefocus();
                  }}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={cn(
                    "flex w-full items-center gap-3 border-l-4 px-3 py-2.5 text-left transition-colors",
                    isHighlighted
                      ? "border-l-indigo-600 bg-indigo-50 dark:bg-indigo-950/50"
                      : "border-l-transparent",
                  )}
                >
                  <ProductThumbnail
                    imageUrl={product.imageUrl}
                    size={48}
                    fallbackClassName={ICON_COLORS[index % ICON_COLORS.length]}
                  />

                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{product.name}</span>
                    <span className="flex flex-wrap items-center gap-1 text-[11px]">
                      <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-muted-foreground">
                        {product.sku}
                      </span>
                      <span className="rounded-md bg-sky-100 px-1.5 py-0.5 font-medium text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                        {t("search.unit", { unit: baseUnitName })}
                      </span>
                      {otherUnits.map((option) => (
                        <span
                          key={option.unitId}
                          className="rounded-md bg-violet-100 px-1.5 py-0.5 text-violet-800 dark:bg-violet-950 dark:text-violet-300"
                        >
                          {option.name} = {option.factor} {baseUnitName} ·{" "}
                          {formatPrice(option.salePrice ?? Number(product.salePrice) * option.factor)}
                        </span>
                      ))}
                      {product.binCode && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          <MapPin className="size-3" aria-hidden="true" />
                          {product.binCode}
                        </span>
                      )}
                      {product.hasVariants && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-rose-100 px-1.5 py-0.5 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                          <Layers className="size-3" aria-hidden="true" />
                          {t("search.hasVariants")}
                        </span>
                      )}
                    </span>
                  </span>

                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatPrice(Number(product.salePrice))}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">/ {baseUnitName}</span>
                  </span>

                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full",
                      isHighlighted ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {value.trim() && !searchErrorMessage && showNoResults && (
        <div className="absolute z-30 mt-2 w-full rounded-2xl border-2 border-amber-300 bg-popover p-4 text-center text-sm text-muted-foreground shadow-xl dark:border-amber-800">
          {t("search.noResults", { term: trimmedSearch })}
        </div>
      )}
    </div>
  );
}
