import type { Metadata } from "next";
import { EffectsShowcaseClient } from "@/components/EffectsShowcaseClient";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Effects gallery",
  description:
    "Every txtfx effect running live over the same sample scene — layered effects, generative fields, overlays, and objects, all seeded and deterministic.",
  alternates: { canonical: "/effects" },
  openGraph: {
    title: "txtfx effects gallery",
    description:
      "Every txtfx effect running live — layered effects, generative fields, overlays, and objects.",
    url: absoluteUrl("/effects"),
  },
};

export default function EffectsShowcasePage() {
  return (
    <div className="landing">
      <EffectsShowcaseClient />
    </div>
  );
}
