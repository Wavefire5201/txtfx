import { SCENE_FONT_BASE64 } from "./player-bundle";

/** The editor's `@font-face` rule (styles/editor/viewport.css) with the file inlined. */
export const SCENE_FONT_CSS =
  `@font-face{font-family:'JetBrains Mono';font-weight:700;src:url(data:font/woff2;base64,${SCENE_FONT_BASE64}) format('woff2')}`;
