import { baseApi } from "@/store/api/base-api";
import { normalizeItemsEnvelope, type ListResult } from "@/types/list-result";
import type { CustomerDueLedgerEntry } from "@/types/customer-due-ledger";
import type { CustomerPaymentMutationPayload } from "@/features/customer-payment/lib/customer-payment-form-mapper";

/** `companies/:companyId/customer-payments` — paged on the server, newest first (the ledger grows with every due sale/purchase). */
export const customerPaymentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listCustomerPayments: builder.query<ListResult<CustomerDueLedgerEntry>, { companyId: string; customerId?: string; page?: number }>({
      query: ({ companyId, customerId, page }) => ({
        url: `/companies/${companyId}/customer-payments`,
        params: { customerId: customerId || undefined, page, limit: 50 },
      }),
      transformResponse: (response: {
        data: CustomerDueLedgerEntry[];
        pagination: NonNullable<ListResult<CustomerDueLedgerEntry>["meta"]>;
      }) => normalizeItemsEnvelope({ items: response.data, meta: response.pagination }),
      providesTags: ["CustomerPayment"],
    }),

    recordCustomerPayment: builder.mutation<
      CustomerDueLedgerEntry,
      { companyId: string; body: CustomerPaymentMutationPayload }
    >({
      query: ({ companyId, body }) => ({
        url: `/companies/${companyId}/customer-payments`,
        method: "POST",
        body,
      }),
      transformResponse: (response: { data: CustomerDueLedgerEntry }) => response.data,
      invalidatesTags: ["CustomerPayment", "Customer", "Dashboard"],
    }),
  }),
});

export const { useListCustomerPaymentsQuery, useRecordCustomerPaymentMutation } = customerPaymentApi;
