"use client";

import { CHALLENGE_LIMITS } from "@/shared/contracts";

export function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Cannot read image file."));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid image data."));
    img.src = dataUrl;
  });
}

/**
 * Resizes large mobile screenshots to <= 1600px long edge and <= 2 MiB
 * while keeping smaller valid PNG/JPEG/WebP files intact.
 */
export async function prepareEvidenceImage(
  file: File,
  heicErrorMessage: string,
): Promise<{ file: File; previewDataUrl: string }> {
  if (isHeicFile(file)) {
    throw new Error(heicErrorMessage);
  }
  if (file.size > CHALLENGE_LIMITS.maxInputFileBytes) {
    throw new Error("Ảnh vượt quá giới hạn 10 MiB đầu vào.");
  }

  const dataUrl = await readAsDataUrl(file);
  if (file.size <= CHALLENGE_LIMITS.maxStoredFileBytes) {
    return { file, previewDataUrl: dataUrl };
  }

  const img = await loadHtmlImage(dataUrl);
  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
  const targetW = Math.max(64, Math.round(img.width * scale));
  const targetH = Math.max(64, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { file, previewDataUrl: dataUrl };
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.86),
  );
  if (!blob) {
    return { file, previewDataUrl: dataUrl };
  }

  const resizedFile = new File([blob], "evidence.jpg", { type: "image/jpeg" });
  const previewDataUrl = await readAsDataUrl(resizedFile);
  return { file: resizedFile, previewDataUrl };
}
