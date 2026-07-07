import type { Metadata } from "next";
import { EffectsShowcaseClient } from "@/components/EffectsShowcaseClient";

export const metadata: Metadata = {
  title: "Effects lab",
  description:
    "Live prototypes of candidate txtfx effects — transforms, generative fields, overlays, and objects — before they land in the editor.",
  // Working page for choosing which effects to build; keep it out of search.
  robots: { index: false, follow: false },
};

export default function EffectsShowcasePage() {
  return (
    <div className="landing">
      <EffectsShowcaseClient />
    </div>
  );
}
