/**
 * Segmentation worker. Inference runs here because on the main thread it
 * stalls the render loop for 0.25–2 s per call (bench/RESULTS.md); in a
 * worker the editor keeps 60 fps.
 *
 * - "subject": ORMBG salient-object matting (whole image, soft alpha).
 * - "embed" / "object": EdgeTAM click-to-segment. The image embedding is
 *   computed once per image; each click only re-runs the ~20 ms decoder.
 *
 * WebGPU when an adapter exists, otherwise WASM. EdgeTAM uses fp16 on both
 * backends: its q8 export produces garbage masks.
 */
import {
  AutoProcessor,
  EdgeTamModel,
  RawImage,
  Tensor,
  env,
  pipeline,
  type ImageSegmentationPipeline,
} from "@huggingface/transformers";
import type { FromSegmentWorker, SegmentModel, ToSegmentWorker } from "./protocol";

env.allowLocalModels = false;

const SUBJECT_MODEL = "onnx-community/ormbg-ONNX";
const OBJECT_MODEL = "onnx-community/EdgeTAM-ONNX";

type Device = "webgpu" | "wasm";

const scope = self as unknown as {
  postMessage(msg: FromSegmentWorker, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToSegmentWorker>) => void) | null;
};

let devicePromise: Promise<Device> | null = null;
function getDevice(): Promise<Device> {
  devicePromise ??= (async () => {
    try {
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
      return gpu && (await gpu.requestAdapter()) ? "webgpu" : "wasm";
    } catch {
      return "wasm";
    }
  })();
  return devicePromise;
}

/** Sums byte progress across a model's files, throttled to ~10 posts/s. */
function progressRelay(id: number, model: SegmentModel) {
  const files = new Map<string, { loaded: number; total: number }>();
  let lastPost = 0;
  return (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status !== "progress" || !p.file || !p.total) return;
    files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
    const now = Date.now();
    if (now - lastPost < 100) return;
    lastPost = now;
    let loaded = 0, total = 0;
    for (const f of files.values()) { loaded += f.loaded; total += f.total; }
    scope.postMessage({ type: "progress", id, model, loaded, total });
  };
}

function toRawImage(bitmap: ImageBitmap): RawImage {
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return new RawImage(data, canvas.width, canvas.height, 4);
}

// --- Subject (ORMBG) ---------------------------------------------------------

let subjectPipe: { device: Device; pipe: Promise<ImageSegmentationPipeline> } | null = null;

async function loadSubject(id: number, device: Device) {
  if (subjectPipe?.device !== device) {
    const pipe = pipeline("image-segmentation", SUBJECT_MODEL, {
      device,
      dtype: device === "webgpu" ? "fp16" : "q8",
      progress_callback: progressRelay(id, "subject"),
    }) as Promise<ImageSegmentationPipeline>;
    subjectPipe = { device, pipe };
    pipe.catch(() => { if (subjectPipe?.pipe === pipe) subjectPipe = null; });
  }
  return subjectPipe.pipe;
}

async function runSubject(id: number, image: RawImage): Promise<{ mask: Uint8Array; device: Device }> {
  const run = async (device: Device) => {
    const seg = await loadSubject(id, device);
    const out = (await seg(image)) as { mask: RawImage }[];
    const m = out[0].mask;
    const mask = new Uint8Array(m.width * m.height);
    for (let i = 0; i < mask.length; i++) mask[i] = m.data[i * m.channels];
    return { mask, device };
  };
  const device = await getDevice();
  try {
    return await run(device);
  } catch (err) {
    if (device !== "webgpu") throw err;
    console.warn("[segment] WebGPU subject detection failed, retrying on WASM", err);
    devicePromise = Promise.resolve("wasm");
    return run("wasm");
  }
}

// --- Object (EdgeTAM) --------------------------------------------------------

interface ObjectModel {
  device: Device;
  // transformers.js processors/models are loosely typed for SAM-family models
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
}

let objectModel: Promise<ObjectModel> | null = null;

function loadObject(id: number, device: Device): Promise<ObjectModel> {
  if (!objectModel) {
    const progress = progressRelay(id, "object");
    const p = (async () => ({
      device,
      processor: await AutoProcessor.from_pretrained(OBJECT_MODEL, { progress_callback: progress }),
      model: await EdgeTamModel.from_pretrained(OBJECT_MODEL, { device, dtype: "fp16", progress_callback: progress }),
    }))();
    objectModel = p;
    p.catch(() => { if (objectModel === p) objectModel = null; });
  }
  return objectModel;
}

interface Embedding {
  imageKey: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputs: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  embeddings: any;
  width: number;
  height: number;
}

let embedding: Promise<Embedding> | null = null;

async function embed(id: number, imageKey: number, image: RawImage): Promise<Embedding> {
  const compute = async (device: Device) => {
    const { processor, model } = await loadObject(id, device);
    const inputs = await processor(image);
    const embeddings = await model.get_image_embeddings(inputs);
    return { imageKey, inputs, embeddings, width: image.width, height: image.height };
  };
  const device = await getDevice();
  try {
    return await compute(device);
  } catch (err) {
    if (device !== "webgpu") throw err;
    console.warn("[segment] WebGPU embedding failed, retrying on WASM", err);
    devicePromise = Promise.resolve("wasm");
    objectModel = null;
    return compute("wasm");
  }
}

async function segmentObject(msg: Extract<ToSegmentWorker, { type: "object" }>): Promise<Uint8Array> {
  const emb = await embedding;
  if (!emb || emb.imageKey !== msg.imageKey) throw new Error("image not prepared for object selection");
  const { processor, model } = await objectModel!;
  const pts = msg.points.map((p) => [p.x, p.y]);
  const input_points = processor.reshape_input_points([[pts]], emb.inputs.original_sizes, emb.inputs.reshaped_input_sizes);
  const input_labels = new Tensor(
    "int64",
    BigInt64Array.from(msg.points.map((p) => (p.positive ? BigInt(1) : BigInt(0)))),
    [1, 1, pts.length],
  );
  const outputs = await model({ ...emb.embeddings, input_points, input_labels });

  // Three candidate masks; keep the one the model scores highest.
  const scores = outputs.iou_scores.data as Float32Array;
  let best = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;
  const [masks] = await processor.post_process_masks(
    outputs.pred_masks, emb.inputs.original_sizes, emb.inputs.reshaped_input_sizes,
  );
  const size = emb.width * emb.height;
  const offset = best * size;
  const out = new Uint8Array(size);
  const data = masks.data as Uint8Array;
  for (let i = 0; i < size; i++) out[i] = data[offset + i] ? 255 : 0;
  return out;
}

// --- Messaging ---------------------------------------------------------------

scope.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === "subject") {
      const image = toRawImage(msg.image);
      const { mask, device } = await runSubject(msg.id, image);
      scope.postMessage({ type: "done", id: msg.id, mask, width: image.width, height: image.height, device }, [mask.buffer]);
    } else if (msg.type === "embed") {
      const image = toRawImage(msg.image);
      const p = embed(msg.id, msg.imageKey, image);
      embedding = p;
      p.catch(() => { if (embedding === p) embedding = null; });
      await p;
      scope.postMessage({ type: "done", id: msg.id, device: (await objectModel!).device });
    } else if (msg.type === "object") {
      const mask = await segmentObject(msg);
      const emb = (await embedding)!;
      scope.postMessage(
        { type: "done", id: msg.id, mask, width: emb.width, height: emb.height, device: (await objectModel!).device },
        [mask.buffer],
      );
    }
  } catch (err) {
    scope.postMessage({ type: "error", id: msg.id, message: err instanceof Error ? err.message : String(err) });
  }
};
