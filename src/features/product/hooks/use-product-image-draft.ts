import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useRemoveProductImageMutation, useUploadProductImageMutation } from "@/features/product/api/product.api";
import { normalizeApiError } from "@/lib/api-error";

/**
 * The image change waiting to be saved with the product form. Nothing is sent
 * until the product itself is saved (a new product has no id before that), so
 * Cancel really cancels.
 */
export function useProductImageDraft() {
  const t = useTranslations("products.image");
  const [file, setFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadImage, { isLoading: isUploading }] = useUploadProductImageMutation();
  const [removeImage, { isLoading: isRemoving }] = useRemoveProductImageMutation();

  // Frees the preview's memory when it is replaced or the dialog goes away.
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function select(next: File) {
    setFile(next);
    setRemoved(false);
    setPreviewUrl(URL.createObjectURL(next));
  }

  function remove() {
    setFile(null);
    setRemoved(true);
    setPreviewUrl(null);
  }

  function reset() {
    setFile(null);
    setRemoved(false);
    setPreviewUrl(null);
  }

  /**
   * Sends the pending change for an already saved product. A failure is
   * reported but not thrown: the product's other details are saved by now.
   */
  async function save(companyId: string, id: string, hasImage: boolean) {
    const result = file
      ? await uploadImage({ companyId, id, file })
      : removed && hasImage
        ? await removeImage({ companyId, id })
        : null;
    if (result && "error" in result) {
      toast.error(t("saveFailed", { reason: normalizeApiError(result.error).message }));
    }
  }

  return { previewUrl, removed, select, remove, reset, save, isSaving: isUploading || isRemoving };
}

export type ProductImageDraft = ReturnType<typeof useProductImageDraft>;
