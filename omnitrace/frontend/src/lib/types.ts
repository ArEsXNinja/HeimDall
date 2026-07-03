/**
 * HeimDall Graph & Transform TypeScript Types
 *
 * Mirrors the backend Pydantic schemas for type-safe communication
 * between the React frontend and FastAPI backend.
 */

// ── Entity Types ──────────────────────────────────────────────────────────

export type EntityType =
  | "ip"
  | "domain"
  | "email"
  | "username"
  | "hash"
  | "phone"
  | "person"
  | "organization"
  | "url"
  | "breach"
  | "platform";

// ── Graph Entity (Node Data) ──────────────────────────────────────────────

export interface GraphEntity {
  id: string;
  type: EntityType;
  value: string;
  metadata: Record<string, unknown>;
  source_transform: string | null;
  created_at: string;
}

// ── Graph Edge ────────────────────────────────────────────────────────────

export interface GraphEdge {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  label: string;
  animated?: boolean;
  style?: Record<string, unknown>;
}

// ── Transform Metadata ────────────────────────────────────────────────────

export interface TransformInfo {
  id: string;
  name: string;
  description: string;
  input_types: EntityType[];
  icon: string;
}

// ── Transform Execution ───────────────────────────────────────────────────

export interface TransformRequest {
  entity_id: string;
  entity_type: EntityType;
  entity_value: string;
  entity_metadata: Record<string, unknown>;
  transform_id: string;
  investigation_id: string;
}

export interface TransformExecution {
  id: string;
  transformId: string;
  transformName: string;
  entityId: string;
  entityValue: string;
  status: "running" | "complete" | "error";
  newEntitiesCount: number;
  errors: string[];
  startedAt: number; // timestamp
  executionTimeMs?: number;
}

// ── WebSocket Messages ────────────────────────────────────────────────────

export type GraphWsMessage =
  | {
      type: "transform_started";
      transform_id: string;
      transform_name: string;
      entity_id: string;
      entity_value: string;
    }
  | {
      type: "new_entity";
      entity: GraphEntity;
      source_entity_id: string;
    }
  | {
      type: "new_edge";
      edge: GraphEdge;
    }
  | {
      type: "transform_complete";
      transform_id: string;
      transform_name: string;
      entity_id: string;
      new_entities_count: number;
      errors: string[];
      execution_time_ms: number;
    }
  | {
      type: "transform_error";
      transform_id: string;
      entity_id: string;
      error: string;
    }
  | { type: "pong" };

// ── Entity Visual Config ──────────────────────────────────────────────────

export interface EntityConfig {
  icon: string;
  color: string;
  bgColor: string;
  borderColor: string;
  label: string;
}

export const ENTITY_CONFIGS: Record<EntityType, EntityConfig> = {
  ip:           { icon: "📡", color: "#F97316", bgColor: "rgba(249,115,22,0.12)", borderColor: "rgba(249,115,22,0.4)", label: "IP Address" },
  domain:       { icon: "🌐", color: "#A855F7", bgColor: "rgba(168,85,247,0.12)", borderColor: "rgba(168,85,247,0.4)", label: "Domain" },
  email:        { icon: "✉️",  color: "#EAB308", bgColor: "rgba(234,179,8,0.12)",  borderColor: "rgba(234,179,8,0.4)",  label: "Email" },
  username:     { icon: "@",  color: "#3B82F6", bgColor: "rgba(59,130,246,0.12)", borderColor: "rgba(59,130,246,0.4)", label: "Username" },
  hash:         { icon: "#",  color: "#64748B", bgColor: "rgba(100,116,139,0.12)", borderColor: "rgba(100,116,139,0.4)", label: "Hash" },
  phone:        { icon: "📱", color: "#06B6D4", bgColor: "rgba(6,182,212,0.12)",  borderColor: "rgba(6,182,212,0.4)",  label: "Phone" },
  person:       { icon: "🧑", color: "#22C55E", bgColor: "rgba(34,197,94,0.12)",  borderColor: "rgba(34,197,94,0.4)",  label: "Person" },
  organization: { icon: "🏢", color: "#8B5CF6", bgColor: "rgba(139,92,246,0.12)", borderColor: "rgba(139,92,246,0.4)", label: "Organization" },
  url:          { icon: "🔗", color: "#0EA5E9", bgColor: "rgba(14,165,233,0.12)", borderColor: "rgba(14,165,233,0.4)", label: "URL" },
  breach:       { icon: "🔴", color: "#EF4444", bgColor: "rgba(239,68,68,0.15)",  borderColor: "rgba(239,68,68,0.5)",  label: "Breach" },
  platform:     { icon: "🔗", color: "#8B5CF6", bgColor: "rgba(139,92,246,0.12)", borderColor: "rgba(139,92,246,0.4)", label: "Platform" },
};

export const DEFAULT_ENTITY_CONFIG: EntityConfig = {
  icon: "❓",
  color: "#6B7280",
  bgColor: "rgba(107,114,128,0.12)",
  borderColor: "rgba(107,114,128,0.4)",
  label: "Unknown",
};
