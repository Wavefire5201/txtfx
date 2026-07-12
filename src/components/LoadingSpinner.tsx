export function LoadingSpinner({ className }: { className?: string }) {
  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 200,
      }}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        style={{ animation: "spin 0.8s linear infinite" }}
      >
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
        <circle
          cx="12"
          cy="12"
          r="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="31.4 31.4"
          strokeLinecap="round"
          opacity={0.25}
        />
        <circle
          cx="12"
          cy="12"
          r="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="31.4 31.4"
          strokeLinecap="round"
          strokeDashoffset="15.7"
        />
      </svg>
    </div>
  );
}
