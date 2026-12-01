import { describe, expect, it } from "vitest";

import { productThumbnailUrl, validateProductImage } from "./product-image";

describe("validateProductImage", () => {
  it("accepts PNG, JPEG and WebP up to 10 MB", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(validateProductImage({ type, size: 10 * 1024 * 1024 })).toBeNull();
    }
  });

  it("rejects other types and bigger files", () => {
    expect(validateProductImage({ type: "image/gif", size: 10 })).toBe("invalidType");
    expect(validateProductImage({ type: "image/png", size: 10 * 1024 * 1024 + 1 })).toBe("tooLarge");
  });
});

describe("productThumbnailUrl", () => {
  it("asks Cloudinary for a 2x square thumbnail", () => {
    expect(productThumbnailUrl("https://res.cloudinary.com/d/image/upload/v1/product-images/c/a.webp", 40)).toBe(
      "https://res.cloudinary.com/d/image/upload/c_pad,b_white,w_80,h_80,q_auto,f_auto/v1/product-images/c/a.webp",
    );
  });

  it("leaves other URLs alone", () => {
    expect(productThumbnailUrl("blob:http://localhost/abc", 40)).toBe("blob:http://localhost/abc");
  });
});
