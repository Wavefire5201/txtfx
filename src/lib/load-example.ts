import { toast } from "@/components/editor/Toast";
import { applySharedScene } from "./apply-scene";
import { createExampleScene } from "./example-scene";
import { useEditorStore } from "./store";

/** Opens the example. Its mask is part of the picture, so its tint starts hidden. */
export async function loadExample(): Promise<void> {
  const scene = createExampleScene();
  if (!scene) {
    toast("Could not draw the example", "warning");
    return;
  }
  useEditorStore.setState({ showMask: false });
  await applySharedScene(scene);
}
