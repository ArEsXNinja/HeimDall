"use client";

/**
 * InteractiveGraph — Full Maltego-style interactive graph canvas.
 *
 * Features:
 * - React Flow canvas with Background, Controls, MiniMap
 * - Right-click any node → opens ContextMenu with available transforms
 * - New entities animate in with scale+fade entrance
 * - Auto-layout via dagre when new nodes appear
 * - WebSocket connection for live transform streaming
 * - Toolbar: zoom-to-fit, reset layout, toggle minimap
 * - Entity legend showing types present on canvas
 */

import { useEffect, useCallback, useRef, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  ConnectionMode,
  ReactFlowInstance,
  NodeMouseHandler,
} from "reactflow";
import "reactflow/dist/style.css";
import axios from "axios";

import { useGraphStore } from "@/store/graphStore";
import EntityNodeComponent from "./EntityNode";
import ContextMenu from "./ContextMenu";
import TransformPanel from "./TransformPanel";
import { ENTITY_CONFIGS, DEFAULT_ENTITY_CONFIG } from "@/lib/types";
import type { EntityType } from "@/lib/types";

// Node type registration — must be stable reference
const nodeTypes = {
  target: EntityNodeComponent,
  entity: EntityNodeComponent,
};

interface InteractiveGraphProps {
  investigationId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialGraphData: any;
  query: string;
  queryType: string;
}

export default function InteractiveGraph({
  investigationId,
  initialGraphData,
  query,
  queryType,
}: InteractiveGraphProps) {
  const rfInstance = useRef<ReactFlowInstance | null>(null);
  const [showMinimap, setShowMinimap] = useState(true);

  const {
    nodes: storeNodes,
    edges: storeEdges,
    initFromGraphData,
    relayout,
    connectWs,
    disconnectWs,
    showContextMenu,
    hideContextMenu,
    setAvailableTransforms,
  } = useGraphStore();

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Sync store → React Flow state
  useEffect(() => {
    setNodes(storeNodes);
    setEdges(storeEdges);
  }, [storeNodes, storeEdges, setNodes, setEdges]);

  // Initialize graph from existing data
  useEffect(() => {
    initFromGraphData(initialGraphData, query, queryType);
  }, [initialGraphData, query, queryType, initFromGraphData]);

  // Fetch available transforms
  useEffect(() => {
    const fetchTransforms = async () => {
      try {
        const res = await axios.get(
          "http://localhost:8000/api/v1/transforms/"
        );
        setAvailableTransforms(res.data);
      } catch (e) {
        console.warn("Could not fetch transforms:", e);
      }
    };
    fetchTransforms();
  }, [setAvailableTransforms]);

  // Connect WebSocket
  useEffect(() => {
    connectWs(investigationId);
    return () => disconnectWs();
  }, [investigationId, connectWs, disconnectWs]);

  // Auto fit-view when nodes change significantly
  useEffect(() => {
    if (rfInstance.current && storeNodes.length > 0) {
      // Small delay to let the animation play
      const t = setTimeout(() => {
        rfInstance.current?.fitView({ padding: 0.25, maxZoom: 1.2, duration: 400 });
      }, 300);
      return () => clearTimeout(t);
    }
  }, [storeNodes.length]);

  // ── Right-click handler ─────────────────────────────────────────────────

  const onNodeContextMenu: NodeMouseHandler = useCallback(
    (event, node) => {
      event.preventDefault();

      const entityType = (node.data?.entityType || "domain") as EntityType;
      const entityValue = node.data?.label || "";
      const entityMetadata = node.data?.metadata || {};

      showContextMenu(
        event.clientX,
        event.clientY,
        node.id,
        entityType,
        entityValue,
        entityMetadata
      );
    },
    [showContextMenu]
  );

  // Close context menu on pane click
  const onPaneClick = useCallback(() => {
    hideContextMenu();
  }, [hideContextMenu]);

  // ── Legend ──────────────────────────────────────────────────────────────

  const entityTypes = new Set<string>();
  storeNodes.forEach((n) => {
    const t = n.data?.entityType;
    if (t && t !== "target") entityTypes.add(t);
  });

  const legendItems = Array.from(entityTypes).map((type) => {
    const cfg = ENTITY_CONFIGS[type as EntityType] || DEFAULT_ENTITY_CONFIG;
    return { type, ...cfg };
  });

  // ── Empty state ─────────────────────────────────────────────────────────

  if (storeNodes.length === 0) {
    return (
      <div className="glass-card rounded-xl p-12 text-center">
        <span className="text-4xl block mb-3">🕸️</span>
        <h3 className="font-semibold text-lg">No Graph Data Available</h3>
        <p className="text-muted-foreground text-sm mt-2">
          The entity relationship graph will appear here once the investigation
          completes and entities are extracted.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Legend + Controls Bar */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">🕸️ Interactive Graph</span>
            <span className="text-xs text-muted-foreground">
              ({storeNodes.length} nodes, {storeEdges.length} connections)
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Legend pills */}
            <div className="flex flex-wrap gap-1.5">
              {legendItems.map((item) => (
                <div
                  key={item.type}
                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border"
                  style={{
                    color: item.color,
                    background: item.bgColor,
                    borderColor: item.borderColor,
                  }}
                >
                  <span>{item.icon}</span>
                  <span className="capitalize font-medium">{item.type}</span>
                </div>
              ))}
            </div>

            {/* Toolbar buttons */}
            <div className="flex items-center gap-1 ml-2 pl-2 border-l border-border/30">
              <button
                onClick={() => rfInstance.current?.fitView({ padding: 0.25, duration: 400 })}
                className="p-1.5 rounded-lg text-xs hover:bg-secondary/60 transition-colors text-muted-foreground hover:text-foreground"
                title="Fit to view"
              >
                🔲
              </button>
              <button
                onClick={relayout}
                className="p-1.5 rounded-lg text-xs hover:bg-secondary/60 transition-colors text-muted-foreground hover:text-foreground"
                title="Re-layout nodes"
              >
                📐
              </button>
              <button
                onClick={() => setShowMinimap(!showMinimap)}
                className={`p-1.5 rounded-lg text-xs transition-colors ${
                  showMinimap
                    ? "bg-primary/20 text-primary"
                    : "hover:bg-secondary/60 text-muted-foreground hover:text-foreground"
                }`}
                title="Toggle minimap"
              >
                🗺️
              </button>
            </div>
          </div>
        </div>

        {/* Hint */}
        <div className="mt-2 text-[10px] text-muted-foreground flex items-center gap-1.5">
          <span className="text-blue-400">💡</span>
          <span>
            <strong>Right-click</strong> any node to run transforms and discover
            new entities. Drag nodes to reposition.
          </span>
        </div>
      </div>

      {/* Graph Canvas */}
      <div
        className="glass-card rounded-xl overflow-hidden border border-border/40 relative"
        style={{ height: "600px" }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          onNodeContextMenu={onNodeContextMenu}
          onPaneClick={onPaneClick}
          onInit={(instance) => {
            rfInstance.current = instance;
          }}
          connectionMode={ConnectionMode.Loose}
          fitView
          fitViewOptions={{ padding: 0.3, maxZoom: 1.5 }}
          minZoom={0.1}
          maxZoom={2.5}
          proOptions={{ hideAttribution: true }}
          style={{ background: "transparent" }}
          // Prevent default context menu on canvas
          onContextMenu={(e) => e.preventDefault()}
        >
          <Background
            color="rgba(148,163,184,0.06)"
            gap={24}
            size={1}
          />
          <Controls
            style={{
              background: "rgba(10,15,30,0.85)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "10px",
              backdropFilter: "blur(12px)",
            }}
          />
          {showMinimap && (
            <MiniMap
              style={{
                background: "rgba(10,15,30,0.85)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "10px",
                backdropFilter: "blur(12px)",
              }}
              nodeColor={(node) => {
                const cfg =
                  ENTITY_CONFIGS[node.data?.entityType as EntityType] ||
                  DEFAULT_ENTITY_CONFIG;
                return cfg.color;
              }}
              maskColor="rgba(0,0,0,0.5)"
            />
          )}
        </ReactFlow>

        {/* Transform Panel (floating overlay) */}
        <TransformPanel />

        {/* Context Menu (portal positioned) */}
        <ContextMenu investigationId={investigationId} />
      </div>
    </div>
  );
}
