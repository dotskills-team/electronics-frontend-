"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { PageHeader } from "@/components/shared/page-header";
import { PermissionDenied } from "@/components/shared/permission-denied";
import { CompanyPermissionGate } from "@/components/shared/permission-gate";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { useCurrentCompany } from "@/features/company/hooks/use-current-company";
import { useListCustomersQuery } from "@/features/customer/api/customer.api";
import { CreateCustomerDialog } from "@/features/customer/components/create-customer-dialog";
import { CustomerRowActions } from "@/features/customer/components/customer-actions";
import { ReportLinkButton } from "@/features/reporting/components/report-link-button";
import { COMPANY_PERMISSIONS } from "@/constants/permissions";

export default function CustomersPage() {
  const t = useTranslations("customers");
  const { company } = useCurrentCompany();
  const companyId = company?.companyId;

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);

  // Server-side page + search: the customer list grows with the business, so
  // only one page (50) is ever downloaded.
  const { data, isLoading, error, refetch } = useListCustomersQuery(
    { companyId: companyId ?? "", search, page, limit: 50 },
    { skip: !companyId },
  );
  const customers = data?.items;

  return (
    <CompanyPermissionGate permission={COMPANY_PERMISSIONS.CUSTOMER_READ} fallback={<PermissionDenied />}>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<ReportLinkButton report="duePayableLedger" />}
      />

      <div className="p-3 sm:p-4">
        <div className="mb-4 flex flex-wrap justify-end gap-2">
          <Input
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
            placeholder={t("picker.searchList")}
            className="mr-auto max-w-xs"
          />
          <CompanyPermissionGate permission={COMPANY_PERMISSIONS.CUSTOMER_PAYMENT_READ}>
            <Button variant="outline" asChild>
              <Link href="/company/customer-payments">{t("viewPaymentLedger")}</Link>
            </Button>
          </CompanyPermissionGate>
          {companyId && <CreateCustomerDialog companyId={companyId} />}
        </div>

        {!companyId || isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !customers || customers.length === 0 ? (
          <EmptyState title={t("empty")} />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.name")}</TableHead>
                  <TableHead>{t("columns.phone")}</TableHead>
                  <TableHead>{t("columns.type")}</TableHead>
                  <TableHead className="text-right">{t("columns.dueBalance")}</TableHead>
                  <TableHead>{t("columns.status")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-medium text-foreground">{customer.name}</TableCell>
                    <TableCell className="text-muted-foreground">{customer.phone ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{t(`type.${customer.customerType}`)}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {Number(customer.dueBalance).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={customer.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <CustomerRowActions companyId={companyId} customer={customer} />
                    </TableCell>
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
