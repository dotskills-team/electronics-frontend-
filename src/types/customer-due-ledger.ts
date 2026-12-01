export type CustomerLedgerEntryType = "DUE" | "PAYMENT";

/** `GET /companies/:companyId/customer-payments` item (verified customer-payment.service.ts — full row, no select, mirrors SupplierPayableLedgerEntry exactly). */
export interface CustomerDueLedgerEntry {
  id: string;
  tenantId: string;
  companyId: string;
  customerId: string;
  /** Sent with each entry so the page doesn't load the whole customer list for names. */
  customer: { id: string; name: string } | null;
  entryType: CustomerLedgerEntryType;
  amount: string;
  referenceId: string | null;
  note: string | null;
  actorUserId: string | null;
  createdAt: string;
}
