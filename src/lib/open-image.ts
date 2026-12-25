import { toast } from "@/components/editor/Toast";
import { useEditorStore } from "./store";

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Opens an image picked, dropped, or chosen from the toolbar. It is decoded
 * before it replaces the current one, so an unsupported file (HEIC in most
 * browsers, a renamed PDF, ...) never costs the user their canvas.
 */
export async function openImageFile(file: File | undefined): Promise<void> {
  if (!file) return;
  if (file.type && !file.type.startsWith("image/")) {
    toast("That file isn't an image", "warning");
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    toast("Image too large (max 20MB)", "warning");
    return;
  }
  try {
    const url = await readAsDataUrl(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("image has no intrinsic size");
    useEditorStore.getState().setImageUrl(url);
  } catch (err) {
    console.warn("[txtfx] could not open image:", err);
    toast("This browser can't open that image. Try a PNG, JPEG, or WebP.", "warning");
  }
}
