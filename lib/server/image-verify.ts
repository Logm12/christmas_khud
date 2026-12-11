import "server-only";
import crypto from "node:crypto";
import { CHALLENGE_LIMITS, type EvidenceMimeType } from "@/shared/contracts";

export interface VerifiedImageResult {
  mimeType: EvidenceMimeType;
  extension: "jpg" | "png" | "webp";
  width: number;
  height: number;
  byteSize: number;
  sha256: string;
}

export class ImageVerificationError extends Error {
  readonly code: "UNSUPPORTED_TYPE" | "FILE_TOO_LARGE" | "CORRUPT_IMAGE" | "DIMENSIONS_EXCEEDED";

  constructor(
    code: "UNSUPPORTED_TYPE" | "FILE_TOO_LARGE" | "CORRUPT_IMAGE" | "DIMENSIONS_EXCEEDED",
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

function isTextMarkupOrScript(buf: Buffer): boolean {
  const head = buf.subarray(0, 256).toString("utf8").trimStart().toLowerCase();
  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<!doctype") ||
    head.startsWith("<html") ||
    head.startsWith("<script")
  );
}

function isHeicContainer(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  const ftyp = buf.subarray(4, 8).toString("ascii");
  if (ftyp !== "ftyp") return false;
  const brand = buf.subarray(8, 12).toString("ascii").toLowerCase();
  return ["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand);
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A, IHDR chunk at offset 12
  if (
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47 ||
    buf[4] !== 0x0d ||
    buf[5] !== 0x0a ||
    buf[6] !== 0x1a ||
    buf[7] !== 0x0a
  ) {
    return null;
  }
  const chunkType = buf.subarray(12, 16).toString("ascii");
  if (chunkType !== "IHDR") return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 3 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1]!;
    // Skip padding 0xFF bytes or standalone markers (RST, SOI, EOI, TEM)
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      offset += 2;
      continue;
    }
    if (offset + 4 >= buf.length) break;
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) return null;

    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSof) {
      if (offset + 9 >= buf.length) return null;
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  if (buf.subarray(0, 4).toString("ascii") !== "RIFF") return null;
  if (buf.subarray(8, 12).toString("ascii") !== "WEBP") return null;
  const chunk = buf.subarray(12, 16).toString("ascii");

  if (chunk === "VP8 " && buf.length >= 30) {
    // Keyframe start code 9D 01 2A at offset 23..25
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  if (chunk === "VP8X" && buf.length >= 30) {
    const width = 1 + (buf[24]! | (buf[25]! << 8) | (buf[26]! << 16));
    const height = 1 + (buf[27]! | (buf[28]! << 8) | (buf[29]! << 16));
    return { width, height };
  }
  return null;
}

export function verifyEvidenceImageBuffer(buf: Buffer): VerifiedImageResult {
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    throw new ImageVerificationError("CORRUPT_IMAGE", "Tệp ảnh trống hoặc không đọc được.");
  }

  if (buf.length > CHALLENGE_LIMITS.maxStoredFileBytes) {
    throw new ImageVerificationError(
      "FILE_TOO_LARGE",
      "Ảnh sau xử lý vượt quá giới hạn 2 MiB.",
    );
  }

  if (isTextMarkupOrScript(buf)) {
    throw new ImageVerificationError(
      "UNSUPPORTED_TYPE",
      "Không chấp nhận tệp SVG, HTML hoặc mã kịch bản.",
    );
  }

  if (isHeicContainer(buf)) {
    throw new ImageVerificationError(
      "UNSUPPORTED_TYPE",
      "Định dạng HEIC/HEIF chưa được hỗ trợ trực tiếp. Vui lòng chuyển sang JPG hoặc PNG rồi tải lại.",
    );
  }

  let mimeType: EvidenceMimeType | null = null;
  let extension: "jpg" | "png" | "webp" | null = null;
  let dims: { width: number; height: number } | null = null;

  const pngDims = parsePngDimensions(buf);
  if (pngDims) {
    mimeType = "image/png";
    extension = "png";
    dims = pngDims;
  } else {
    const jpegDims = parseJpegDimensions(buf);
    if (jpegDims) {
      mimeType = "image/jpeg";
      extension = "jpg";
      dims = jpegDims;
    } else {
      const webpDims = parseWebpDimensions(buf);
      if (webpDims) {
        mimeType = "image/webp";
        extension = "webp";
        dims = webpDims;
      }
    }
  }

  if (!mimeType || !extension || !dims) {
    throw new ImageVerificationError(
      "CORRUPT_IMAGE",
      "Tệp không phải ảnh JPG, PNG hoặc WebP hợp lệ.",
    );
  }

  if (
    dims.width < CHALLENGE_LIMITS.minDimensionPx ||
    dims.height < CHALLENGE_LIMITS.minDimensionPx ||
    dims.width > CHALLENGE_LIMITS.maxDimensionPx ||
    dims.height > CHALLENGE_LIMITS.maxDimensionPx ||
    dims.width * dims.height > CHALLENGE_LIMITS.maxImagePixels
  ) {
    throw new ImageVerificationError(
      "DIMENSIONS_EXCEEDED",
      "Kích thước ảnh không hợp lệ (yêu cầu từ 64px đến 8192px và tối đa 16 MP).",
    );
  }

  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");

  return {
    mimeType,
    extension,
    width: dims.width,
    height: dims.height,
    byteSize: buf.length,
    sha256,
  };
}
