/**
 * Messages between the editor and the segmentation worker.
 *
 * Masks cross the boundary as Uint8Array at image resolution where
 * 255 = subject and 0 = background (model convention). The client converts
 * to txtfx's Mask convention (0 = foreground) when applying.
 */

export type SegmentModel = "subject" | "object";

export interface SegmentPoint {
  x: number; // image pixels
  y: number;
  positive: boolean;
}

export type ToSegmentWorker =
  | { type: "subject"; id: number; image: ImageBitmap }
  | { type: "embed"; id: number; imageKey: number; image: ImageBitmap }
  | { type: "object"; id: number; imageKey: number; points: SegmentPoint[] };

export type FromSegmentWorker =
  | { type: "progress"; id: number; model: SegmentModel; loaded: number; total: number }
  | { type: "done"; id: number; mask?: Uint8Array; width?: number; height?: number; device: "webgpu" | "wasm" }
  | { type: "error"; id: number; message: string };
