export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://txtfx.wavefire.co";

export const SITE_NAME = "txtfx";
export const SITE_TITLE = "txtfx - animated ASCII art effects";
export const SITE_DESCRIPTION =
  "Turn images into animated ASCII art with real-time effects, mask painting, timeline editing, sharing, and export tools.";

export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL).toString();
}
