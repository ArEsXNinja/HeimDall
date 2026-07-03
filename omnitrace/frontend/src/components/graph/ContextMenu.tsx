"use client";

/**
 * ContextMenu — Right-click context menu for graph nodes.
 *
 * Shows available transforms for the selected entity type.
 * Positioned absolutely at the click coordinates.
 * Glassmorphism styling consistent with HeimDall design system.
 */

import { useEffect, useRef, useCallback } from "react";
import { useGraphStore } from "@/store/graphStore";
import { ENTITY_CONFIGS, DEFAULT_ENTITY_CONFIG } from "@/lib/types";
import type { EntityType, TransformInfo } from "@/lib/types";
import axios from "axios";

interface ContextMenuProps {
  investigationId: string;
}

export default function ContextMenu({ investigationId }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const { contextMenu, hideContextMenu, availableTransforms } = useGraphStore();

  // Close on click outside or Escape
  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        hideContextMenu();
      }
    },
    [hideContextMenu]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") hideContextMenu();
    },
    [hideContextMenu]
  );

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleClickOutside, handleKeyDown]);

  if (!contextMenu || !contextMenu.visible) return null;

  // Filter transforms that accept this entity type
  const validTransforms = availableTransforms.filter((t) =>
    t.input_types.includes(contextMenu.entityType)
  );

  const entityCfg =
    ENTITY_CONFIGS[contextMenu.entityType as EntityType] || DEFAULT_ENTITY_CONFIG;

  const handleRunTransform = async (transform: TransformInfo) => {
    hideContextMenu();

    try {
      await axios.post("http://localhost:8000/api/v1/transforms/run", {
        entity_id: contextMenu.entityId,
        entity_type: contextMenu.entityType,
        entity_value: contextMenu.entityValue,
        entity_metadata: contextMenu.entityMetadata,
        transform_id: transform.id,
        investigation_id: investigationId,
      });
    } catch (error) {
      console.error("Failed to execute transform:", error);
    }
  };

  return (
    <div
      ref={menuRef}
      className="fixed z-[9999]"
      style={{
        left: contextMenu.x,
        top: contextMenu.y,
        animation: "menuEntrance 0.15s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <div
        style={{
          background: "rgba(10, 15, 30, 0.95)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          borderRadius: "14px",
          padding: "6px",
          minWidth: "240px",
          maxWidth: "320px",
          boxShadow:
            "0 20px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(0, 0, 0, 0.3)",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "10px 14px 8px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
            marginBottom: "4px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "4px",
            }}
          >
            <span style={{ fontSize: "14px" }}>{entityCfg.icon}</span>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: entityCfg.color,
              }}
            >
              {contextMenu.entityValue.length > 25
                ? contextMenu.entityValue.substring(0, 25) + "…"
                : contextMenu.entityValue}
            </span>
          </div>
          <div
            style={{
              fontSize: "10px",
              color: "rgba(255, 255, 255, 0.4)",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            {validTransforms.length} transform
            {validTransforms.length !== 1 ? "s" : ""} available
          </div>
        </div>

        {/* Transform list */}
        {validTransforms.length > 0 ? (
          <div style={{ maxHeight: "300px", overflowY: "auto" }}>
            {validTransforms.map((transform) => (
              <button
                key={transform.id}
                onClick={() => handleRunTransform(transform)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  width: "100%",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.15s ease",
                  color: "rgba(255, 255, 255, 0.8)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(255, 255, 255, 0.06)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                }}
              >
                <span
                  style={{
                    fontSize: "16px",
                    width: "24px",
                    textAlign: "center",
                    flexShrink: 0,
                  }}
                >
                  {transform.icon}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "rgba(255, 255, 255, 0.9)",
                      marginBottom: "1px",
                    }}
                  >
                    {transform.name}
                  </div>
                  <div
                    style={{
                      fontSize: "10px",
                      color: "rgba(255, 255, 255, 0.4)",
                      lineHeight: "1.3",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {transform.description}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: "11px",
                    color: "rgba(255, 255, 255, 0.2)",
                    flexShrink: 0,
                  }}
                >
                  ▶
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div
            style={{
              padding: "16px",
              textAlign: "center",
              fontSize: "11px",
              color: "rgba(255, 255, 255, 0.4)",
            }}
          >
            No transforms available for {entityCfg.label} entities
          </div>
        )}
      </div>
    </div>
  );
}
