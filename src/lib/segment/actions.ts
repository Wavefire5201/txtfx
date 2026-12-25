/**
 * Editor actions for the ML mask tools. Results are written into the
 * existing Mask (0 = foreground, 255 = background), so undo, the overlay,
 * the brushes, autosave and sharing all keep working unchanged.
 */
import { useEditorStore, pushMaskHistory, type ObjectPoint } from "@/lib/store";
import { toast } from "@/components/editor/Toast";
import {
  detectSubject,
  prepareObjectSelect,
  selectObject,
  type SegmentModel,
  type SegmentResult,
} from "./client";

const MODEL_NAMES: Record<SegmentModel, string> = { subject: "subject model", object: "object model" };

function progressReporter(busyLabel: string) {
  const { setSegmentStatus } = useEditorStore.getState();
  setSegmentStatus({ label: busyLabel, progress: null });
  return (model: SegmentModel, loaded: number, total: number) => {
    if (loaded >= total) setSegmentStatus({ label: busyLabel, progress: null });
    else setSegmentStatus({ label: `Downloading ${MODEL_NAMES[model]}`, progress: loaded / total });
  };
}

function matchesMask(result: SegmentResult): boolean {
  const mask = useEditorStore.getState().mask;
  return !!mask && mask.width === result.width && mask.height === result.height;
}

// --- Detect subject (ORMBG) ---------------------------------------------------

let subjectRunning = false;

/** Replaces the mask with the detected subject (soft edges kept). */
export async function runDetectSubject(image: HTMLImageElement): Promise<void> {
  if (subjectRunning) return;
  subjectRunning = true;
  clearObjectSelection();
  try {
    const result = await detectSubject(image, progressReporter("Detecting subject"));
    const { mask, bumpMaskVersion } = useEditorStore.getState();
    if (!mask || !matchesMask(result)) return; // image changed while running
    pushMaskHistory();
    for (let i = 0; i < mask.data.length; i++) mask.data[i] = 255 - result.mask[i];
    pushMaskHistory();
    bumpMaskVersion();
  } catch (err) {
    console.error("[segment] subject detection failed", err);
    toast("Subject detection failed", "warning");
  } finally {
    subjectRunning = false;
    useEditorStore.getState().setSegmentStatus(null);
  }
}

// --- Object select (EdgeTAM) --------------------------------------------------

// Mask as it was before the current object's first click. Each click
// recomputes the object from ALL its points and composites it over this base,
// so adding an exclude point can shrink the selection again.
let objectBase: Uint8Array | null = null;
let latestRequest = 0;
let clicksInFlight = 0;

/** Starts model download + image encoding so the first click is fast. */
export function warmObjectSelect(image: HTMLImageElement): void {
  const report = progressReporter("Preparing object select");
  prepareObjectSelect(image, report)
    .catch((err) => {
      console.error("[segment] object select preparation failed", err);
      toast("Object select unavailable", "warning");
    })
    .finally(() => {
      // A click issued meanwhile owns the status now.
      if (!clicksInFlight) useEditorStore.getState().setSegmentStatus(null);
    });
}

export async function addObjectPoint(image: HTMLImageElement, point: ObjectPoint): Promise<void> {
  const state = useEditorStore.getState();
  const mask = state.mask;
  if (!mask) return;
  if (!objectBase) {
    pushMaskHistory();
    objectBase = new Uint8Array(mask.data);
  }
  const points = [...state.objectPoints, point];
  state.setObjectPoints(points);

  const request = ++latestRequest;
  clicksInFlight++;
  try {
    const result = await selectObject(image, points, progressReporter("Selecting object"));
    if (request !== latestRequest || !objectBase) return; // superseded or cleared
    const current = useEditorStore.getState();
    if (current.mask !== mask || !matchesMask(result)) return;
    const base = objectBase;
    for (let i = 0; i < mask.data.length; i++) mask.data[i] = result.mask[i] ? 0 : base[i];
    pushMaskHistory();
    current.bumpMaskVersion();
  } catch (err) {
    if (request !== latestRequest) return;
    console.error("[segment] object selection failed", err);
    toast("Object selection failed", "warning");
  } finally {
    clicksInFlight--;
    // The newest click owns the status; a cleared selection leaves no owner.
    if (request === latestRequest || !clicksInFlight) useEditorStore.getState().setSegmentStatus(null);
  }
}

/** Finishes the current object; the next click starts a new one. */
export function clearObjectSelection(): void {
  objectBase = null;
  latestRequest++;
  const { objectPoints, setObjectPoints } = useEditorStore.getState();
  if (objectPoints.length) setObjectPoints([]);
}

// Undo/redo, clearing or loading a mask swaps the Mask instance; an object
// base captured from the old one would resurrect stale pixels on the next click.
useEditorStore.subscribe((state, prev) => {
  if (state.mask !== prev.mask && objectBase) clearObjectSelection();
});
