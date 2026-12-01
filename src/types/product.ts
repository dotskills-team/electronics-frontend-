export type ProductStatus = "ACTIVE" | "INACTIVE";

/** Label printed on the receipt — behaviorally identical, only the wording differs. */
export type WarrantyType = "WARRANTY" | "GUARANTEE";

/** `GET /companies/:companyId/products` item (verified `PRODUCT_SELECT` in product.service.ts). */
export interface Product {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  /** Main product image (Cloudinary URL); null = none. */
  imageUrl: string | null;
  categoryId: string | null;
  baseUnitId: string;
  costPrice: string;
  salePrice: string;
  reorderLevel: string;
  sellByWeight: boolean;
  hasVariants: boolean;
  /** Default warranty/guarantee length in months, copied onto each sale line. Both null = no warranty. */
  warrantyMonths: number | null;
  warrantyType: WarrantyType | null;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  /** Shelf code (RACK-SHELF-BIN) at the branch asked for with `binLocationId` (POS search); absent otherwise. */
  binCode?: string | null;
  /** Base-unit price for WHOLESALE customers; null = they pay salePrice. */
  wholesalePrice: string | null;
  /** Units this product is also bought/sold in, with its own rate and prices. */
  productUnits: ProductUnit[];
}

/** e.g. screws: Packet = 100 Piece, ৳170 retail / ৳150 wholesale (null = base price x factor). */
export interface ProductUnit {
  unitId: string;
  conversionFactor: string;
  salePrice: string | null;
  wholesalePrice: string | null;
  unit: { name: string; code: string };
}

/** A product's shelf code in one branch, e.g. "A-2-3". */
export interface ProductBinLocation {
  locationId: string;
  binCode: string;
}

/** `GET /products/:id` and the create/update responses. */
export interface ProductDetail extends Product {
  binLocations: ProductBinLocation[];
  /** Create/update only: other products already in a bin that was just set. */
  binWarnings?: { locationId: string; binCode: string; sharedWith: { id: string; name: string; sku: string }[] }[];
}

/** `GET /products/bin-check`. */
export type BinCheckResult =
  | { valid: false; message: string }
  | {
      valid: true;
      code: string;
      rack: string;
      shelf: number;
      bin: number;
      occupiedBy: { id: string; name: string; sku: string }[];
      occupiedCount: number;
    };
