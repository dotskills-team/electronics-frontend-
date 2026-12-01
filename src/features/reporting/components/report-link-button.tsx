"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Boxes, FileSpreadsheet, Receipt, Scale, TrendingUp } from "lucide-react";

import { CompanyPermissionGate } from "@/components/shared/permission-gate";
import { Button } from "@/components/ui/button";
import { COMPANY_PERMISSIONS } from "@/constants/permissions";

const REPORTS = {
  saleRegister: {
    href: "/company/reports/sale-register",
    permission: COMPANY_PERMISSIONS.REPORT_READ,
    icon: Receipt,
    className: "border-transparent bg-blue-600 text-white hover:bg-blue-700 hover:text-white dark:border-transparent dark:bg-blue-600 dark:hover:bg-blue-700",
  },
  purchaseRegister: {
    href: "/company/reports/purchase-register",
    permission: COMPANY_PERMISSIONS.REPORT_READ,
    icon: FileSpreadsheet,
    className: "border-transparent bg-violet-600 text-white hover:bg-violet-700 hover:text-white dark:border-transparent dark:bg-violet-600 dark:hover:bg-violet-700",
  },
  profitReport: {
    href: "/company/reports/profit",
    permission: COMPANY_PERMISSIONS.PROFIT_REPORT_READ,
    icon: TrendingUp,
    className: "border-transparent bg-emerald-700 text-white hover:bg-emerald-800 hover:text-white dark:border-transparent dark:bg-emerald-700 dark:hover:bg-emerald-800",
  },
  stockReport: {
    href: "/company/reports/stock",
    permission: COMPANY_PERMISSIONS.REPORT_READ,
    icon: Boxes,
    className: "border-transparent bg-amber-700 text-white hover:bg-amber-800 hover:text-white dark:border-transparent dark:bg-amber-700 dark:hover:bg-amber-800",
  },
  duePayableLedger: {
    href: "/company/reports/due-payable",
    permission: COMPANY_PERMISSIONS.REPORT_READ,
    icon: Scale,
    className: "border-transparent bg-rose-600 text-white hover:bg-rose-700 hover:text-white dark:border-transparent dark:bg-rose-600 dark:hover:bg-rose-700",
  },
} as const;

/** Shortcut from a module page to its related report; hidden without the report's own permission. */
export function ReportLinkButton({
  report,
  tab,
  newTab,
}: {
  report: keyof typeof REPORTS;
  tab?: "supplier";
  /** For screens holding unsaved state (the POS cart) that navigating away would lose. */
  newTab?: boolean;
}) {
  const t = useTranslations("reports");
  const { href, permission, icon: Icon, className } = REPORTS[report];

  return (
    <CompanyPermissionGate permission={permission}>
      <Button variant="outline" size="sm" className={className} asChild>
        <Link href={tab ? `${href}?tab=${tab}` : href} target={newTab ? "_blank" : undefined}>
          <Icon aria-hidden="true" />
          {t(`${report}.title`)}
        </Link>
      </Button>
    </CompanyPermissionGate>
  );
}
