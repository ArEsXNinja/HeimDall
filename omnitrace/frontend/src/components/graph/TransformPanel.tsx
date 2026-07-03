"use client";

/**
 * TransformPanel — Floating panel showing running/completed transforms.
 *
 * Appears in the bottom-left of the graph canvas.
 * Shows real-time progress as transforms execute.
 */

import { useGraphStore } from "@/store/graphStore";

export default function TransformPanel() {
  const { runningTransforms, completedTransforms, wsConnected } =
    useGraphStore();

  const allTransforms = [
    ...runningTransforms,
    ...completedTransforms.slice(-5), // Show last 5 completed
  ];

  // Don't render if nothing to show
  if (allTransforms.length === 0 && wsConnected) {
    return (
      <div
        style={{
          position: "absolute",
          bottom: 16,
          left: 16,
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 12px",
          background: "rgba(10, 15, 30, 0.8)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "8px",
          fontSize: "10px",
          color: "rgba(255, 255, 255, 0.4)",
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: "#22c55e",
            display: "inline-block",
          }}
        />
        Live — right-click nodes to run transforms
      </div>
    );
  }

  if (allTransforms.length === 0) return null;

  return (
    <div
      style={{
        position: "absolute",
        bottom: 16,
        left: 16,
        zIndex: 20,
        background: "rgba(10, 15, 30, 0.92)",
        backdropFilter: "blur(16px)",
        border: "1px solid rgba(255, 255, 255, 0.1)",
        borderRadius: "14px",
        padding: "12px",
        minWidth: "260px",
        maxWidth: "320px",
        maxHeight: "280px",
        overflowY: "auto",
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontSize: "12px" }}>⚡</span>
          <span
            style={{ fontSize: "11px", fontWeight: 700, color: "rgba(255,255,255,0.8)" }}
          >
            Transforms
          </span>
        </div>
        {runningTransforms.length > 0 && (
          <span
            style={{
              fontSize: "9px",
              color: "#3b82f6",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                border: "2px solid rgba(59,130,246,0.3)",
                borderTopColor: "#3b82f6",
                borderRadius: "50%",
                display: "inline-block",
                animation: "spin 1s linear infinite",
              }}
            />
            {runningTransforms.length} running
          </span>
        )}
      </div>

      {/* Transform items */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {allTransforms.map((t) => (
          <div
            key={t.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 8px",
              borderRadius: "8px",
              background:
                t.status === "running"
                  ? "rgba(59, 130, 246, 0.08)"
                  : t.status === "error"
                  ? "rgba(239, 68, 68, 0.08)"
                  : "rgba(34, 197, 94, 0.06)",
              border: `1px solid ${
                t.status === "running"
                  ? "rgba(59, 130, 246, 0.15)"
                  : t.status === "error"
                  ? "rgba(239, 68, 68, 0.15)"
                  : "rgba(34, 197, 94, 0.1)"
              }`,
              transition: "all 0.3s ease",
            }}
          >
            {/* Status indicator */}
            <span style={{ flexShrink: 0, width: 14, textAlign: "center" }}>
              {t.status === "running" ? (
                <span
                  style={{
                    display: "inline-block",
                    width: 8,
                    height: 8,
                    border: "2px solid rgba(59,130,246,0.3)",
                    borderTopColor: "#3b82f6",
                    borderRadius: "50%",
                    animation: "spin 1s linear infinite",
                  }}
                />
              ) : t.status === "error" ? (
                <span style={{ fontSize: "11px" }}>⚠️</span>
              ) : (
                <span style={{ fontSize: "11px", color: "#22c55e" }}>✓</span>
              )}
            </span>

            {/* Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  color: "rgba(255, 255, 255, 0.8)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {t.transformName}
              </div>
              <div
                style={{
                  fontSize: "9px",
                  color: "rgba(255, 255, 255, 0.4)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {t.entityValue.length > 30
                  ? t.entityValue.substring(0, 30) + "…"
                  : t.entityValue}
              </div>
            </div>

            {/* Result count */}
            {t.status !== "running" && (
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  color:
                    t.status === "error"
                      ? "#ef4444"
                      : t.newEntitiesCount > 0
                      ? "#22c55e"
                      : "rgba(255,255,255,0.3)",
                  flexShrink: 0,
                }}
              >
                {t.status === "error"
                  ? "err"
                  : `+${t.newEntitiesCount}`}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
