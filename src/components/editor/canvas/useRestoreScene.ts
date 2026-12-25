import { useEffect } from "react";
import { toast } from "@/components/editor/Toast";
import { Mask } from "@/engine/mask";
import type { SceneData } from "@/engine/scene";
import { applySharedScene } from "@/lib/apply-scene";
import { loadState } from "@/lib/cache";
import type { RawScene } from "@/lib/normalize-scene";
import { resetHistory, useEditorStore } from "@/lib/store";

async function fetchShared(id: string): Promise<SceneData> {
  const res = await fetch(`/api/scenes/${encodeURIComponent(id)}`);
  const data = await res.json();
  if (!res.ok || !data.scene) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data.scene;
}

function decodeSceneHash(encoded: string): SceneData {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const scene = JSON.parse(new TextDecoder().decode(bytes));
  if (!scene.version) throw new Error("not a scene");
  return scene;
}

async function restoreAutosave(): Promise<void> {
  const saved = await loadState();
  if (!saved) return;
  const store = useEditorStore.getState();
  if (saved.scene) store.setScene(saved.scene as RawScene);
  if (saved.imageUrl) store.setImageUrl(saved.imageUrl);
  if (saved.maskData && saved.maskWidth) {
    try {
      store.setMask(await Mask.fromBase64(saved.maskData, saved.maskWidth, saved.maskHeight));
    } catch { /* corrupt mask: keep the scene without it */ }
  }
  resetHistory();
}

/** On mount: a scene from the URL if there is one, otherwise the last autosave. */
export function useRestoreScene(): void {
  useEffect(() => {
    const [, kind, value] = window.location.hash.match(/^#(shared|scene)=(.+)$/) ?? [];
    if (!kind) {
      void restoreAutosave();
      return;
    }
    const load = kind === "shared" ? fetchShared(value) : Promise.resolve(value).then(decodeSceneHash);
    load
      .then((scene) => {
        window.history.replaceState(null, "", window.location.pathname);
        return applySharedScene(scene);
      })
      .catch((err) => {
        console.warn("[txtfx] could not load the linked scene:", err);
        toast("Couldn't load the shared scene", "warning");
        return restoreAutosave();
      });
  }, []);
}
