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
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { formatDate } from "@/lib/formatters/date";

import { useCurrentCompany } from "@/features/company/hooks/use-current-company";
import { CustomerPicker } from "@/features/customer/components/customer-picker";
import { useListCustomerPaymentsQuery } from "@/features/customer-payment/api/customer-payment.api";
import { ReportLinkButton } from "@/features/reporting/components/report-link-button";
import { COMPANY_PERMISSIONS } from "@/constants/permissions";

export default function CustomerPaymentsPage() {
  return (
    <Suspense fallback={null}>
      <CustomerPaymentsPageContent />
    </Suspense>
  );
}

function CustomerPaymentsPageContent() {
  const t = useTranslations("customerPayments");
  const { company } = useCurrentCompany();
  const companyId = company?.companyId;
  const searchParams = useSearchParams();
  // "" = all customers. The ledger is paged on the server (newest first) and
  // each entry carries the customer's name, so no customer list is downloaded.
  const [customerId, setCustomerId] = useState<string>(() => searchParams.get("customerId") ?? "");
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useListCustomerPaymentsQuery(
    { companyId: companyId ?? "", customerId: customerId || undefined, page },
    { skip: !companyId },
  );
  const entries = data?.items;

  return (
    <CompanyPermissionGate permission={COMPANY_PERMISSIONS.CUSTOMER_PAYMENT_READ} fallback={<PermissionDenied />}>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<ReportLinkButton report="duePayableLedger" />}
      />

      <div className="p-3 sm:p-4">
        <div className="mb-4 flex justify-end">
          {companyId && (
            <CustomerPicker
              companyId={companyId}
              value={customerId}
              onChange={(id) => {
                setCustomerId(id);
                setPage(1);
              }}
              placeholder={t("allCustomers")}
              className="w-64"
            />
          )}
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
                  <TableHead>{t("columns.customer")}</TableHead>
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
                      {entry.customer?.name ?? "—"}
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
