
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { CompanyPermissionGate } from "@/components/shared/permission-gate";
import { ActionConfirmDialog } from "@/components/shared/action-confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useCurrentCompany } from "@/features/company/hooks/use-current-company";
import { useAssignedLocations } from "@/features/location/hooks/use-assigned-locations";
import { useGetCustomerQuery } from "@/features/customer/api/customer.api";
import { CustomerPicker } from "@/features/customer/components/customer-picker";
import { useGetCompanySettingsQuery } from "@/features/company-settings/api/company-settings.api";
import { useListUnitsQuery } from "@/features/unit/api/unit.api";
import { ReportLinkButton } from "@/features/reporting/components/report-link-button";
import { useCart } from "@/features/pos/hooks/use-cart";
import { useTender } from "@/features/pos/hooks/use-tender";
import { useOnlineStatus } from "@/features/pos/hooks/use-online-status";
import { ProductSearchInput } from "@/features/pos/components/product-search-input";
import { PosInsightsBar } from "@/features/pos/components/pos-insights-bar";
import { VariantSelectDialog } from "@/features/pos/components/variant-select-dialog";
import { PosCart } from "@/features/pos/components/pos-cart";
import { PosQuickCustomerDialog } from "@/features/pos/components/pos-quick-customer-dialog";
import type { Product } from "@/types/product";
import type { ProductVariant } from "@/types/product-variant";
import { PosQuickPicks } from "@/features/pos/components/pos-quick-picks";
import { TenderSection } from "@/features/pos/components/tender-section";
import { useCreateSaleMutation } from "@/features/sale/api/sale.api";
import { useMyOpenSession } from "@/features/cash-drawer/hooks/use-my-open-session";
import { normalizeApiError } from "@/lib/api-error";
import { resolveBusinessErrorMessage } from "@/lib/business-error-messages";
import { COMPANY_PERMISSIONS } from "@/constants/permissions";

const NO_CUSTOMER = "__none__";

export default function PosPage() {
  const t = useTranslations("pos");
  const tCommon = useTranslations("common");
  const tCashDrawer = useTranslations("cashDrawer");
  const locale = useLocale();
  const router = useRouter();
  const { company } = useCurrentCompany();
  const companyId = company?.companyId;

  const { session: openCashDrawerSession } = useMyOpenSession(companyId);
  const isOnline = useOnlineStatus();

  const { locations } = useAssignedLocations(companyId);
  const salesLocations = locations.filter((location) => location.isSalesEnabled);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const locationId = selectedLocationId ?? salesLocations[0]?.id ?? "";

  const { data: settings } = useGetCompanySettingsQuery(companyId ?? "", { skip: !companyId });
  const { data: units } = useListUnitsQuery(companyId ?? "", { skip: !companyId });

  const [customerId, setCustomerId] = useState(NO_CUSTOMER);
  // Only the selected customer is fetched (fresh, so the due-limit check uses
  // the current balance) — the full customer list is never downloaded.
  const { data: customer } = useGetCustomerQuery(
    { companyId: companyId ?? "", id: customerId },
    { skip: !companyId || customerId === NO_CUSTOMER },
  );
  // A WHOLESALE customer gets wholesale prices on every cart line (same rule as the server).
  const isWholesaleCustomer = customer?.customerType === "WHOLESALE";

  const [saleDiscountInput, setSaleDiscountInput] = useState("");
  const saleDiscountAmount = Number(saleDiscountInput) || 0;

  const {
    lines,
    addProduct,
    updateQuantity,
    updateDiscount,
    updateSerialNote,
    updateWarrantyMonths,
    updateUnit,
    removeLine,
    clear: clearCart,
  } = useCart(isWholesaleCustomer);
  const tender = useTender();

  // A hasVariants product never adds straight to the cart — it opens this
  // dialog first (see VariantSelectDialog's own comment for why a flat
  // list of real variants, not independent Size/Color chip pickers).
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null);

  function handleSelectProduct(product: Product, variant?: ProductVariant) {
    // A scanned barcode that matched a specific ProductVariant already
    // resolved the exact variant server-side — add it straight to the
    // cart, skipping the manual picker this same `hasVariants` product
    // would otherwise need.
    if (variant) {
      addProduct(product, variant);
      return;
    }
    if (product.hasVariants) {
      setVariantPickerProduct(product);
      return;
    }
    addProduct(product);
  }

  function handleSelectVariant(variant: ProductVariant) {
    if (variantPickerProduct) addProduct(variantPickerProduct, variant);
    setVariantPickerProduct(null);
  }

  const [pendingDueConfirm, setPendingDueConfirm] = useState(false);
  const [createSale, { isLoading }] = useCreateSaleMutation();

  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const itemDiscountTotal = lines.reduce((sum, line) => sum + line.discountAmount, 0);
  const afterItemDiscounts = subtotal - itemDiscountTotal;
  const afterSaleDiscount = afterItemDiscounts - saleDiscountAmount;
  const taxAmount = settings?.enableTax ? afterSaleDiscount * (Number(settings.defaultTaxRate) / 100) : 0;
  const totalAmount = Math.round(afterSaleDiscount + taxAmount);

  const entered = tender.lines.reduce((sum, line) => sum + line.amount, 0);
  const dueAmount = tender.lines.filter((line) => line.method === "DUE").reduce((sum, line) => sum + line.amount, 0);

  const exceedsDueLimit =
    !!customer &&
    dueAmount > 0 &&
    settings?.maxCustomerDueLimit != null &&
    Number(customer.dueBalance) + dueAmount > Number(settings.maxCustomerDueLimit);

  function buildSalePayload() {
    return {
      locationId,
      customerId: customerId === NO_CUSTOMER ? undefined : customerId,
      items: lines.map((line) => ({
        productId: line.productId,
        variantId: line.variantId,
        unitId: line.unitId,
        quantity: line.quantity,
        discountAmount: line.discountAmount || undefined,
        serialNote: line.serialNote?.trim() || undefined,
        // Always sent (0 = explicitly no warranty), so what the cashier saw
        // in the cart is exactly what gets stored, even if the Product's
        // default changed in the meantime.
        warrantyMonths: line.warrantyMonths,
        warrantyType: line.warrantyMonths > 0 ? line.warrantyType : undefined,
      })),
      saleDiscountAmount: saleDiscountAmount || undefined,
      payments: tender.lines.filter((line) => line.amount > 0).map((line) => ({ method: line.method, amount: line.amount })),
    };
  }

  async function submitSale() {
    if (!isOnline) {
      toast.error(t("offline.description"));
      return;
    }

    const result = await createSale({
      companyId: companyId!,
      body: buildSalePayload(),
    });

    if ("error" in result) {
      const normalized = normalizeApiError(result.error);
      toast.error(resolveBusinessErrorMessage(normalized.message, locale));
      return;
    }

    if (result.data.warnings.includes("DUE_LIMIT_EXCEEDED")) {
      toast.warning(t("dueLimitDialog.description"));
    }
    toast.success(t("submit.success"));
    clearCart();
    tender.reset();
    router.push(`/company/sales/${result.data.sale.id}/receipt`);
  }

  function handleCompleteSale() {
    if (lines.length === 0 || !locationId) return;

    if (Math.abs(totalAmount - entered) >= 0.01) {
      toast.error(t("submit.paymentMismatch"));
      return;
    }
    if (dueAmount > 0 && customerId === NO_CUSTOMER) {
      toast.error(t("submit.customerRequiredForDue"));
      return;
    }
    if (exceedsDueLimit) {
      setPendingDueConfirm(true);
      return;
    }
    void submitSale();
  }

  const canSubmit = isOnline && lines.length > 0 && !!locationId && Math.abs(totalAmount - entered) < 0.01;

  return (
    <CompanyPermissionGate permission={COMPANY_PERMISSIONS.SALE_CREATE} fallback={<PermissionDenied />}>
      {/* <PageHeader title={t("title")} description={t("description")} /> */}

      <div className="grid min-h-full gap-3 bg-gradient-to-br from-sky-50 via-violet-50 to-amber-50 px-3 py-3 dark:from-sky-950/30 dark:via-violet-950/20 dark:to-amber-950/20 lg:grid-cols-[minmax(0,1fr)_20.5rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2 rounded-2xl border border-white/70 bg-white/70 p-2 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5">
            <ReportLinkButton report="saleRegister" newTab />
            <ReportLinkButton report="purchaseRegister" newTab />
            <ReportLinkButton report="profitReport" newTab />
            <ReportLinkButton report="stockReport" newTab />
            <ReportLinkButton report="duePayableLedger" newTab />
          </div>
          {!isOnline && (
            <Alert variant="destructive" className="px-2.5 py-1.5 text-xs">
              <AlertTitle>{t("offline.badge")}</AlertTitle>
              <AlertDescription>{t("offline.description")}</AlertDescription>
            </Alert>
          )}
          {!openCashDrawerSession && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl border border-amber-300 bg-amber-100/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <span className="font-medium">{tCashDrawer("posNudge.title")}</span>
              <span className="opacity-80">{tCashDrawer("posNudge.description")}</span>
              <Link href="/company/cash-drawer" className="font-medium underline">
                {tCashDrawer("posNudge.link")}
              </Link>
            </div>
          )}

          <div className="flex flex-col gap-2 rounded-2xl border border-sky-200 bg-white/80 p-2.5 shadow-sm dark:border-sky-900 dark:bg-card/80 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xs lg:w-44 lg:shrink-0">
            <label className="mb-0.5 block text-xs font-semibold text-sky-700 dark:text-sky-300">{t("location")}</label>
            <Select value={locationId} onValueChange={setSelectedLocationId}>
              <SelectTrigger className="w-full text-xs lg:h-8">
                <SelectValue placeholder={t("locationPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {salesLocations.map((location) => (
                  <SelectItem key={location.id} value={location.id}>
                    {location.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {salesLocations.length === 0 && (
              <p className="mt-1 text-xs text-destructive">{t("noSalesLocations")}</p>
            )}
          </div>

          {companyId && locationId && (
            <PosInsightsBar
              companyId={companyId}
              locationId={locationId}
              locationName={salesLocations.find((location) => location.id === locationId)?.name ?? ""}
            />
          )}
          </div>

          <ProductSearchInput
            companyId={companyId ?? ""}
            locationId={locationId}
            onSelectProduct={handleSelectProduct}
            barcodeEnabled={settings?.enableBarcode ?? true}
          />

          <PosCart
            lines={lines}
            units={units ?? []}
            onUpdateQuantity={updateQuantity}
            onUpdateDiscount={updateDiscount}
            onUpdateSerialNote={updateSerialNote}
            onUpdateWarrantyMonths={updateWarrantyMonths}
            onUpdateUnit={updateUnit}
            onRemove={removeLine}
          />

          {companyId && locationId && (
            <PosQuickPicks
              companyId={companyId}
              locationId={locationId}
              onSelectProduct={(product) => handleSelectProduct(product)}
            />
          )}

          <VariantSelectDialog
            companyId={companyId ?? ""}
            product={variantPickerProduct}
            onOpenChange={(open) => !open && setVariantPickerProduct(null)}
            onSelectVariant={handleSelectVariant}
          />
        </div>

        <div className="space-y-2 lg:sticky lg:top-2">
          <Card size="sm" className="rounded-2xl border-t-4 border-t-violet-500 shadow-md">
            <CardContent className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("summary.subtotal")}</span>
                <span className="tabular-nums">
                  ৳ {subtotal.toLocaleString("en-BD")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("summary.itemDiscount")}</span>
                <span className="tabular-nums">
                  ৳ {itemDiscountTotal.toLocaleString("en-BD")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t("summary.saleDiscount")}</span>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  value={saleDiscountInput}
                  onChange={(event) => setSaleDiscountInput(event.target.value)}
                  placeholder={t("saleDiscountPlaceholder")}
                  className="h-7 w-24 text-right text-xs md:text-xs"
                />
              </div>
              {settings?.enableTax && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("summary.tax")}</span>
                  <span className="tabular-nums">
                    ৳ {taxAmount.toLocaleString("en-BD")}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2.5 text-lg font-bold text-white shadow-sm">
                <span>{t("summary.total")}</span>
                <span className="tabular-nums">
                  ৳ {totalAmount.toLocaleString("en-BD")}
                </span>
              </div>

              <div className="pt-1.5">
                <label className="mb-0.5 block text-xs font-semibold text-violet-700 dark:text-violet-300">{t("customer.label")}</label>
                <div className="flex items-center gap-1.5">
                  {companyId && (
                    <CustomerPicker
                      companyId={companyId}
                      value={customerId === NO_CUSTOMER ? "" : customerId}
                      onChange={(id) => setCustomerId(id || NO_CUSTOMER)}
                      placeholder={t("customer.placeholder")}
                    />
                  )}
                  {companyId && (
                    <PosQuickCustomerDialog companyId={companyId} onCreated={setCustomerId} />
                  )}
                </div>
                {customer && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("customer.dueBalance", {
                      balance: `৳ ${Number(customer.dueBalance).toLocaleString("en-BD")}`,
                    })}
                  </p>
                )}
                {isWholesaleCustomer && (
                  <p className="mt-1 inline-flex rounded bg-blue-500/10 px-1.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                    {t("customer.wholesalePricing")}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card size="sm" className="rounded-2xl border-t-4 border-t-emerald-500 shadow-md">
            <CardContent>
              <TenderSection
                lines={tender.lines}
                total={totalAmount}
                entered={entered}
                onAddLine={tender.addLine}
                onUpdateMethod={tender.updateMethod}
                onUpdateAmount={tender.updateAmount}
                onRemoveLine={tender.removeLine}
              />
            </CardContent>
          </Card>

          <Button
            className="h-12 w-full rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-base font-bold text-white shadow-lg shadow-emerald-600/25 hover:from-emerald-800 hover:to-teal-800"
            size="lg" disabled={!canSubmit || isLoading} onClick={handleCompleteSale}>
            {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {t("submit.button")}
          </Button>
        </div>
      </div>

      <ActionConfirmDialog
        open={pendingDueConfirm}
        onOpenChange={setPendingDueConfirm}
        title={t("dueLimitDialog.title")}
        description={t("dueLimitDialog.description")}
        confirmLabel={tCommon("confirm")}
        cancelLabel={tCommon("cancel")}
        isLoading={isLoading}
        onConfirm={() => {
          setPendingDueConfirm(false);
          void submitSale();
        }}
      />
    </CompanyPermissionGate>
  );
}


// "use client";

// import { useState } from "react";
// import { useRouter } from "next/navigation";
// import { useLocale, useTranslations } from "next-intl";
// import { Loader2 } from "lucide-react";
// import { toast } from "sonner";

// import Link from "next/link";
// import { PageHeader } from "@/components/shared/page-header";
// import { PermissionDenied } from "@/components/shared/permission-denied";
// import { CompanyPermissionGate } from "@/components/shared/permission-gate";
// import { ActionConfirmDialog } from "@/components/shared/action-confirm-dialog";
// import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select";

// import { useCurrentCompany } from "@/features/company/hooks/use-current-company";
// import { useAssignedLocations } from "@/features/location/hooks/use-assigned-locations";
// import { useListCustomersQuery } from "@/features/customer/api/customer.api";
// import { useGetCompanySettingsQuery } from "@/features/company-settings/api/company-settings.api";
// import { useListUnitsQuery } from "@/features/unit/api/unit.api";
// import { useCart } from "@/features/pos/hooks/use-cart";
// import { useTender } from "@/features/pos/hooks/use-tender";
// import { useOnlineStatus } from "@/features/pos/hooks/use-online-status";
// import { usePendingSalesCount } from "@/features/pos/hooks/use-pending-sales-count";
// import { queuePendingSale } from "@/features/pos/lib/offline-sale-queue";
// import { ProductSearchInput } from "@/features/pos/components/product-search-input";
// import { VariantSelectDialog } from "@/features/pos/components/variant-select-dialog";
// import { PosCart } from "@/features/pos/components/pos-cart";
// import type { Product } from "@/types/product";
// import type { ProductVariant } from "@/types/product-variant";
// import { TenderSection } from "@/features/pos/components/tender-section";
// import { useCreateSaleMutation } from "@/features/sale/api/sale.api";
// import { useMyOpenSession } from "@/features/cash-drawer/hooks/use-my-open-session";
// import { normalizeApiError } from "@/lib/api-error";
// import { resolveBusinessErrorMessage } from "@/lib/business-error-messages";
// import { COMPANY_PERMISSIONS } from "@/constants/permissions";

// const NO_CUSTOMER = "__none__";

// export default function PosPage() {
//   const t = useTranslations("pos");
//   const tCommon = useTranslations("common");
//   const tCashDrawer = useTranslations("cashDrawer");
//   const locale = useLocale();
//   const router = useRouter();
//   const { company } = useCurrentCompany();
//   const companyId = company?.companyId;

//   const { session: openCashDrawerSession } = useMyOpenSession(companyId);
//   const isOnline = useOnlineStatus();
//   const { count: pendingSalesCount, refresh: refreshPendingSalesCount } = usePendingSalesCount(companyId);

//   const { locations } = useAssignedLocations(companyId);
//   const salesLocations = locations.filter((location) => location.isSalesEnabled);
//   const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
//   const locationId = selectedLocationId ?? salesLocations[0]?.id ?? "";

//   const { data: customers } = useListCustomersQuery(companyId ?? "", { skip: !companyId });
//   const { data: settings } = useGetCompanySettingsQuery(companyId ?? "", { skip: !companyId });
//   const { data: units } = useListUnitsQuery(companyId ?? "", { skip: !companyId });

//   const [customerId, setCustomerId] = useState(NO_CUSTOMER);
//   const customer = customers?.find((c) => c.id === customerId);

//   const [saleDiscountInput, setSaleDiscountInput] = useState("");
//   const saleDiscountAmount = Number(saleDiscountInput) || 0;

//   const { lines, addProduct, updateQuantity, updateDiscount, updateSerialNote, updateUnit, removeLine, clear: clearCart } = useCart();
//   const tender = useTender();

//   // A hasVariants product never adds straight to the cart — it opens this
//   // dialog first (see VariantSelectDialog's own comment for why a flat
//   // list of real variants, not independent Size/Color chip pickers).
//   const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null);

//   function handleSelectProduct(product: Product, variant?: ProductVariant) {
//     // A scanned barcode that matched a specific ProductVariant already
//     // resolved the exact variant server-side — add it straight to the
//     // cart, skipping the manual picker this same `hasVariants` product
//     // would otherwise need.
//     if (variant) {
//       addProduct(product, variant);
//       return;
//     }
//     if (product.hasVariants) {
//       setVariantPickerProduct(product);
//       return;
//     }
//     addProduct(product);
//   }

//   function handleSelectVariant(variant: ProductVariant) {
//     if (variantPickerProduct) addProduct(variantPickerProduct, variant);
//     setVariantPickerProduct(null);
//   }

//   const [pendingDueConfirm, setPendingDueConfirm] = useState(false);
//   const [createSale, { isLoading }] = useCreateSaleMutation();

//   const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
//   const itemDiscountTotal = lines.reduce((sum, line) => sum + line.discountAmount, 0);
//   const afterItemDiscounts = subtotal - itemDiscountTotal;
//   const afterSaleDiscount = afterItemDiscounts - saleDiscountAmount;
//   const taxAmount = settings?.enableTax ? afterSaleDiscount * (Number(settings.defaultTaxRate) / 100) : 0;
//   const totalAmount = Math.round(afterSaleDiscount + taxAmount);

//   const entered = tender.lines.reduce((sum, line) => sum + line.amount, 0);
//   const dueAmount = tender.lines.filter((line) => line.method === "DUE").reduce((sum, line) => sum + line.amount, 0);

//   const exceedsDueLimit =
//     !!customer &&
//     dueAmount > 0 &&
//     settings?.maxCustomerDueLimit != null &&
//     Number(customer.dueBalance) + dueAmount > Number(settings.maxCustomerDueLimit);

//   function buildSalePayload() {
//     return {
//       locationId,
//       customerId: customerId === NO_CUSTOMER ? undefined : customerId,
//       items: lines.map((line) => ({
//         productId: line.productId,
//         variantId: line.variantId,
//         unitId: line.unitId,
//         quantity: line.quantity,
//         discountAmount: line.discountAmount || undefined,
//         serialNote: line.serialNote?.trim() || undefined,
//       })),
//       saleDiscountAmount: saleDiscountAmount || undefined,
//       payments: tender.lines.filter((line) => line.amount > 0).map((line) => ({ method: line.method, amount: line.amount })),
//     };
//   }

//   async function queueSaleOffline() {
//     const idempotencyKey = crypto.randomUUID();
//     await queuePendingSale({
//       idempotencyKey,
//       companyId: companyId!,
//       payload: { ...buildSalePayload(), idempotencyKey },
//       createdAt: new Date().toISOString(),
//     });
//     toast.success(t("offline.queuedMessage"));
//     clearCart();
//     tender.reset();
//     void refreshPendingSalesCount();
//   }

//   async function submitSale() {
//     // Offline path — never touches the network. `navigator.onLine` is the
//     // fast, proactive signal (skips the request entirely when already
//     // known offline), but it's not the ground truth: some browsers/DevTools
//     // network-throttling configurations block requests without ever
//     // flipping it, and on a real device a flaky connection can report
//     // "online" right up until the request itself fails. So the reactive
//     // check below (a FETCH_ERROR/TIMEOUT_ERROR from the actual attempt) is
//     // the real fallback that guarantees a sale is never silently lost —
//     // it queues instead of just showing an error toast. A genuine business
//     // rejection (insufficient stock, validation, etc.) still surfaces
//     // normally, unchanged from before.
//     if (!isOnline) {
//       await queueSaleOffline();
//       return;
//     }

//     const result = await createSale({
//       companyId: companyId!,
//       body: buildSalePayload(),
//     });

//     if ("error" in result) {
//       const normalized = normalizeApiError(result.error);
//       if (normalized.status === "FETCH_ERROR" || normalized.status === "TIMEOUT_ERROR") {
//         await queueSaleOffline();
//         return;
//       }
//       toast.error(resolveBusinessErrorMessage(normalized.message, locale));
//       return;
//     }

//     if (result.data.warnings.includes("DUE_LIMIT_EXCEEDED")) {
//       toast.warning(t("dueLimitDialog.description"));
//     }
//     toast.success(t("submit.success"));
//     clearCart();
//     tender.reset();
//     router.push(`/company/sales/${result.data.sale.id}/receipt`);
//   }

//   function handleCompleteSale() {
//     if (lines.length === 0 || !locationId) return;

//     if (Math.abs(totalAmount - entered) >= 0.01) {
//       toast.error(t("submit.paymentMismatch"));
//       return;
//     }
//     if (dueAmount > 0 && customerId === NO_CUSTOMER) {
//       toast.error(t("submit.customerRequiredForDue"));
//       return;
//     }
//     if (exceedsDueLimit) {
//       setPendingDueConfirm(true);
//       return;
//     }
//     void submitSale();
//   }

//   const canSubmit = lines.length > 0 && !!locationId && Math.abs(totalAmount - entered) < 0.01;

//   return (
//     <CompanyPermissionGate permission={COMPANY_PERMISSIONS.SALE_CREATE} fallback={<PermissionDenied />}>
//       {/* <PageHeader title={t("title")} description={t("description")} /> */}

//       <div className="grid gap-6 px-4 py-2 lg:grid-cols-[2fr_1fr]">
//         <div className="space-y-4">
//           {!isOnline && (
//             <Alert variant="destructive">
//               <AlertTitle>{t("offline.badge")}</AlertTitle>
//               <AlertDescription>{t("offline.description")}</AlertDescription>
//             </Alert>
//           )}
//           {pendingSalesCount > 0 && (
//             <Alert>
//               <AlertTitle>{t("offline.pendingTitle")}</AlertTitle>
//               <AlertDescription>{t("offline.pendingCount", { count: pendingSalesCount })}</AlertDescription>
//             </Alert>
//           )}
//           {!openCashDrawerSession && (
//             <Alert>
//               <AlertTitle>{tCashDrawer("posNudge.title")}</AlertTitle>
//               <AlertDescription>
//                 {tCashDrawer("posNudge.description")}{" "}
//                 <Link href="/company/cash-drawer" className="font-medium underline">
//                   {tCashDrawer("posNudge.link")}
//                 </Link>
//               </AlertDescription>
//             </Alert>
//           )}

//           <div className="max-w-xs">
//             <label className="mb-1 block text-sm font-medium">{t("location")}</label>
//             <Select value={locationId} onValueChange={setSelectedLocationId}>
//               <SelectTrigger className="w-full">
//                 <SelectValue placeholder={t("locationPlaceholder")} />
//               </SelectTrigger>
//               <SelectContent>
//                 {salesLocations.map((location) => (
//                   <SelectItem key={location.id} value={location.id}>
//                     {location.name}
//                   </SelectItem>
//                 ))}
//               </SelectContent>
//             </Select>
//             {salesLocations.length === 0 && (
//               <p className="mt-1 text-sm text-destructive">{t("noSalesLocations")}</p>
//             )}
//           </div>

//           <ProductSearchInput
//             companyId={companyId ?? ""}
//             onSelectProduct={handleSelectProduct}
//             barcodeEnabled={settings?.enableBarcode ?? true}
//           />

//           <VariantSelectDialog
//             companyId={companyId ?? ""}
//             product={variantPickerProduct}
//             onOpenChange={(open) => !open && setVariantPickerProduct(null)}
//             onSelectVariant={handleSelectVariant}
//           />

//           <PosCart
//             lines={lines}
//             units={units ?? []}
//             onUpdateQuantity={updateQuantity}
//             onUpdateDiscount={updateDiscount}
//             onUpdateSerialNote={updateSerialNote}
//             onUpdateUnit={updateUnit}
//             onRemove={removeLine}
//           />
//         </div>

//         <div className="space-y-4">
//           <Card>
//             <CardHeader>
//               <CardTitle>{t("summary.total")}</CardTitle>
//             </CardHeader>
//             <CardContent className="space-y-2 text-sm">
//               <div className="flex justify-between">
//                 <span className="text-muted-foreground">{t("summary.subtotal")}</span>
//                 {/* <span className="tabular-nums">{subtotal.toLocaleString()}</span> */}
//                 <span className="tabular-nums">
//                   ৳ {subtotal.toLocaleString("en-BD")}
//                 </span>
//               </div>
//               <div className="flex justify-between">
//                 <span className="text-muted-foreground">{t("summary.itemDiscount")}</span>
//                 {/* <span className="tabular-nums">{itemDiscountTotal.toLocaleString()}</span> */}
//                 <span className="tabular-nums">
//                   ৳ {itemDiscountTotal.toLocaleString("en-BD")}
//                 </span>
//               </div>
//               <div className="flex items-center justify-between gap-2">
//                 <span className="text-muted-foreground">{t("summary.saleDiscount")}</span>
//                 <Input
//                   type="number"
//                   step="1"
//                   min="0"
//                   value={saleDiscountInput}
//                   onChange={(event) => setSaleDiscountInput(event.target.value)}
//                   placeholder={t("saleDiscountPlaceholder")}
//                   className="w-28 text-right"
//                 />
//               </div>
//               {settings?.enableTax && (
//                 <div className="flex justify-between">
//                   <span className="text-muted-foreground">{t("summary.tax")}</span>
//                   {/* <span className="tabular-nums">{taxAmount.toLocaleString()}</span> */}
//                   <span className="tabular-nums">
//                     ৳ {taxAmount.toLocaleString("en-BD")}
//                   </span>
//                 </div>
//               )}
//               <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
//                 <span>{t("summary.total")}</span>
//                 {/* <span className="tabular-nums">{totalAmount.toLocaleString()}</span> */}
//                 <span className="tabular-nums">
//                   ৳ {totalAmount.toLocaleString("en-BD")}
//                 </span>
//               </div>

//               <div className="pt-2">
//                 <label className="mb-1 block text-sm font-medium">{t("customer.label")}</label>
//                 <Select value={customerId} onValueChange={setCustomerId}>
//                   <SelectTrigger className="w-full">
//                     <SelectValue placeholder={t("customer.placeholder")} />
//                   </SelectTrigger>
//                   <SelectContent>
//                     <SelectItem value={NO_CUSTOMER}>{t("customer.none")}</SelectItem>
//                     {(customers ?? []).map((c) => (
//                       <SelectItem key={c.id} value={c.id}>
//                         {c.name}
//                       </SelectItem>
//                     ))}
//                   </SelectContent>
//                 </Select>
//                 {customer && (
//                   <p className="mt-1 text-xs text-muted-foreground">
//                     {/* {t("customer.dueBalance", { balance: Number(customer.dueBalance).toLocaleString() })} */}
//                     {t("customer.dueBalance", {
//                       balance: `৳ ${Number(customer.dueBalance).toLocaleString("en-BD")}`,
//                     })}
//                   </p>
//                 )}

//               </div>
//             </CardContent>
//           </Card>

//           <Card>
//             <CardContent className="pt-6">
//               <TenderSection
//                 lines={tender.lines}
//                 total={totalAmount}
//                 entered={entered}
//                 onAddLine={tender.addLine}
//                 onUpdateMethod={tender.updateMethod}
//                 onUpdateAmount={tender.updateAmount}
//                 onRemoveLine={tender.removeLine}
//               />
//             </CardContent>
//           </Card>

//           <Button className="w-full" size="lg" disabled={!canSubmit || isLoading} onClick={handleCompleteSale}>
//             {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
//             {t("submit.button")}
//           </Button>
//         </div>
//       </div>

//       <ActionConfirmDialog
//         open={pendingDueConfirm}
//         onOpenChange={setPendingDueConfirm}
//         title={t("dueLimitDialog.title")}
//         description={t("dueLimitDialog.description")}
//         confirmLabel={tCommon("confirm")}
//         cancelLabel={tCommon("cancel")}
//         isLoading={isLoading}
//         onConfirm={() => {
//           setPendingDueConfirm(false);
//           void submitSale();
//         }}
//       />
//     </CompanyPermissionGate>
//   );
// }
