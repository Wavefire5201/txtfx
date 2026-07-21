import { LoadingSpinner } from "@/components/LoadingSpinner";

const btnSkeleton: React.CSSProperties = {
  background: "rgba(26, 26, 31, 0.5)",
  border: "1px solid rgba(255, 255, 255, 0.04)",
  borderRadius: 8,
  height: 28,
  backdropFilter: "blur(8px)",
  animation: "pulse 1.5s ease-in-out infinite",
};

export default function ShareLoading() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#0a0a0e",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.75; }
        }
      `}</style>

      {/* Top right skeleton chrome */}
      <div
        style={{
          position: "fixed",
          top: 12,
          right: 12,
          display: "flex",
          gap: 8,
        }}
      >
        <div style={{ ...btnSkeleton, width: 90 }} />
        <div style={{ ...btnSkeleton, width: 70 }} />
        <div style={{ ...btnSkeleton, width: 55 }} />
        <div style={{ ...btnSkeleton, width: 80 }} />
      </div>

      {/* Center Spinner indicating scene load */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          color: "#7defa0",
        }}
      >
        <LoadingSpinner />
        <span
          style={{
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: 10,
            color: "#5a5a66",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            marginTop: -60, // offsets the 200px minHeight of the default LoadingSpinner container
          }}
        >
          Loading Scene
        </span>
      </div>
    </div>
  );
}
