"use client";

/**
 * EntityNode — Enhanced custom node for the interactive graph canvas.
 *
 * Visual features:
 * - Distinct icon + color per entity type
 * - Pulsing glow animation for newly-added entities
 * - Metadata tooltip on hover
 * - Right-click triggers context menu
 */

import { memo } from "react";
import { Handle, Position } from "reactflow";
import { ENTITY_CONFIGS, DEFAULT_ENTITY_CONFIG } from "@/lib/types";
import type { EntityType } from "@/lib/types";

interface EntityNodeData {
  label: string;
  entityType: string;
  context?: string;
  metadata?: Record<string, unknown>;
  isNew?: boolean;
}

function EntityNodeComponent({ data }: { data: EntityNodeData }) {
  const cfg =
    ENTITY_CONFIGS[data.entityType as EntityType] || DEFAULT_ENTITY_CONFIG;
  const isTarget = data.entityType === "target";
  const isNew = data.isNew ?? false;

  return (
    <>
      {/* Invisible wider handles for better edge connection */}
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: "transparent", border: "none", width: 8, height: 8 }}
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: "transparent", border: "none", width: 8, height: 8 }}
      />

      <div
        className="group relative"
        style={{
          background: cfg.bgColor,
          border: `2px solid ${cfg.borderColor}`,
          borderRadius: isTarget ? "16px" : "12px",
          padding: isTarget ? "14px 22px" : "10px 16px",
          minWidth: isTarget ? "160px" : "110px",
          maxWidth: "200px",
          textAlign: "center",
          backdropFilter: "blur(12px)",
          boxShadow: isNew
            ? `0 0 24px ${cfg.color}40, 0 0 48px ${cfg.color}20`
            : isTarget
            ? `0 0 30px ${cfg.bgColor}, 0 4px 20px rgba(0,0,0,0.3)`
            : "0 2px 10px rgba(0,0,0,0.2)",
          transition: "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
          cursor: "pointer",
          animation: isNew ? "nodeEntrance 0.5s cubic-bezier(0.16, 1, 0.3, 1)" : undefined,
          transformOrigin: "center center",
        }}
      >
        {/* Pulse ring for target or new nodes */}
        {(isTarget || isNew) && (
          <div
            style={{
              position: "absolute",
              inset: "-4px",
              border: `2px solid ${cfg.color}`,
              borderRadius: isTarget ? "20px" : "16px",
              animation: "pulse 2s ease-in-out infinite",
              opacity: 0.3,
              pointerEvents: "none",
            }}
          />
        )}

        {/* Icon */}
        <div
          style={{
            fontSize: isTarget ? "22px" : "17px",
            marginBottom: "3px",
            lineHeight: 1,
          }}
        >
          {cfg.icon}
        </div>

        {/* Label */}
        <div
          style={{
            color: cfg.color,
            fontSize: isTarget ? "13px" : "11px",
            fontWeight: isTarget ? 700 : 600,
            lineHeight: "1.3",
            wordBreak: "break-word",
            maxHeight: "34px",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {data.label}
        </div>

        {/* Type badge */}
        <div
          style={{
            fontSize: "8px",
            color: "rgba(255,255,255,0.45)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginTop: "2px",
          }}
        >
          {data.entityType}
        </div>

        {/* Hover tooltip with context & metadata */}
        <div
          className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
          style={{
            position: "absolute",
            bottom: "calc(100% + 10px)",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(10,15,30,0.95)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "10px",
            padding: "8px 12px",
            fontSize: "10px",
            color: "rgba(255,255,255,0.7)",
            whiteSpace: "nowrap",
            zIndex: 100,
            maxWidth: "300px",
            backdropFilter: "blur(16px)",
          }}
        >
          {data.context && (
            <div style={{ marginBottom: data.metadata ? "4px" : 0 }}>
              {data.context}
            </div>
          )}
          {data.metadata &&
            Object.keys(data.metadata).length > 0 && (
              <div
                style={{
                  fontSize: "9px",
                  color: "rgba(255,255,255,0.5)",
                  maxHeight: "60px",
                  overflow: "hidden",
                }}
              >
                {Object.entries(data.metadata)
                  .filter(([, v]) => v != null && v !== "")
                  .slice(0, 4)
                  .map(([k, v]) => (
                    <div key={k}>
                      <span style={{ color: cfg.color }}>{k}:</span>{" "}
                      {String(v).substring(0, 40)}
                    </div>
                  ))}
              </div>
            )}
          {!data.context && (!data.metadata || Object.keys(data.metadata).length === 0) && (
            <span>Right-click for transforms</span>
          )}
        </div>
      </div>
    </>
  );
}

export default memo(EntityNodeComponent);
