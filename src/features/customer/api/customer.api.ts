// import { baseApi } from "@/store/api/base-api";
// import type { Customer, CustomerStatus } from "@/types/customer";
// import type { CustomerMutationPayload } from "@/features/customer/lib/customer-form-mapper";

// /** `companies/:companyId/customers` — unpaginated (verified customer.service.ts `list()`). */
// export const customerApi = baseApi.injectEndpoints({
//   endpoints: (builder) => ({
//     listCustomers: builder.query<Customer[], string>({
//       query: (companyId) => `/companies/${companyId}/customers`,
//       transformResponse: (response: { data: Customer[] }) => response.data,
//       providesTags: ["Customer", "CompanyScoped"],
//     }),

//     createCustomer: builder.mutation<unknown, { companyId: string; body: CustomerMutationPayload }>({
//       query: ({ companyId, body }) => ({
//         url: `/companies/${companyId}/customers`,
//         method: "POST",
//         body,
//       }),
//       invalidatesTags: ["Customer"],
//     }),

//     updateCustomer: builder.mutation<
//       unknown,
//       { companyId: string; id: string; body: Partial<CustomerMutationPayload> & { status?: CustomerStatus } }
//     >({
//       query: ({ companyId, id, body }) => ({
//         url: `/companies/${companyId}/customers/${id}`,
//         method: "PATCH",
//         body,
//       }),
//       invalidatesTags: ["Customer"],
//     }),
//   }),
// });

// export const { useListCustomersQuery, useCreateCustomerMutation, useUpdateCustomerMutation } = customerApi;
import { baseApi } from "@/store/api/base-api";
import type { Customer, CustomerStatus } from "@/types/customer";
import type { CustomerMutationPayload } from "@/features/customer/lib/customer-form-mapper";
import { normalizeItemsEnvelope, type ListResult } from "@/types/list-result";

export interface ListCustomersArgs {
  companyId: string;
  /** Name, phone or email (matched on the server, anywhere in the text). */
  search?: string;
  page?: number;
  limit?: number;
}

type ListMeta = NonNullable<ListResult<Customer>["meta"]>;

/**
 * `companies/:companyId/customers` is paginated + searchable on the server: a shop
 * can have tens of thousands of customers, so no screen downloads the whole list.
 */
export const customerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listCustomers: builder.query<ListResult<Customer>, ListCustomersArgs>({
      query: ({ companyId, search, page, limit }) => ({
        url: `/companies/${companyId}/customers`,
        params: { search: search || undefined, page, limit },
      }),
      transformResponse: (response: { data: Customer[]; pagination: ListMeta }) =>
        normalizeItemsEnvelope({ items: response.data, meta: response.pagination }),
      providesTags: ["Customer", "CompanyScoped"],
    }),

    /** One customer, always fresh (the POS shows the selected customer's current due). */
    getCustomer: builder.query<Customer, { companyId: string; id: string }>({
      query: ({ companyId, id }) => `/companies/${companyId}/customers/${id}`,
      transformResponse: (response: { data: Customer }) => response.data,
      providesTags: ["Customer", "CompanyScoped"],
    }),

    createCustomer: builder.mutation<Customer, { companyId: string; body: CustomerMutationPayload }>({
      query: ({ companyId, body }) => ({
        url: `/companies/${companyId}/customers`,
        method: "POST",
        body,
      }),
      transformResponse: (response: { data: Customer }) => response.data,
      invalidatesTags: ["Customer"],
    }),

    updateCustomer: builder.mutation<
      unknown,
      { companyId: string; id: string; body: Partial<CustomerMutationPayload> & { status?: CustomerStatus } }
    >({
      query: ({ companyId, id, body }) => ({
        url: `/companies/${companyId}/customers/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Customer"],
    }),
  }),
});

export const {
  useListCustomersQuery,
  useGetCustomerQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
} = customerApi;