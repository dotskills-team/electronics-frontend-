"use client";

import { useRef, useState, type DragEvent } from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { prepareProductImage, validateProductImage } from "@/features/product/lib/product-image";
import type { ProductImageDraft } from "@/features/product/hooks/use-product-image-draft";
import { cn } from "@/lib/utils";

/** Pick or drag in a picture, see it, replace it or remove it. Applied when the form is saved. */
export function ProductImageField({
  draft,
  currentUrl,
  disabled,
}: {
  draft: ProductImageDraft;
  /** The saved product's image (edit form only). */
  currentUrl?: string | null;
  disabled?: boolean;
}) {
  const t = useTranslations("products.image");
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const shownUrl = draft.previewUrl ?? (draft.removed ? null : (currentUrl ?? null));
  const busy = disabled || isPreparing;

  async function handleFile(file: File | undefined) {
    if (!file || busy) return;
    const invalid = validateProductImage(file);
    if (invalid) {
      toast.error(t(invalid));
      return;
    }
    setIsPreparing(true);
    const prepared = await prepareProductImage(file);
    setIsPreparing(false);
    if (!prepared) {
      toast.error(t("unreadable"));
      return;
    }
    draft.select(prepared);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  }

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{t("label")}</p>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex items-center gap-3 rounded-xl border-2 border-dashed p-3 transition-colors",
          isDragging ? "border-primary bg-primary/5" : "border-border",
        )}
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-label={shownUrl ? t("change") : t("choose")}
          className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted/50 text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {isPreparing ? (
            <Loader2 className="size-6 animate-spin" aria-hidden="true" />
          ) : shownUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or the stored picture
            <img src={shownUrl} alt={t("previewAlt")} className="size-full bg-white object-contain" />
          ) : (
            <ImagePlus className="size-7" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 space-y-2">
          <p className="text-xs text-muted-foreground">{t("help")}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
              {shownUrl ? <RefreshCw aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
              {shownUrl ? t("change") : t("choose")}
            </Button>
            {shownUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={draft.remove}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 aria-hidden="true" />
                {t("remove")}
              </Button>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            // Lets the same file be picked again after removing it.
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
