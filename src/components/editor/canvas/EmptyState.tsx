import { useRef } from "react";
import { ImageSquareIcon, PlayIcon } from "@phosphor-icons/react";
import { loadExample } from "@/lib/load-example";
import { openImageFile } from "@/lib/open-image";

/** What the canvas shows before there is an image. */
export function EmptyState() {
  const fileRef = useRef<HTMLInputElement>(null);
  const pick = () => fileRef.current?.click();

  return (
    <div className="upload-overlay" onClick={pick}>
      <ImageSquareIcon size={48} weight="thin" className="upload-overlay-icon" aria-hidden="true" />
      <button type="button" className="upload-overlay-text">
        <span className="hover-only">Click or drag an image to get started</span>
        <span className="touch-only">Tap to choose an image</span>
      </button>
      <button
        type="button"
        className="toolbar-share"
        onClick={(e) => { e.stopPropagation(); void loadExample(); }}
      >
        <PlayIcon size={14} style={{ marginRight: 6 }} />
        Try with example
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        aria-label="Upload image"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          void openImageFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
