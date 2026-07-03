/**
 * Graph Store — Zustand state management for the interactive graph canvas.
 *
 * Manages:
 * - React Flow nodes and edges
 * - WebSocket connection for live transform results
 * - Transform execution tracking
 * - Node addition with incremental dagre layout
 */
import { create } from "zustand";
import { Node, Edge, MarkerType } from "reactflow";
import dagre from "dagre";
import type {
  GraphEntity,
  GraphEdge,
  GraphWsMessage,
  TransformExecution,
  TransformInfo,
  EntityType,
} from "@/lib/types";


// ── Dagre Layout Helper ───────────────────────────────────────────────────

const NODE_WIDTH = 180;
const NODE_HEIGHT = 70;

function layoutNodes(nodes: Node[], edges: Edge[]): Node[] {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 80, ranksep: 120 });

  nodes.forEach((node) => {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  });

  edges.forEach((edge) => {
    g.setEdge(edge.source, edge.target);
  });

  dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    return {
      ...node,
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      targetPosition: "left" as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sourcePosition: "right" as any,
    };
  });
}

// ── Convert Entity to React Flow Node ─────────────────────────────────────

function entityToNode(entity: GraphEntity, isTarget = false): Node {
  return {
    id: entity.id,
    type: isTarget ? "target" : "entity",
    data: {
      label: entity.value,
      entityType: entity.type,
      context: entity.source_transform
        ? `via ${entity.source_transform.replace(/_/g, " ")}`
        : "",
      metadata: entity.metadata,
      isNew: true, // Flag for entrance animation
    },
    position: { x: 0, y: 0 }, // Will be positioned by layout
    draggable: true,
  };
}

function graphEdgeToRFEdge(edge: GraphEdge): Edge {
  return {
    id: edge.id,
    source: edge.source_entity_id,
    target: edge.target_entity_id,
    label: edge.label || "",
    animated: edge.animated || false,
    style: {
      stroke: "rgba(148,163,184,0.3)",
      strokeWidth: 1.5,
      ...(edge.style || {}),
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
  };
}

// ── Store Interface ───────────────────────────────────────────────────────

interface GraphState {
  // Graph data
  nodes: Node[];
  edges: Edge[];
  entities: Map<string, GraphEntity>;

  // Transform tracking
  runningTransforms: TransformExecution[];
  completedTransforms: TransformExecution[];

  // Available transforms (fetched from API)
  availableTransforms: TransformInfo[];

  // WebSocket
  wsConnected: boolean;
  ws: WebSocket | null;

  // Context menu
  contextMenu: {
    visible: boolean;
    x: number;
    y: number;
    entityId: string;
    entityType: EntityType;
    entityValue: string;
    entityMetadata: Record<string, unknown>;
  } | null;

  // Actions
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initFromGraphData: (graphData: any, query: string, queryType: string) => void;
  addEntity: (entity: GraphEntity, sourceEntityId: string) => void;
  addEdge: (edge: GraphEdge) => void;
  relayout: () => void;
  clearGraph: () => void;

  // Transform actions
  setAvailableTransforms: (transforms: TransformInfo[]) => void;
  startTransform: (exec: TransformExecution) => void;
  completeTransform: (transformId: string, entityId: string, count: number, errors: string[], timeMs: number) => void;

  // Context menu actions
  showContextMenu: (x: number, y: number, entityId: string, entityType: EntityType, entityValue: string, entityMetadata: Record<string, unknown>) => void;
  hideContextMenu: () => void;

  // WebSocket
  connectWs: (investigationId: string) => void;
  disconnectWs: () => void;
}

export const useGraphStore = create<GraphState>((set, get) => ({
  nodes: [],
  edges: [],
  entities: new Map(),
  runningTransforms: [],
  completedTransforms: [],
  availableTransforms: [],
  wsConnected: false,
  ws: null,
  contextMenu: null,

  // ── Initialize from existing investigation graph_data ─────────────────

  initFromGraphData: (graphData, query, queryType) => {
    if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
      // Create just the target node
      const targetEntity: GraphEntity = {
        id: "target",
        type: queryType as EntityType,
        value: query,
        metadata: {},
        source_transform: null,
        created_at: new Date().toISOString(),
      };
      const targetNode = entityToNode(targetEntity, true);
      targetNode.position = { x: 0, y: 0 };

      const entities = new Map<string, GraphEntity>();
      entities.set("target", targetEntity);

      set({ nodes: [targetNode], edges: [], entities });
      return;
    }

    // Convert existing graph_data format to our format
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rfNodes: Node[] = graphData.nodes.map((n: any) => ({
      id: n.id,
      type: n.type,
      data: n.data,
      position: n.position,
      draggable: true,
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rfEdges: Edge[] = graphData.edges.map((e: any) =>
      graphEdgeToRFEdge({
        id: e.id,
        source_entity_id: e.source,
        target_entity_id: e.target,
        label: e.label || "",
        animated: e.animated || false,
        style: e.style || {},
      })
    );

    // Build entity map from nodes
    const entities = new Map<string, GraphEntity>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    graphData.nodes.forEach((n: any) => {
      entities.set(n.id, {
        id: n.id,
        type: n.data.entityType || n.type,
        value: n.data.label,
        metadata: n.data.metadata || {},
        source_transform: null,
        created_at: new Date().toISOString(),
      });
    });

    // Apply layout
    const layoutedNodes = layoutNodes(rfNodes, rfEdges);
    set({ nodes: layoutedNodes, edges: rfEdges, entities });
  },

  // ── Add a new entity to the graph ─────────────────────────────────────

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  addEntity: (entity, _sourceEntityId) => {
    const state = get();

    // Skip duplicates — same value+type already on graph
    const isDuplicate = Array.from(state.entities.values()).some(
      (e) => e.value.toLowerCase() === entity.value.toLowerCase() && e.type === entity.type
    );
    if (isDuplicate) return;

    const newNode = entityToNode(entity);
    const allNodes = [...state.nodes, newNode];

    // Don't add edge if source doesn't exist
    const allEdges = [...state.edges];

    const entities = new Map(state.entities);
    entities.set(entity.id, entity);

    // Relayout
    const layoutedNodes = layoutNodes(allNodes, allEdges);
    set({ nodes: layoutedNodes, edges: allEdges, entities });

    // Clear the "isNew" animation flag after a delay
    setTimeout(() => {
      set((s) => ({
        nodes: s.nodes.map((n) =>
          n.id === entity.id
            ? { ...n, data: { ...n.data, isNew: false } }
            : n
        ),
      }));
    }, 1500);
  },

  // ── Add an edge ─────────────────────────────────────────────────────────

  addEdge: (edge) => {
    const state = get();
    // Skip duplicate edges
    if (state.edges.some((e) => e.id === edge.id)) return;

    const rfEdge = graphEdgeToRFEdge(edge);
    const allEdges = [...state.edges, rfEdge];
    const allNodes = [...state.nodes];

    // Relayout
    const layoutedNodes = layoutNodes(allNodes, allEdges);
    set({ nodes: layoutedNodes, edges: allEdges });
  },

  // ── Relayout all nodes ──────────────────────────────────────────────────

  relayout: () => {
    const state = get();
    const layoutedNodes = layoutNodes([...state.nodes], [...state.edges]);
    set({ nodes: layoutedNodes });
  },

  // ── Clear graph ────────────────────────────────────────────────────────

  clearGraph: () => {
    set({
      nodes: [],
      edges: [],
      entities: new Map(),
      runningTransforms: [],
      completedTransforms: [],
    });
  },

  // ── Transform tracking ──────────────────────────────────────────────────

  setAvailableTransforms: (transforms) => {
    set({ availableTransforms: transforms });
  },

  startTransform: (exec) => {
    set((s) => ({
      runningTransforms: [...s.runningTransforms, exec],
    }));
  },

  completeTransform: (transformId, entityId, count, errors, timeMs) => {
    set((s) => {
      const running = s.runningTransforms.filter(
        (t) => !(t.transformId === transformId && t.entityId === entityId)
      );
      const completed = s.runningTransforms
        .filter(
          (t) => t.transformId === transformId && t.entityId === entityId
        )
        .map((t) => ({
          ...t,
          status: (errors.length > 0 ? "error" : "complete") as "error" | "complete",
          newEntitiesCount: count,
          errors,
          executionTimeMs: timeMs,
        }));

      return {
        runningTransforms: running,
        completedTransforms: [...s.completedTransforms, ...completed],
      };
    });
  },

  // ── Context Menu ───────────────────────────────────────────────────────

  showContextMenu: (x, y, entityId, entityType, entityValue, entityMetadata) => {
    set({
      contextMenu: { visible: true, x, y, entityId, entityType, entityValue, entityMetadata },
    });
  },

  hideContextMenu: () => {
    set({ contextMenu: null });
  },

  // ── WebSocket Connection ─────────────────────────────────────────────

  connectWs: (investigationId) => {
    const existing = get().ws;
    if (existing && existing.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(
      `ws://localhost:8000/api/v1/transforms/graph/${investigationId}/ws`
    );

    ws.onopen = () => {
      set({ wsConnected: true, ws });
    };

    ws.onmessage = (event) => {
      const msg: GraphWsMessage = JSON.parse(event.data);

      switch (msg.type) {
        case "transform_started":
          get().startTransform({
            id: `${msg.transform_id}_${msg.entity_id}`,
            transformId: msg.transform_id,
            transformName: msg.transform_name,
            entityId: msg.entity_id,
            entityValue: msg.entity_value,
            status: "running",
            newEntitiesCount: 0,
            errors: [],
            startedAt: Date.now(),
          });
          break;

        case "new_entity":
          get().addEntity(msg.entity, msg.source_entity_id);
          break;

        case "new_edge":
          get().addEdge(msg.edge);
          break;

        case "transform_complete":
          get().completeTransform(
            msg.transform_id,
            msg.entity_id,
            msg.new_entities_count,
            msg.errors,
            msg.execution_time_ms
          );
          break;

        case "transform_error":
          // Errors are also handled via transform_complete
          break;

        case "pong":
          break;
      }
    };

    ws.onclose = () => {
      set({ wsConnected: false, ws: null });
    };

    ws.onerror = () => {
      console.warn("Graph WebSocket error — transforms will still work via polling");
    };

    set({ ws });

    // Keepalive ping every 30 seconds
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send("ping");
      } else {
        clearInterval(pingInterval);
      }
    }, 30000);
  },

  disconnectWs: () => {
    const ws = get().ws;
    if (ws) {
      ws.close();
    }
    set({ ws: null, wsConnected: false });
  },
}));
