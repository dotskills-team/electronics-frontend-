import { baseApi } from "@/store/api/base-api";
import { normalizeItemsEnvelope, type ListResult } from "@/types/list-result";
import type { SupplierPayableLedgerEntry } from "@/types/supplier-payable-ledger";
import type { SupplierPaymentMutationPayload } from "@/features/supplier-payment/lib/supplier-payment-form-mapper";

/** `companies/:companyId/supplier-payments` — paged on the server, newest first (the ledger grows with every due sale/purchase). */
export const supplierPaymentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listSupplierPayments: builder.query<ListResult<SupplierPayableLedgerEntry>, { companyId: string; supplierId?: string; page?: number }>({
      query: ({ companyId, supplierId, page }) => ({
        url: `/companies/${companyId}/supplier-payments`,
        params: { supplierId: supplierId || undefined, page, limit: 50 },
      }),
      transformResponse: (response: {
        data: SupplierPayableLedgerEntry[];
        pagination: NonNullable<ListResult<SupplierPayableLedgerEntry>["meta"]>;
      }) => normalizeItemsEnvelope({ items: response.data, meta: response.pagination }),
      providesTags: ["SupplierPayment"],
    }),

    recordSupplierPayment: builder.mutation<
      SupplierPayableLedgerEntry,
      { companyId: string; body: SupplierPaymentMutationPayload }
    >({
      query: ({ companyId, body }) => ({
        url: `/companies/${companyId}/supplier-payments`,
        method: "POST",
        body,
      }),
      transformResponse: (response: { data: SupplierPayableLedgerEntry }) => response.data,
      invalidatesTags: ["SupplierPayment", "Supplier", "Dashboard"],
    }),
  }),
});

export const { useListSupplierPaymentsQuery, useRecordSupplierPaymentMutation } = supplierPaymentApi;
