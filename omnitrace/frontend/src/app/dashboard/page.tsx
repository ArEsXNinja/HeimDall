"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";

interface Investigation {
  id: string;
  title: string;
  query: string;
  query_type: string;
  status: string;
  created_at: string;
}

const STATUS_CONFIG: Record<string, { label: string; emoji: string; color: string }> = {
  completed: { label: "Done", emoji: "✅", color: "text-green-400 bg-green-400/10 border-green-400/20" },
  running:   { label: "Running", emoji: "⏳", color: "text-blue-400 bg-blue-400/10 border-blue-400/20" },
  pending:   { label: "Queued", emoji: "🕐", color: "text-amber-400 bg-amber-400/10 border-amber-400/20" },
  failed:    { label: "Failed", emoji: "❌", color: "text-red-400 bg-red-400/10 border-red-400/20" },
};

const TYPE_EMOJI: Record<string, string> = {
  person: "🧑", username: "@", email: "✉️", phone: "📱", domain: "🌐",
};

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

export default function Dashboard() {
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchFilter, setSearchFilter] = useState("");

  useEffect(() => {
    fetchInvestigations();
  }, []);

  const fetchInvestigations = async () => {
    try {
      const res = await axios.get("http://localhost:8000/api/v1/investigations/");
      setInvestigations([...res.data].reverse()); // newest first
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = investigations.filter(
    (inv) =>
      inv.title?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      inv.query?.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div className="flex-1 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">📋 Investigation History</h1>
            <p className="text-muted-foreground mt-1">
              All your past searches are saved here. Click any card to view its results.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all shadow-lg glow-blue"
          >
            🔍 Start New Search
          </Link>
        </div>

        {/* Stats row */}
        {!isLoading && investigations.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Searches", value: investigations.length, emoji: "📊" },
              { label: "Completed", value: investigations.filter(i => i.status === "completed").length, emoji: "✅" },
              { label: "Running", value: investigations.filter(i => i.status === "running" || i.status === "pending").length, emoji: "⏳" },
              { label: "Failed", value: investigations.filter(i => i.status === "failed").length, emoji: "❌" },
            ].map(stat => (
              <div key={stat.label} className="glass-card rounded-xl p-4 text-center">
                <span className="text-2xl">{stat.emoji}</span>
                <p className="text-2xl font-bold mt-2 text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Search filter */}
        {!isLoading && investigations.length > 0 && (
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">🔍</span>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter by name or target…"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-card border border-border/60 text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
            />
          </div>
        )}

        {/* Content area */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-card border border-border/40 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24 glass-card rounded-2xl">
            <span className="text-5xl block mb-4">{searchFilter ? "🔎" : "📂"}</span>
            <h3 className="text-xl font-semibold">
              {searchFilter ? "No matching results" : "No investigations yet"}
            </h3>
            <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
              {searchFilter
                ? `Nothing matched "${searchFilter}". Try a different search term.`
                : "Start your first search from the home page to see results here."}
            </p>
            {!searchFilter && (
              <Link
                href="/"
                className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all"
              >
                🔍 Start First Search
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((inv) => {
              const status = STATUS_CONFIG[inv.status] || { label: inv.status, emoji: "❓", color: "text-gray-400 bg-gray-400/10 border-gray-400/20" };
              const typeEmoji = TYPE_EMOJI[inv.query_type] || "🔍";
              return (
                <Link
                  href={`/investigate/${inv.id}`}
                  key={inv.id}
                  className="group block rounded-xl glass-card border border-border/40 hover:border-primary/40 hover:glow-blue transition-all overflow-hidden"
                >
                  <div className="p-5">
                    {/* Status + type row */}
                    <div className="flex items-center justify-between mb-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${status.color}`}>
                        {status.emoji} {status.label}
                      </span>
                      <span className="text-lg" title={inv.query_type}>{typeEmoji}</span>
                    </div>

                    {/* Title */}
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1 mb-1">
                      {inv.title}
                    </h3>

                    {/* Target */}
                    <p className="text-sm text-muted-foreground font-mono truncate mb-3">
                      {inv.query}
                    </p>

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-3 border-t border-border/30 text-xs text-muted-foreground">
                      <span>🕒 {timeAgo(inv.created_at)}</span>
                      <span className="text-primary font-medium group-hover:underline">View results →</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
