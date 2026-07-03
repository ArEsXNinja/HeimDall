"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { useCaseStore } from "@/store/caseStore";

const SEARCH_TYPES = [
  {
    value: "person",
    emoji: "🧑",
    label: "Person Name",
    placeholder: "e.g. John Smith",
    hint: "Search for a real person by their full name",
  },
  {
    value: "username",
    emoji: "@",
    label: "Username",
    placeholder: "e.g. john_smith99",
    hint: "Find accounts across social networks and platforms",
  },
  {
    value: "email",
    emoji: "✉️",
    label: "Email Address",
    placeholder: "e.g. john@example.com",
    hint: "Trace an email address across databases and breach records",
  },
  {
    value: "phone",
    emoji: "📱",
    label: "Phone Number",
    placeholder: "e.g. +1 555 123 4567",
    hint: "Look up carrier info, location hints, and linked accounts",
  },
  {
    value: "domain",
    emoji: "🌐",
    label: "Domain / IP",
    placeholder: "e.g. example.com or 8.8.8.8",
    hint: "Investigate websites, servers, and IP addresses",
  },
];

const CAPABILITY_CARDS = [
  {
    emoji: "🔍",
    title: "Digital Footprint",
    description: "Uncover accounts, usernames, and online presence across hundreds of platforms.",
  },
  {
    emoji: "🌐",
    title: "Web Intelligence",
    description: "Scan surface web, forums, and public records for traces of the target.",
  },
  {
    emoji: "🛡️",
    title: "Breach Check",
    description: "Check if emails or passwords have appeared in known data breaches.",
  },
  {
    emoji: "🤖",
    title: "AI Summary",
    description: "Get a plain-English summary of all findings after the scan completes.",
  },
];

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState(SEARCH_TYPES[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const { activeCaseId, cases } = useCaseStore();
  const activeCase = cases.find((c: { id: string; name: string }) => c.id === activeCaseId);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setErrorMsg("");
    setIsLoading(true);

    try {
      const response = await axios.post("http://localhost:8000/api/v1/investigations/", {
        title: `${selectedType.label}: ${query}`,
        query: query,
        query_type: selectedType.value,
        tags: ["manual_search"],
        case_id: activeCaseId || null,
      });
      router.push(`/investigate/${response.data.id}`);
    } catch (error) {
      console.error(error);
      setErrorMsg("Could not connect to the investigation server. Make sure the backend is running.");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">

      {/* Ambient background glows */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-blue-500/5 rounded-full blur-3xl -z-10 animate-pulse-slow" />
      <div className="absolute bottom-1/4 left-1/4 w-[400px] h-[400px] bg-purple-500/5 rounded-full blur-3xl -z-10" />

      <div className="w-full max-w-3xl space-y-10 text-center">

        {/* Hero */}
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-6 duration-700">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium mb-2">
            <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
            OSINT Intelligence Platform
          </div>
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight leading-tight">
            Investigate anything
            <br />
            <span className="gradient-text">in seconds</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
            Enter a name, email, username, phone, or domain below. HeimDall will automatically gather public intelligence from multiple sources and summarize it for you.
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground animate-in fade-in duration-1000 delay-200">
          <span className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-bold">1</span>
            Choose type
          </span>
          <span className="w-8 h-px bg-border" />
          <span className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-full bg-secondary text-foreground text-xs flex items-center justify-center font-bold">2</span>
            Enter target
          </span>
          <span className="w-8 h-px bg-border" />
          <span className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-full bg-secondary text-foreground text-xs flex items-center justify-center font-bold">3</span>
            Review results
          </span>
        </div>

        {/* Search Form */}
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100">
          {activeCase && (
            <div className="mb-4 inline-flex items-center gap-2 px-3 py-1 rounded bg-blue-900/40 border border-blue-500/30 text-blue-300 text-sm">
              <span className="text-blue-400">📂</span>
              New scan will be linked to case: <strong>{activeCase.name}</strong>
            </div>
          )}
          <form onSubmit={handleSearch} className="glass-card rounded-2xl shadow-2xl glow-blue overflow-visible">

            {/* Type selector row */}
            <div className="p-4 border-b border-border/40">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-3 text-left">
                Step 1 — What are you searching for?
              </p>
              <div className="grid grid-cols-5 gap-2">
                {SEARCH_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => { setSelectedType(t); setQuery(""); }}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-xs font-medium transition-all border ${
                      selectedType.value === t.value
                        ? "bg-primary/20 border-primary/50 text-primary shadow-md"
                        : "border-border/30 text-muted-foreground hover:border-border hover:text-foreground hover:bg-secondary/50"
                    }`}
                  >
                    <span className="text-xl">{t.emoji}</span>
                    <span className="leading-tight text-center">{t.label}</span>
                  </button>
                ))}
              </div>
              {selectedType && (
                <p className="text-xs text-muted-foreground mt-3 text-left flex items-center gap-1.5">
                  <span className="text-blue-400">ℹ️</span>
                  {selectedType.hint}
                </p>
              )}
            </div>

            {/* Input row */}
            <div className="p-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-3 text-left">
                Step 2 — Enter the {selectedType.label}
              </p>
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg select-none pointer-events-none">
                    {selectedType.emoji}
                  </span>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={selectedType.placeholder}
                    className="w-full h-12 pl-12 pr-4 rounded-xl bg-secondary/60 border border-border/60 text-base placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading || !query.trim()}
                  className="h-12 px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 min-w-[140px] justify-center shadow-lg"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                      Starting…
                    </>
                  ) : (
                    <>
                      🚀 Investigate
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Error message */}
          {errorMsg && (
            <div className="mt-3 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
              <span>⚠️</span>
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Capability cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-bottom-2 duration-700 delay-300">
          {CAPABILITY_CARDS.map((card) => (
            <div
              key={card.title}
              className="flex flex-col items-center gap-3 p-5 rounded-xl bg-card/50 border border-border/40 hover:border-primary/30 hover:bg-card transition-all group"
            >
              <span className="text-2xl group-hover:scale-110 transition-transform">{card.emoji}</span>
              <div className="text-center">
                <p className="text-sm font-semibold text-foreground">{card.title}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{card.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Quick-start tip */}
        <p className="text-xs text-muted-foreground animate-in fade-in duration-1000 delay-500">
          💡 <strong>Tip:</strong> All searches are logged for audit purposes. You can review past investigations in <Link href="/dashboard" className="text-primary underline underline-offset-2">History</Link>.
        </p>
      </div>
    </div>
  );
}
