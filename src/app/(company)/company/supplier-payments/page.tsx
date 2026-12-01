"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { CompanyPermissionGate } from "@/components/shared/permission-gate";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/formatters/date";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";

import { useCurrentCompany } from "@/features/company/hooks/use-current-company";
import { useListSuppliersQuery } from "@/features/supplier/api/supplier.api";
import { useListSupplierPaymentsQuery } from "@/features/supplier-payment/api/supplier-payment.api";
import { ReportLinkButton } from "@/features/reporting/components/report-link-button";
import { COMPANY_PERMISSIONS } from "@/constants/permissions";

const ALL_SUPPLIERS = "__all__";

export default function SupplierPaymentsPage() {
  return (
    <Suspense fallback={null}>
      <SupplierPaymentsPageContent />
    </Suspense>
  );
}

function SupplierPaymentsPageContent() {
  const t = useTranslations("supplierPayments");
  const { company } = useCurrentCompany();
  const companyId = company?.companyId;
  const searchParams = useSearchParams();
  const [supplierId, setSupplierId] = useState<string>(() => searchParams.get("supplierId") ?? ALL_SUPPLIERS);

  const { data: suppliers } = useListSuppliersQuery(companyId ?? "", { skip: !companyId });
  const [page, setPage] = useState(1);
  // Paged on the server (newest first); each entry carries the supplier's name.
  const { data, isLoading, error, refetch } = useListSupplierPaymentsQuery(
    { companyId: companyId ?? "", supplierId: supplierId === ALL_SUPPLIERS ? undefined : supplierId, page },
    { skip: !companyId },
  );
  const entries = data?.items;

  return (
    <CompanyPermissionGate permission={COMPANY_PERMISSIONS.SUPPLIER_PAYMENT_READ} fallback={<PermissionDenied />}>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<ReportLinkButton report="duePayableLedger" tab="supplier" />}
      />

      <div className="p-3 sm:p-4">
        <div className="mb-4 flex justify-end">
          <Select
            value={supplierId}
            onValueChange={(id) => {
              setSupplierId(id);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-52">
              <SelectValue placeholder={t("filterPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SUPPLIERS}>{t("allSuppliers")}</SelectItem>
              {(suppliers ?? []).map((supplier) => (
                <SelectItem key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!companyId || isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !entries || entries.length === 0 ? (
          <EmptyState title={t("empty")} />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.date")}</TableHead>
                  <TableHead>{t("columns.supplier")}</TableHead>
                  <TableHead>{t("columns.type")}</TableHead>
                  <TableHead className="text-right">{t("columns.amount")}</TableHead>
                  <TableHead>{t("columns.note")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{formatDate(entry.createdAt)}</TableCell>
                    <TableCell className="font-medium text-foreground">
                      {entry.supplier?.name ?? suppliers?.find((s) => s.id === entry.supplierId)?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{t(`entryType.${entry.entryType}`)}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {Number(entry.amount).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{entry.note ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {data?.meta && data.meta.totalPages > 1 && (
          <DataTablePagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            onPageChange={setPage}
          />
        )}
      </div>
    </CompanyPermissionGate>
  );
}
