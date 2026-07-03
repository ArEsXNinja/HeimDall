"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useCaseStore, Case } from "@/store/caseStore";
import { FolderOpen, Tag, Archive } from "lucide-react";

function timeAgo(dateString: string) {
  const diff = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days} day${days > 1 ? "s" : ""} ago`;
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  if (mins > 0) return `${mins} min${mins > 1 ? "s" : ""} ago`;
  return "Just now";
}

export default function CasesPage() {
  const { cases, isLoading, error, fetchCases, setActiveCaseId } = useCaseStore();

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  const activeCases = cases.filter((c: Case) => c.status === "active");
  const archivedCases = cases.filter((c: Case) => c.status === "archived");

  return (
    <div className="flex-1 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">📁 Cases</h1>
            <p className="text-muted-foreground mt-1">
              Organize your investigations into cases for better tracking and export.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all shadow-lg glow-blue"
          >
            🔍 Start New Search
          </Link>
        </div>

        {/* Stats */}
        {!isLoading && cases.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { label: "Total Cases", value: cases.length, emoji: "📁" },
              { label: "Active", value: activeCases.length, emoji: "🟢" },
              { label: "Archived", value: archivedCases.length, emoji: "📦" },
            ].map((stat) => (
              <div key={stat.label} className="glass-card rounded-xl p-4 text-center">
                <span className="text-2xl">{stat.emoji}</span>
                <p className="text-2xl font-bold mt-2 text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
            <span>⚠️</span>
            <span>Could not load cases. Make sure the backend is running. ({error})</span>
          </div>
        )}

        {/* Loading state */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-card border border-border/40 animate-pulse" />
            ))}
          </div>
        ) : cases.length === 0 ? (
          <div className="text-center py-24 glass-card rounded-2xl">
            <span className="text-5xl block mb-4">📂</span>
            <h3 className="text-xl font-semibold">No cases yet</h3>
            <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
              Cases are automatically created when you link investigations, or you can create one from the sidebar.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all"
            >
              🔍 Start First Search
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Active Cases */}
            {activeCases.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <FolderOpen size={18} className="text-blue-400" />
                  Active Cases ({activeCases.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {activeCases.map((c: Case) => (
                    <Link
                      href={`/cases/${c.id}`}
                      key={c.id}
                      onClick={() => setActiveCaseId(c.id)}
                      className="group block rounded-xl glass-card border border-border/40 hover:border-primary/40 hover:glow-blue transition-all overflow-hidden"
                    >
                      <div className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border text-green-400 bg-green-400/10 border-green-400/20">
                            🟢 Active
                          </span>
                          <FolderOpen size={16} className="text-muted-foreground" />
                        </div>
                        <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1 mb-1">
                          {c.name}
                        </h3>
                        {c.description && (
                          <p className="text-sm text-muted-foreground truncate mb-2">{c.description}</p>
                        )}
                        {c.tags.length > 0 && (
                          <div className="flex gap-1.5 flex-wrap mb-3">
                            {c.tags.slice(0, 3).map((tag: string) => (
                              <span
                                key={tag}
                                className="text-[10px] bg-secondary px-1.5 py-0.5 rounded flex items-center gap-1 border border-border/40"
                              >
                                <Tag size={8} /> {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-3 border-t border-border/30 text-xs text-muted-foreground">
                          <span>🕒 {timeAgo(c.created_at)}</span>
                          <span className="text-primary font-medium group-hover:underline">Open →</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Archived Cases */}
            {archivedCases.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Archive size={18} className="text-gray-400" />
                  Archived ({archivedCases.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {archivedCases.map((c: Case) => (
                    <Link
                      href={`/cases/${c.id}`}
                      key={c.id}
                      onClick={() => setActiveCaseId(c.id)}
                      className="group block rounded-xl glass-card border border-border/40 hover:border-border transition-all overflow-hidden opacity-70 hover:opacity-100"
                    >
                      <div className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border text-gray-400 bg-gray-400/10 border-gray-400/20">
                            📦 Archived
                          </span>
                          <Archive size={16} className="text-muted-foreground" />
                        </div>
                        <h3 className="font-semibold text-foreground group-hover:text-foreground transition-colors line-clamp-1 mb-1">
                          {c.name}
                        </h3>
                        <div className="flex items-center justify-between pt-3 border-t border-border/30 text-xs text-muted-foreground">
                          <span>🕒 {timeAgo(c.created_at)}</span>
                          <span className="font-medium group-hover:underline">View →</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
