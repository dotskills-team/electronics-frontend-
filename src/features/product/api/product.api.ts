import { baseApi } from "@/store/api/base-api";
import { normalizeItemsEnvelope, type ListResult } from "@/types/list-result";
import type { BinCheckResult, Product, ProductDetail, ProductStatus } from "@/types/product";
import type { ProductVariant } from "@/types/product-variant";
import type { ProductMutationPayload } from "@/features/product/lib/product-form-mapper";

export interface BarcodeLookupResult {
  product: Product;
  /** Set when the scanned code matched a ProductVariant's own barcode (e.g. one per T-Shirt size/color) rather than the parent Product's. */
  variant: ProductVariant | null;
}

export interface ListProductsParams {
  companyId: string;
  page?: number;
  limit?: number;
  /** POS product search (Frontend Phase 3, backend Gap 2) — matched against name/sku/barcode, case-insensitive. */
  search?: string;
  /** Adds each product's shelf code at this branch (`binCode`). */
  binLocationId?: string;
}

/** `companies/:companyId/products` — the one Master Data list that's paginated (backend Phase 6-shaped `{success, data, pagination}`, mirrored here to `{items, meta}` via `normalizeItemsEnvelope`). */
export const productApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listProducts: builder.query<ListResult<Product>, ListProductsParams>({
      query: ({ companyId, page, limit, search, binLocationId }) => ({
        url: `/companies/${companyId}/products`,
        params: { page, limit, search, binLocationId },
      }),
      transformResponse: (response: { data: Product[]; pagination: ListResult<Product>["meta"] }) =>
        normalizeItemsEnvelope({ items: response.data, meta: response.pagination! }),
      providesTags: ["Product", "CompanyScoped"],
    }),

    /**
     * POS barcode-scan lookup — an exact-match query hit directly on Enter
     * (never the debounced `listProducts.search` above, which manual
     * typing uses). Consumed via the lazy-query trigger so a scan fires
     * this on demand instead of on every keystroke.
     */
    lookupProductByBarcode: builder.query<BarcodeLookupResult | null, { companyId: string; code: string }>({
      query: ({ companyId, code }) => ({
        url: `/companies/${companyId}/products/barcode-lookup`,
        params: { code },
      }),
      transformResponse: (response: { data: BarcodeLookupResult | null }) => response.data,
    }),

    /** One product with its shelf codes per branch (the edit form needs them). */
    getProduct: builder.query<ProductDetail, { companyId: string; id: string }>({
      query: ({ companyId, id }) => `/companies/${companyId}/products/${id}`,
      transformResponse: (response: { data: ProductDetail }) => response.data,
      providesTags: ["Product", "CompanyScoped"],
    }),

    /** Live shelf-code check while typing: valid? canonical form? who else is in that bin? */
    checkBinCode: builder.query<
      BinCheckResult,
      { companyId: string; locationId: string; code: string; excludeProductId?: string }
    >({
      query: ({ companyId, locationId, code, excludeProductId }) => ({
        url: `/companies/${companyId}/products/bin-check`,
        params: { locationId, code, excludeProductId },
      }),
      transformResponse: (response: { data: BinCheckResult }) => response.data,
      keepUnusedDataFor: 10,
    }),

    createProduct: builder.mutation<ProductDetail, { companyId: string; body: ProductMutationPayload }>({
      query: ({ companyId, body }) => ({
        url: `/companies/${companyId}/products`,
        method: "POST",
        body,
      }),
      transformResponse: (response: { data: ProductDetail }) => response.data,
      invalidatesTags: ["Product", "SetupStatus"],
    }),

    updateProduct: builder.mutation<
      ProductDetail,
      { companyId: string; id: string; body: Partial<Omit<ProductMutationPayload, "sku">> & { status?: ProductStatus } }
    >({
      query: ({ companyId, id, body }) => ({
        url: `/companies/${companyId}/products/${id}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (response: { data: ProductDetail }) => response.data,
      invalidatesTags: ["Product"],
    }),

    uploadProductImage: builder.mutation<Product, { companyId: string; id: string; file: File }>({
      query: ({ companyId, id, file }) => {
        const body = new FormData();
        body.append("file", file);
        return { url: `/companies/${companyId}/products/${id}/image`, method: "POST", body };
      },
      transformResponse: (response: { data: Product }) => response.data,
      invalidatesTags: ["Product"],
    }),

    removeProductImage: builder.mutation<Product, { companyId: string; id: string }>({
      query: ({ companyId, id }) => ({ url: `/companies/${companyId}/products/${id}/image`, method: "DELETE" }),
      transformResponse: (response: { data: Product }) => response.data,
      invalidatesTags: ["Product"],
    }),
  }),
});

export const {
  useListProductsQuery,
  useLazyLookupProductByBarcodeQuery,
  useGetProductQuery,
  useCheckBinCodeQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useUploadProductImageMutation,
  useRemoveProductImageMutation,
} = productApi;
