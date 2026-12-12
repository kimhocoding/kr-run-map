/**
 * Client-side Canvas image compressor for $0/month Supabase Free Storage efficiency.
 * Resizes images to fit maxDim (default 1280px) and encodes as WebP (~120-180KB/photo).
 */

export interface CompressedImageResult {
  blob: Blob;
  contentType: string;
  ext: string;
  previewUrl: string;
  width: number;
  height: number;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("이미지를 불러올 수 없습니다."));
    };
    img.src = url;
  });
}

export async function compressImageFile(
  file: File,
  options: { maxDim?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const maxDim = options.maxDim ?? 1280;
  const quality = options.quality ?? 0.82;

  const img = await loadImageFromFile(file);
  const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * ratio));
  const height = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("브라우저 Canvas를 초기화할 수 없습니다.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  const tryEncode = (mime: string): Promise<Blob | null> =>
    new Promise((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));

  let blob = await tryEncode("image/webp");
  let contentType = "image/webp";
  let ext = "webp";

  if (!blob || blob.type !== "image/webp") {
    blob = await tryEncode("image/jpeg");
    contentType = "image/jpeg";
    ext = "jpg";
  }

  if (!blob) {
    throw new Error("이미지 압축에 실패했습니다.");
  }

  const previewUrl = URL.createObjectURL(blob);
  return { blob, contentType, ext, previewUrl, width, height };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("DataURL 변환 실패"));
    reader.readAsDataURL(blob);
  });
}
