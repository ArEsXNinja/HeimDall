"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  ConnectionMode,
  MarkerType,
} from "reactflow";
import "reactflow/dist/style.css";
import dagre from "dagre";

const dagreGraph = new dagre.graphlib.Graph();
dagreGraph.setDefaultEdgeLabel(() => ({}));

const nodeWidth = 200;
const nodeHeight = 80;

const getLayoutedElements = (nodes: Node[], edges: Edge[], direction = "LR") => {
  const isHorizontal = direction === "LR";
  dagreGraph.setGraph({ rankdir: direction });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    node.targetPosition = isHorizontal ? ("left" as any) : ("top" as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    node.sourcePosition = isHorizontal ? ("right" as any) : ("bottom" as any);
    node.position = {
      x: nodeWithPosition.x - nodeWidth / 2,
      y: nodeWithPosition.y - nodeHeight / 2,
    };
    return node;
  });

  return { nodes, edges };
};

// ── Entity type config ─────────────────────────────────────────────────────

const ENTITY_CONFIG: Record<
  string,
  { emoji: string; color: string; bgColor: string; borderColor: string }
> = {
  target:   { emoji: "🎯", color: "#3B82F6", bgColor: "rgba(59,130,246,0.15)", borderColor: "rgba(59,130,246,0.5)" },
  email:    { emoji: "✉️", color: "#EAB308", bgColor: "rgba(234,179,8,0.12)",  borderColor: "rgba(234,179,8,0.4)" },
  domain:   { emoji: "🌐", color: "#A855F7", bgColor: "rgba(168,85,247,0.12)", borderColor: "rgba(168,85,247,0.4)" },
  ip:       { emoji: "📡", color: "#F97316", bgColor: "rgba(249,115,22,0.12)", borderColor: "rgba(249,115,22,0.4)" },
  username: { emoji: "@",  color: "#3B82F6", bgColor: "rgba(59,130,246,0.12)", borderColor: "rgba(59,130,246,0.4)" },
  person:   { emoji: "🧑", color: "#22C55E", bgColor: "rgba(34,197,94,0.12)",  borderColor: "rgba(34,197,94,0.4)" },
  phone:    { emoji: "📱", color: "#06B6D4", bgColor: "rgba(6,182,212,0.12)",  borderColor: "rgba(6,182,212,0.4)" },
  breach:   { emoji: "🔴", color: "#EF4444", bgColor: "rgba(239,68,68,0.15)",  borderColor: "rgba(239,68,68,0.5)" },
  platform: { emoji: "🔗", color: "#8B5CF6", bgColor: "rgba(139,92,246,0.12)", borderColor: "rgba(139,92,246,0.4)" },
};

const DEFAULT_CONFIG = { emoji: "❓", color: "#6B7280", bgColor: "rgba(107,114,128,0.12)", borderColor: "rgba(107,114,128,0.4)" };

// ── Custom Node Component ──────────────────────────────────────────────────

interface EntityNodeData {
  label: string;
  entityType: string;
  context?: string;
  color?: string;
}

function EntityNode({ data }: { data: EntityNodeData }) {
  const cfg = ENTITY_CONFIG[data.entityType] || DEFAULT_CONFIG;
  const isTarget = data.entityType === "target";

  return (
    <div
      className="group relative"
      style={{
        background: cfg.bgColor,
        border: `2px solid ${cfg.borderColor}`,
        borderRadius: isTarget ? "16px" : "12px",
        padding: isTarget ? "16px 24px" : "10px 16px",
        minWidth: isTarget ? "180px" : "120px",
        maxWidth: "220px",
        textAlign: "center",
        backdropFilter: "blur(12px)",
        boxShadow: isTarget
          ? `0 0 30px ${cfg.bgColor}, 0 4px 20px rgba(0,0,0,0.3)`
          : "0 2px 10px rgba(0,0,0,0.2)",
        transition: "all 0.2s ease",
        cursor: "pointer",
      }}
    >
      {/* Pulse ring for target */}
      {isTarget && (
        <div
          style={{
            position: "absolute",
            inset: "-4px",
            border: `2px solid ${cfg.color}`,
            borderRadius: "20px",
            animation: "pulse 2s ease-in-out infinite",
            opacity: 0.3,
          }}
        />
      )}

      {/* Emoji */}
      <div style={{ fontSize: isTarget ? "24px" : "18px", marginBottom: "4px" }}>
        {cfg.emoji}
      </div>

      {/* Label */}
      <div
        style={{
          color: cfg.color,
          fontSize: isTarget ? "14px" : "11px",
          fontWeight: isTarget ? 700 : 600,
          lineHeight: "1.3",
          wordBreak: "break-word",
          maxHeight: "36px",
          overflow: "hidden",
        }}
      >
        {data.label}
      </div>

      {/* Type badge */}
      <div
        style={{
          fontSize: "9px",
          color: "rgba(255,255,255,0.5)",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          marginTop: "2px",
        }}
      >
        {data.entityType}
      </div>

      {/* Tooltip on hover */}
      {data.context && (
        <div
          className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
          style={{
            position: "absolute",
            bottom: "calc(100% + 8px)",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(15,23,42,0.95)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "8px",
            padding: "6px 10px",
            fontSize: "10px",
            color: "rgba(255,255,255,0.7)",
            whiteSpace: "nowrap",
            zIndex: 50,
          }}
        >
          {data.context}
        </div>
      )}
    </div>
  );
}

// ── Node Types Registration ────────────────────────────────────────────────

const nodeTypes = {
  target: EntityNode,
  entity: EntityNode,
};

// ── Main Graph Component ───────────────────────────────────────────────────

interface GraphData {
  nodes: Array<{
    id: string;
    type: string;
    data: EntityNodeData;
    position: { x: number; y: number };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    label?: string;
    animated?: boolean;
    style?: Record<string, unknown>;
  }>;
}

interface EntityGraphProps {
  graphData: GraphData | null | undefined;
}

export default function EntityGraph({ graphData }: EntityGraphProps) {
  // Transform raw graph data into React Flow nodes/edges
  const { initialNodes, initialEdges } = useMemo(() => {
    if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
      return { initialNodes: [], initialEdges: [] };
    }

    const rfNodes: Node[] = graphData.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      data: n.data,
      position: n.position,
      draggable: true,
    }));

    const rfEdges: Edge[] = graphData.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label || "",
      animated: e.animated || false,
      style: {
        stroke: "rgba(148,163,184,0.3)",
        strokeWidth: 1.5,
        ...(e.style || {}),
      },
      labelStyle: {
        fontSize: 9,
        fill: "rgba(148,163,184,0.6)",
        fontWeight: 500,
      },
      labelBgStyle: {
        fill: "rgba(15,23,42,0.8)",
        fillOpacity: 0.8,
      },
      labelBgPadding: [4, 2] as [number, number],
      labelBgBorderRadius: 4,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 12,
        height: 12,
        color: "rgba(148,163,184,0.3)",
      },
    }));

    const layouted = getLayoutedElements(rfNodes, rfEdges);
    return { initialNodes: layouted.nodes, initialEdges: layouted.edges };
  }, [graphData]);

  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  // Empty state
  if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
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

  // Legend items
  const legendItems = Object.entries(ENTITY_CONFIG)
    .filter(([key]) => key !== "target")
    .filter(([key]) => {
      return graphData.nodes.some(
        (n) => n.data.entityType === key
      );
    });

  return (
    <div className="space-y-4">
      {/* Legend */}
      {legendItems.length > 0 && (
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-semibold">🗺️ Entity Legend</span>
            <span className="text-xs text-muted-foreground">
              ({graphData.nodes.length} nodes, {graphData.edges.length} connections)
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            {legendItems.map(([key, cfg]) => (
              <div
                key={key}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border"
                style={{
                  color: cfg.color,
                  background: cfg.bgColor,
                  borderColor: cfg.borderColor,
                }}
              >
                <span>{cfg.emoji}</span>
                <span className="capitalize font-medium">{key}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Graph */}
      <div
        className="glass-card rounded-xl overflow-hidden border border-border/40"
        style={{ height: "550px" }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Loose}
          fitView
          fitViewOptions={{ padding: 0.3, maxZoom: 1.5 }}
          minZoom={0.2}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
          style={{ background: "transparent" }}
        >
          <Background
            color="rgba(148,163,184,0.08)"
            gap={20}
            size={1}
          />
          <Controls
            style={{
              background: "rgba(15,23,42,0.8)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "8px",
            }}
          />
          <MiniMap
            style={{
              background: "rgba(15,23,42,0.8)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "8px",
            }}
            nodeColor={(node) => {
              const cfg = ENTITY_CONFIG[node.data?.entityType] || DEFAULT_CONFIG;
              return cfg.color;
            }}
            maskColor="rgba(0,0,0,0.5)"
          />
        </ReactFlow>
      </div>
    </div>
  );
}
