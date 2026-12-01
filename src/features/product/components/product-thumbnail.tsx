"use client";

import { useState } from "react";
import { Package } from "lucide-react";

import { productThumbnailUrl } from "@/features/product/lib/product-image";
import { cn } from "@/lib/utils";

/** A product's picture in a square box; an icon when it has none or the file can't load. */
export function ProductThumbnail({
  imageUrl,
  size = 40,
  className,
  fallbackClassName = "bg-muted text-muted-foreground",
}: {
  imageUrl: string | null | undefined;
  /** Rendered width and height in px. */
  size?: number;
  className?: string;
  /** Colors of the placeholder box. */
  fallbackClassName?: string;
}) {
  // Remembers which URL failed, so a replaced image gets its own chance to load.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(imageUrl) && imageUrl !== failedUrl;

  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-lg",
        showImage ? "border border-border bg-white" : fallbackClassName,
        className,
      )}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary already resizes and compresses it
        <img
          src={productThumbnailUrl(imageUrl!, size)}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(imageUrl!)}
          className="size-full object-contain"
        />
      ) : (
        <Package style={{ width: size / 2, height: size / 2 }} aria-hidden="true" />
      )}
    </span>
  );
}
