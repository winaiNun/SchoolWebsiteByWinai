"use client";

import { useCallback, useRef, useState } from "react";
import { ACCEPT_IMAGES, IMAGE_PRESETS, MAX_IMAGE_BYTES, type CropFractions, type ImagePreset } from "@/core/media/presets";
import { ImageCropDialog } from "./image-crop-dialog";
import { formatBytes, shouldSkipCrop, uploadImage, type UploadedImage } from "./upload-image";

/**
 * pick -> (crop) -> upload, reusable by any module.
 * Returns `pick()` to open the file chooser and `ui` to render (hidden input + crop dialog).
 */
export function useImageUpload({
  uploadUrl,
  preset,
  onUploaded,
  aspects,
}: {
  uploadUrl: string;
  preset: ImagePreset;
  onUploaded: (img: UploadedImage) => void;
  /** restrict the crop shapes (e.g. a slideshow fixes one aspect); defaults to the preset's */
  aspects?: readonly string[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const send = useCallback(
    async (f: File, crop: CropFractions | null) => {
      setFile(null);
      setBusy(true);
      setError(null);
      try {
        const img = await uploadImage(uploadUrl, f, preset, crop);
        setNotice(
          `${img.width}×${img.height} · ${formatBytes(img.bytes)}${img.originalBytes > img.bytes ? ` (จาก ${formatBytes(img.originalBytes)})` : ""}${img.animated ? " · ภาพเคลื่อนไหว" : ""}`,
        );
        onUploaded(img);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [uploadUrl, preset, onUploaded],
  );

  const onPicked = (f: File | undefined) => {
    if (!f) return;
    setNotice(null);
    if (f.size > MAX_IMAGE_BYTES) return setError("ไฟล์ใหญ่เกิน 20 MB");
    if (shouldSkipCrop(f)) return void send(f, null); // keep GIF animation
    setFile(f);
  };

  // HEIC etc. that this browser cannot display: upload as-is, the server converts it
  const onUnsupported = useCallback(() => {
    if (file) void send(file, null);
  }, [file, send]);

  const ui = (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_IMAGES}
        className="hidden"
        onChange={(e) => {
          onPicked(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {file && (
        <ImageCropDialog
          file={file}
          aspects={aspects ?? IMAGE_PRESETS[preset].aspects}
          onCancel={() => setFile(null)}
          onConfirm={(crop) => void send(file, crop)}
          onUnsupported={onUnsupported}
        />
      )}
    </>
  );

  return { pick: () => inputRef.current?.click(), ui, busy, error, notice, setError };
}
