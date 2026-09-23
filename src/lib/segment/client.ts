/**
 * Main-thread client for the segmentation worker (see segment.worker.ts).
 * One lazily-created worker; models download on first use and are then
 * served from the browser's Cache Storage by transformers.js.
 */
import type { FromSegmentWorker, SegmentModel, SegmentPoint, ToSegmentWorker } from "./protocol";

export type { SegmentModel, SegmentPoint } from "./protocol";

export interface SegmentResult {
  /** 255 = subject, 0 = background, at image resolution. */
  mask: Uint8Array;
  width: number;
  height: number;
}

type ProgressFn = (model: SegmentModel, loaded: number, total: number) => void;

interface Pending {
  resolve: (msg: Extract<FromSegmentWorker, { type: "done" }>) => void;
  reject: (err: Error) => void;
  onProgress?: ProgressFn;
}

/** Approximate one-time download per backend (bench/RESULTS.md). */
export const MODEL_DOWNLOAD_MB = {
  subject: { webgpu: 88, wasm: 44 },
  object: { webgpu: 21, wasm: 21 },
} as const;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./segment.worker.ts", import.meta.url), { type: "module" });
  w.addEventListener("message", (e: MessageEvent<FromSegmentWorker>) => {
    const msg = e.data;
    const job = pending.get(msg.id);
    if (!job) return;
    if (msg.type === "progress") {
      job.onProgress?.(msg.model, msg.loaded, msg.total);
      return;
    }
    pending.delete(msg.id);
    if (msg.type === "done") job.resolve(msg);
    else job.reject(new Error(msg.message));
  });
  w.addEventListener("error", (e) => {
    const err = new Error(`segmentation worker error: ${e.message || "unknown"}`);
    for (const job of pending.values()) job.reject(err);
    pending.clear();
    w.terminate();
    worker = null;
    embeddedKey = null;
  });
  worker = w;
  return w;
}

function send(
  msg: ToSegmentWorker,
  transfer: Transferable[],
  onProgress?: ProgressFn,
): Promise<Extract<FromSegmentWorker, { type: "done" }>> {
  const w = getWorker();
  return new Promise((resolve, reject) => {
    pending.set(msg.id, { resolve, reject, onProgress });
    w.postMessage(msg, transfer);
  });
}

function toResult(msg: Extract<FromSegmentWorker, { type: "done" }>): SegmentResult {
  if (!msg.mask || !msg.width || !msg.height) throw new Error("segmentation returned no mask");
  return { mask: msg.mask, width: msg.width, height: msg.height };
}

/** Whole-image salient subject (ORMBG), soft alpha. */
export async function detectSubject(image: HTMLImageElement, onProgress?: ProgressFn): Promise<SegmentResult> {
  const bitmap = await createImageBitmap(image);
  const id = nextId++;
  return toResult(await send({ type: "subject", id, image: bitmap }, [bitmap], onProgress));
}

// Object selection keys the embedding by image identity so a new image
// (or a reload of the same one) re-encodes exactly once.
const imageKeys = new WeakMap<HTMLImageElement, number>();
let nextImageKey = 1;
let embeddedKey: number | null = null;
let embedPromise: Promise<unknown> | null = null;

function keyFor(image: HTMLImageElement): number {
  let key = imageKeys.get(image);
  if (key === undefined) {
    key = nextImageKey++;
    imageKeys.set(image, key);
  }
  return key;
}

/**
 * Loads EdgeTAM and encodes the image (the slow part: model download plus
 * ~0.1–0.4 s encode). Safe to call repeatedly; later calls for the same image
 * reuse the in-flight or finished work.
 */
export function prepareObjectSelect(image: HTMLImageElement, onProgress?: ProgressFn): Promise<unknown> {
  const key = keyFor(image);
  if (embeddedKey === key && embedPromise) return embedPromise;
  embeddedKey = key;
  const p = createImageBitmap(image).then((bitmap) =>
    send({ type: "embed", id: nextId++, imageKey: key, image: bitmap }, [bitmap], onProgress),
  );
  embedPromise = p;
  p.catch(() => {
    if (embedPromise === p) { embedPromise = null; embeddedKey = null; }
  });
  return p;
}

/** Segments the object indicated by the points (image pixel coordinates). */
export async function selectObject(
  image: HTMLImageElement,
  points: SegmentPoint[],
  onProgress?: ProgressFn,
): Promise<SegmentResult> {
  await prepareObjectSelect(image, onProgress);
  const id = nextId++;
  return toResult(await send({ type: "object", id, imageKey: keyFor(image), points }, [], onProgress));
}

export async function preferredDevice(): Promise<"webgpu" | "wasm"> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return gpu && (await gpu.requestAdapter()) ? "webgpu" : "wasm";
  } catch {
    return "wasm";
  }
}
