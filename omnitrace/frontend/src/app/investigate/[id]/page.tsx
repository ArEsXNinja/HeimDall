"use client";

import { useEffect, useCallback, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import dynamic from "next/dynamic";
import RiskGauge from "@/components/RiskGauge";

// Dynamic import for InteractiveGraph (React Flow requires client-side only)
const InteractiveGraph = dynamic(
  () => import("@/components/graph/InteractiveGraph"),
  {
    ssr: false,
    loading: () => (
      <div className="glass-card rounded-xl p-12 text-center">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-3" />
        <p className="text-muted-foreground text-sm">Loading interactive graph engine…</p>
      </div>
    ),
  }
);

interface InvestigationResult {
  source: string;
  module: string;
  category: string;
  confidence: number;
  data: Record<string, unknown>;
  url?: string;
}

interface GraphData {
  nodes: Array<{
    id: string;
    type: string;
    data: { label: string; entityType: string; context?: string; color?: string };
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

interface Investigation {
  id: string;
  title: string;
  query: string;
  query_type: string;
  status: string;
  created_at: string;
  summary?: string;
  graph_data?: GraphData | null;
  risk_score?: number | null;
  risk_level?: string | null;
  results: InvestigationResult[];
}

// ── WebSocket Progress Message ──────────────────────────────────────────────

interface WsMessage {
  type: string;
  module?: string;
  category?: string;
  findings_count?: number;
  entities_count?: number;
  execution_time_ms?: number;
  errors?: string[];
  status?: string;
  message?: string;
  risk_level?: string;
  total_findings?: number;
  error?: string;
}

const STATUS_CONFIG: Record<string, { label: string; emoji: string; bar: string; description: string }> = {
  completed: {
    label: "Complete",
    emoji: "✅",
    bar: "bg-green-500",
    description: "All scanners have finished. Results are ready to review.",
  },
  running: {
    label: "Scanning…",
    emoji: "⚡",
    bar: "bg-blue-500",
    description: "OSINT scanners are actively gathering data. Results appear as they come in.",
  },
  pending: {
    label: "Starting Up",
    emoji: "🕐",
    bar: "bg-amber-500",
    description: "The investigation is in the queue and will start shortly.",
  },
  failed: {
    label: "Failed",
    emoji: "❌",
    bar: "bg-red-500",
    description: "Something went wrong during the scan. Try starting a new investigation.",
  },
};

const CATEGORY_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  breach:         { label: "Data Breach", emoji: "🔴", color: "text-red-400 bg-red-400/10 border-red-400/20" },
  security:       { label: "Security Risk", emoji: "🟠", color: "text-orange-400 bg-orange-400/10 border-orange-400/20" },
  social:         { label: "Social Media", emoji: "🔵", color: "text-blue-400 bg-blue-400/10 border-blue-400/20" },
  social_media:   { label: "Social Media", emoji: "🔵", color: "text-blue-400 bg-blue-400/10 border-blue-400/20" },
  infrastructure: { label: "Infrastructure", emoji: "🟣", color: "text-purple-400 bg-purple-400/10 border-purple-400/20" },
  domain:         { label: "Domain Info", emoji: "🟣", color: "text-purple-400 bg-purple-400/10 border-purple-400/20" },
  email:          { label: "Email Record", emoji: "🟡", color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" },
  person:         { label: "Personal Info", emoji: "🟢", color: "text-green-400 bg-green-400/10 border-green-400/20" },
  phone:          { label: "Phone Info", emoji: "🔵", color: "text-cyan-400 bg-cyan-400/10 border-cyan-400/20" },
  default:        { label: "Finding", emoji: "⚪", color: "text-gray-400 bg-gray-400/10 border-gray-400/20" },
};

function getCategoryConfig(category: string) {
  return CATEGORY_LABELS[category] || CATEGORY_LABELS.default;
}

function formatConfidence(val: number) {
  if (val >= 0.8) return { label: "High confidence", color: "text-green-400", bar: "bg-green-500" };
  if (val >= 0.5) return { label: "Moderate confidence", color: "text-amber-400", bar: "bg-amber-500" };
  return { label: "Low confidence", color: "text-red-400", bar: "bg-red-500" };
}

function ReadableData({ data }: { data: Record<string, unknown> | null }) {
  if (!data) return <span className="text-muted-foreground italic">No data</span>;

  const entries = Object.entries(data).filter(([, v]) => v !== null && v !== undefined && v !== "");

  if (entries.length === 0) return <span className="text-muted-foreground italic">Empty result</span>;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
      {entries.map(([key, value]) => (
        <div key={key} className="flex flex-col">
          <span className="text-xs text-muted-foreground capitalize">{key.replace(/_/g, " ")}</span>
          <span className="text-sm font-medium text-foreground truncate">
            {Array.isArray(value)
              ? value.join(", ")
              : typeof value === "object"
              ? JSON.stringify(value)
              : String(value)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Module Progress Tracker ─────────────────────────────────────────────────

interface ModuleProgress {
  module: string;
  category: string;
  findings_count: number;
  entities_count: number;
  execution_time_ms: number;
  completed: boolean;
}

function ProgressFeed({ modules, analysisStatus }: { modules: ModuleProgress[]; analysisStatus: string }) {
  return (
    <div className="glass-card rounded-xl p-4 border border-blue-500/20">
      <div className="flex items-center gap-3 mb-3">
        <span className="w-5 h-5 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-blue-400">Live Scanner Feed</p>
          <p className="text-xs text-muted-foreground">Real-time updates via WebSocket</p>
        </div>
      </div>
      <div className="space-y-2">
        {modules.map((m) => (
          <div key={m.module} className="flex items-center gap-3 text-xs">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${m.completed ? "bg-green-400" : "bg-blue-400 animate-pulse"}`} />
            <span className="text-foreground font-medium min-w-[140px]">{m.module.replace(/_/g, " ")}</span>
            <span className="text-muted-foreground">{m.findings_count} findings</span>
            <span className="text-muted-foreground">{m.execution_time_ms.toFixed(0)}ms</span>
            {m.completed && <span className="text-green-400">✓</span>}
          </div>
        ))}
        {analysisStatus && (
          <div className="flex items-center gap-3 text-xs pt-2 border-t border-border/30">
            <span className="w-2 h-2 rounded-full flex-shrink-0 bg-purple-400 animate-pulse" />
            <span className="text-purple-400 font-medium">{analysisStatus}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

export default function InvestigationProfile() {
  const params = useParams();
  const id = params.id as string;
  const [data, setData] = useState<Investigation | null>(null);
  const [error, setError] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "findings" | "ai" | "graph">("overview");
  const [expandedCard, setExpandedCard] = useState<number | null>(null);

  // WebSocket state
  const [moduleProgress, setModuleProgress] = useState<ModuleProgress[]>([]);
  const [analysisStatus, setAnalysisStatus] = useState("");
  const wsRef = useRef<WebSocket | null>(null);

  const fetchInvestigation = useCallback(async () => {
    try {
      const res = await axios.get(`http://localhost:8000/api/v1/investigations/${id}`);
      setData(res.data);
    } catch {
      setError(true);
    }
  }, [id]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:8000/api/v1/investigations/${id}/ws`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const msg: WsMessage = JSON.parse(event.data);

      switch (msg.type) {
        case "module_complete":
          setModuleProgress((prev) => [
            ...prev,
            {
              module: msg.module || "unknown",
              category: msg.category || "",
              findings_count: msg.findings_count || 0,
              entities_count: msg.entities_count || 0,
              execution_time_ms: msg.execution_time_ms || 0,
              completed: true,
            },
          ]);
          break;

        case "analysis_started":
          setAnalysisStatus(msg.message || "AI analyzing…");
          break;

        case "analysis_complete":
          setAnalysisStatus(`Analysis complete — Risk: ${msg.risk_level || "UNKNOWN"}`);
          break;

        case "investigation_complete":
        case "investigation_failed":
          // Refresh data from API to get final results
          fetchInvestigation();
          // Clear progress after a moment
          setTimeout(() => {
            setModuleProgress([]);
            setAnalysisStatus("");
          }, 2000);
          break;
      }
    };

    ws.onerror = () => {
      // WebSocket not available — fall back to polling
      console.log("WebSocket unavailable, using polling fallback");
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [id, fetchInvestigation]);

  // Initial fetch + polling fallback
  useEffect(() => {
    fetchInvestigation();
    const interval = setInterval(() => {
      setData((current) => {
        if (current && (current.status === "running" || current.status === "pending")) {
          fetchInvestigation();
        }
        return current;
      });
    }, 5000); // Longer interval since WebSocket handles real-time
    return () => clearInterval(interval);
  }, [fetchInvestigation]);

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 text-center">
        <div className="space-y-4">
          <span className="text-5xl block">😕</span>
          <h2 className="text-xl font-semibold text-red-400">Investigation Not Found</h2>
          <p className="text-muted-foreground">This investigation may have been deleted or doesn&apos;t exist.</p>
          <Link href="/dashboard" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-foreground text-sm font-medium hover:bg-secondary/80 transition-all mt-2">
            ← Back to History
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading investigation…</p>
        </div>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[data.status] || STATUS_CONFIG.failed;
  const isRunning = data.status === "running" || data.status === "pending";
  const isComplete = data.status === "completed";
  const totalFindings = data.results?.length || 0;
  const riskFindings = data.results?.filter((r) => r.category === "breach" || r.category === "security").length || 0;
  const hasGraphData = data.graph_data && data.graph_data.nodes && data.graph_data.nodes.length > 0;

  const tabs = [
    { id: "overview" as const, label: "📊 Overview", description: "Summary of findings" },
    { id: "findings" as const, label: `🔍 Findings (${totalFindings})`, description: "Detailed data from each scanner" },
    { id: "ai" as const, label: "🤖 AI Summary", description: "Plain-English explanation" },
    { id: "graph" as const, label: `🕸️ Graph${hasGraphData ? ` (${data.graph_data!.nodes.length})` : ""}`, description: "Entity relationship map" },
  ];

  // Build category counts
  const categoryCounts = data.results?.reduce((acc: Record<string, number>, r) => {
    const cat = r.category || "default";
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {}) || {};

  return (
    <div className="flex-1 p-5 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/dashboard" className="hover:text-foreground transition-colors">📋 History</Link>
          <span>/</span>
          <span className="text-foreground font-medium truncate max-w-xs">{data.query}</span>
        </div>

        {/* Header Card */}
        <div className="glass-card rounded-2xl p-6 flex flex-col md:flex-row gap-6 md:items-center justify-between">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-full border ${
                isComplete ? "text-green-400 bg-green-400/10 border-green-400/20" :
                isRunning ? "text-blue-400 bg-blue-400/10 border-blue-400/20" :
                "text-red-400 bg-red-400/10 border-red-400/20"
              }`}>
                {isRunning && <span className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin" />}
                {statusCfg.emoji} {statusCfg.label}
              </span>
              <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded-full capitalize">
                {data.query_type} search
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground truncate">
              {data.title}
            </h1>
            <p className="text-sm text-muted-foreground">{statusCfg.description}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
              <span>🎯 Target: <code className="bg-secondary px-1.5 py-0.5 rounded font-mono text-foreground">{data.query}</code></span>
              <span>🕒 Started: {new Date(data.created_at).toLocaleString()}</span>
            </div>
          </div>

          <div className="flex gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={fetchInvestigation}
              disabled={isRunning}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border/60 text-sm font-medium hover:bg-secondary/60 transition-all disabled:opacity-40"
            >
              🔄 Refresh
            </button>
            <button
              type="button"
              onClick={() => alert("PDF Export functionality is coming in a future update!")}
              disabled={!isComplete}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-all disabled:opacity-40 shadow-lg"
            >
              📄 Export PDF
            </button>
          </div>
        </div>

        {/* Live progress feed (WebSocket) */}
        {isRunning && moduleProgress.length > 0 && (
          <ProgressFeed modules={moduleProgress} analysisStatus={analysisStatus} />
        )}

        {/* Running progress bar (fallback when no WebSocket data) */}
        {isRunning && moduleProgress.length === 0 && (
          <div className="glass-card rounded-xl p-4 border border-blue-500/20">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-5 h-5 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-blue-400">Scanners Running</p>
                <p className="text-xs text-muted-foreground">Intelligence is being gathered from multiple sources. This usually takes 30–90 seconds.</p>
              </div>
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full animate-pulse w-3/4" />
            </div>
          </div>
        )}

        {/* Tab navigation */}
        <div className="flex gap-1 p-1 bg-card rounded-xl border border-border/40">
          {tabs.map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === "overview" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {isComplete && data.risk_score !== undefined && data.risk_score !== null && (
               <RiskGauge 
                 score={data.risk_score} 
                 level={data.risk_level || "UNKNOWN"} 
                 factors={[]} // We aren't storing factors in DB yet, could extract from results but left empty for now
               />
            )}

            {/* KPI cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="glass-card rounded-xl p-5 text-center">
                <span className="text-3xl block mb-2">📊</span>
                <p className="text-3xl font-bold text-foreground">{totalFindings}</p>
                <p className="text-sm text-muted-foreground mt-1">Total Findings</p>
              </div>
              <div className="glass-card rounded-xl p-5 text-center">
                <span className="text-3xl block mb-2">🔴</span>
                <p className={`text-3xl font-bold ${riskFindings > 0 ? "text-red-400" : "text-green-400"}`}>{riskFindings}</p>
                <p className="text-sm text-muted-foreground mt-1">Risk Indicators</p>
              </div>
              <div className="glass-card rounded-xl p-5 text-center">
                <span className="text-3xl block mb-2">🛡️</span>
                <p className={`text-3xl font-bold ${riskFindings > 0 ? "text-amber-400" : "text-green-400"}`}>
                  {riskFindings > 0 ? "Review Needed" : "All Clear"}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Risk Status</p>
              </div>
            </div>

            {/* Category breakdown */}
            {totalFindings > 0 && (
              <div className="glass-card rounded-xl p-5">
                <h2 className="text-base font-semibold mb-4">📁 Findings by Category</h2>
                <div className="space-y-3">
                  {Object.entries(categoryCounts).map(([cat, count]) => {
                    const cfg = getCategoryConfig(cat);
                    return (
                      <div key={cat} className="flex items-center gap-3">
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border inline-flex items-center gap-1 ${cfg.color} min-w-[130px]`}>
                          {cfg.emoji} {cfg.label}
                        </span>
                        <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${(count / totalFindings) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-muted-foreground w-8 text-right">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* No findings message */}
            {totalFindings === 0 && !isRunning && (
              <div className="glass-card rounded-xl p-12 text-center">
                <span className="text-4xl block mb-3">🕵️</span>
                <h3 className="font-semibold text-lg">No findings yet</h3>
                <p className="text-muted-foreground text-sm mt-2">
                  {isComplete ? "The scan completed but returned no results for this target." : "Results will appear once scanners begin."}
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "findings" && (
          <div className="space-y-4 animate-in fade-in duration-300">
            {totalFindings === 0 ? (
              <div className="glass-card rounded-xl p-12 text-center">
                <span className="text-4xl block mb-3">📭</span>
                <h3 className="font-semibold text-lg">No findings yet</h3>
                <p className="text-muted-foreground text-sm mt-2">Check back once the scan has progressed.</p>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Click any card to expand and see the full details from that scanner.
                </p>
                {data.results.map((res, idx) => {
                  const catCfg = getCategoryConfig(res.category);
                  const confCfg = formatConfidence(res.confidence || 0);
                  const isExpanded = expandedCard === idx;
                  return (
                    <div
                      key={idx}
                      className={`glass-card rounded-xl overflow-hidden border transition-all ${
                        isExpanded ? "border-primary/40" : "border-border/30 hover:border-border"
                      }`}
                    >
                      {/* Card header — always visible */}
                      <button
                        type="button"
                        onClick={() => setExpandedCard(isExpanded ? null : idx)}
                        className="w-full flex items-center justify-between p-4 text-left hover:bg-secondary/20 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border inline-flex items-center gap-1 flex-shrink-0 ${catCfg.color}`}>
                            {catCfg.emoji} {catCfg.label}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground text-sm truncate">{res.source || "Unknown source"}</p>
                            <p className="text-xs text-muted-foreground truncate">Module: {res.module}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                          <div className="text-right hidden sm:block">
                            <p className={`text-xs font-medium ${confCfg.color}`}>{confCfg.label}</p>
                            <div className="w-20 h-1.5 bg-secondary rounded-full overflow-hidden mt-1">
                              <div className={`h-full ${confCfg.bar} rounded-full`} style={{ width: `${(res.confidence || 0) * 100}%` }} />
                            </div>
                          </div>
                          <span className="text-muted-foreground text-lg">{isExpanded ? "▲" : "▼"}</span>
                        </div>
                      </button>

                      {/* Expanded content */}
                      {isExpanded && (
                        <div className="px-4 pb-4 border-t border-border/30 pt-4 space-y-4 animate-in fade-in duration-200">
                          <ReadableData data={res.data} />
                          {res.url && (
                            <a
                              href={res.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                            >
                              🔗 View original source ↗
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {activeTab === "ai" && (
          <div className="animate-in fade-in duration-300">
            <div className="glass-card rounded-xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">🤖</span>
                <div>
                  <h2 className="text-base font-semibold">AI-Generated Summary</h2>
                  <p className="text-xs text-muted-foreground">Executive intelligence report powered by AnalystAgent</p>
                </div>
              </div>

              {data.summary ? (
                <div className="prose prose-sm prose-invert max-w-none leading-relaxed text-muted-foreground whitespace-pre-wrap text-sm">
                  {data.summary}
                </div>
              ) : (
                <div className="text-center py-12 space-y-3">
                  <span className="text-4xl block">{isRunning ? "⏳" : "💤"}</span>
                  <p className="font-medium">
                    {isRunning ? "AI is waiting for scanners to finish…" : "No AI summary available"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {isRunning
                      ? "The AI summary will appear here once all data has been collected."
                      : "The system could not generate a summary for this investigation."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "graph" && (
          <div className="animate-in fade-in duration-300">
            <InteractiveGraph
              investigationId={id}
              initialGraphData={data.graph_data}
              query={data.query}
              queryType={data.query_type}
            />
          </div>
        )}

      </div>
    </div>
  );
}
