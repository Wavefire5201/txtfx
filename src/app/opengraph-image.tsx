import { ImageResponse } from "next/og";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export const alt = "txtfx animated ASCII art editor";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "#0a0a0e",
          color: "#ededed",
          padding: "76px",
          fontFamily: "monospace",
        }}
      >
        <div style={{ color: "#7defa0", fontSize: 34, letterSpacing: 10 }}>
          {SITE_NAME}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 42,
            fontSize: 82,
            lineHeight: 1.08,
            fontWeight: 700,
          }}
        >
          <span>animated ASCII effects</span>
          <span>over your images</span>
        </div>
        <div style={{ marginTop: 34, width: 760, color: "#a0a0a0", fontSize: 30, lineHeight: 1.35 }}>
          {SITE_DESCRIPTION}
        </div>
      </div>
    ),
    size,
  );
}
