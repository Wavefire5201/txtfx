import { docs } from "collections/server";
import { loader } from "fumadocs-core/source";
import { createElement } from "react";
import {
  CodeIcon,
  ExportIcon,
  FilmStripIcon,
  MagicWandIcon,
  PaintBrushIcon,
  ShareNetworkIcon,
  SparkleIcon,
  TextAaIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";

/** Maps the `icon` frontmatter string to a Phosphor icon component. */
const icons: Record<string, Icon> = {
  Sparkle: SparkleIcon,
  MagicWand: MagicWandIcon,
  TextAa: TextAaIcon,
  PaintBrush: PaintBrushIcon,
  FilmStrip: FilmStripIcon,
  Export: ExportIcon,
  ShareNetwork: ShareNetworkIcon,
  Code: CodeIcon,
};

export const source = loader({
  baseUrl: "/docs",
  source: docs.toFumadocsSource(),
  icon(icon) {
    if (!icon) return;
    const Component = icons[icon];
    if (Component) return createElement(Component, { weight: "duotone" });
  },
});
