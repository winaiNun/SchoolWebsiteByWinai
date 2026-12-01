import type { CropFractions, ImagePreset } from "@/core/media/presets";

export type UploadedImage = {
  url: string;
  key: string;
  width: number;
  height: number;
  bytes: number;
  animated: boolean;
  originalBytes: number;
  sourceFormat: string;
};

/** Upload one image through the shared pipeline (`/{code}/manage/upload`). */
export async function uploadImage(uploadUrl: string, file: File, preset: ImagePreset, crop: CropFractions | null): Promise<UploadedImage> {
  const body = new FormData();
  body.append("file", file);
  body.append("preset", preset);
  if (crop) body.append("crop", JSON.stringify(crop));
  const res = await fetch(uploadUrl, { method: "POST", body }).catch(() => null);
  const data = res ? await res.json().catch(() => ({})) : {};
  if (!res?.ok || !data.url) throw new Error(data.error ?? "อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
  return data as UploadedImage;
}

/** GIFs may be animated: cropping would drop the animation, so they skip the cropper. */
export function shouldSkipCrop(file: File) {
  return file.type === "image/gif" || /\.gif$/i.test(file.name);
}

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
