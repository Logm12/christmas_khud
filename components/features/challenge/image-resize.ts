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
  const attempts = [
    { maxEdge: 1600, quality: 0.86 },
    { maxEdge: 1200, quality: 0.74 },
    { maxEdge: 960, quality: 0.65 },
  ];

  let chosenBlob: Blob | null = null;
  for (const attempt of attempts) {
    const scale = Math.min(1, attempt.maxEdge / Math.max(img.width, img.height));
    const targetW = Math.max(64, Math.round(img.width * scale));
    const targetH = Math.max(64, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý ảnh. Vui lòng chọn ảnh nhẹ hơn 2 MiB.");
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", attempt.quality),
    );
    if (!blob) continue;
    chosenBlob = blob;
    if (blob.size <= CHALLENGE_LIMITS.maxStoredFileBytes) {
      break;
    }
  }

  if (!chosenBlob || chosenBlob.size > CHALLENGE_LIMITS.maxStoredFileBytes) {
    throw new Error(
      "Ảnh sau khi nén vẫn vượt quá giới hạn 2 MiB. Vui lòng chụp lại hoặc chọn ảnh nhẹ hơn.",
    );
  }

  const resizedFile = new File([chosenBlob], "evidence.jpg", {
    type: "image/jpeg",
  });
  const previewDataUrl = await readAsDataUrl(resizedFile);
  return { file: resizedFile, previewDataUrl };
}
