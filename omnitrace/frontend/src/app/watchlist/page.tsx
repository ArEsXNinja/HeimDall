"use client";

import { useEffect, useState } from "react";
import axios from "axios";

interface Watchlist {
  id: string;
  target: string;
  target_type: string;
  interval: string;
  last_scanned_at: string | null;
  created_at: string;
}

export default function WatchlistPage() {
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [newTarget, setNewTarget] = useState("");
  const [newType, setNewType] = useState("domain");
  const [newInterval, setNewInterval] = useState("DAILY");
  
  useEffect(() => {
    fetchWatchlists();
  }, []);

  const fetchWatchlists = async () => {
    try {
      const res = await axios.get("http://localhost:8000/api/v1/watchlist/");
      setWatchlists(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post("http://localhost:8000/api/v1/watchlist/", {
        target: newTarget,
        target_type: newType,
        interval: newInterval,
      });
      setNewTarget("");
      fetchWatchlists();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await axios.delete(`http://localhost:8000/api/v1/watchlist/${id}`);
      fetchWatchlists();
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="flex-1 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">⏰ Scheduled Monitoring</h1>
          <p className="text-muted-foreground mt-1">
            Automatically scan targets on a schedule and get notified of changes.
          </p>
        </div>

        <form onSubmit={handleAdd} className="glass-card rounded-xl p-6 flex items-end gap-4 shadow-lg">
          <div className="flex-1">
            <label className="block text-sm text-gray-400 mb-1">Target</label>
            <input 
              type="text" 
              required
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2.5 px-4 focus:outline-none focus:border-blue-500 transition"
              placeholder="e.g. example.com"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Type</label>
            <select 
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg py-2.5 px-4 focus:outline-none focus:border-blue-500 transition"
            >
              <option value="domain">Domain</option>
              <option value="person">Person</option>
              <option value="email">Email</option>
              <option value="username">Username</option>
              <option value="ip">IP</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Interval</label>
            <select 
              value={newInterval}
              onChange={(e) => setNewInterval(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg py-2.5 px-4 focus:outline-none focus:border-blue-500 transition"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
            </select>
          </div>
          <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-6 rounded-lg transition h-[46px]">
            Add to Watchlist
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {watchlists.map(wl => (
            <div key={wl.id} className="glass-card rounded-xl p-5 border border-border/40 relative group">
              <button 
                onClick={() => handleDelete(wl.id)}
                className="absolute top-4 right-4 text-gray-500 hover:text-red-500 transition opacity-0 group-hover:opacity-100"
              >
                ✖
              </button>
              <div className="flex items-center gap-2 mb-3">
                 <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-purple-900/30 text-purple-400 border-purple-800/50">
                    {wl.interval}
                 </span>
                 <span className="text-xs text-gray-400 capitalize">{wl.target_type}</span>
              </div>
              <h3 className="font-semibold text-lg truncate mb-1">{wl.target}</h3>
              <p className="text-sm text-gray-500">
                 Last Scanned: {wl.last_scanned_at ? new Date(wl.last_scanned_at).toLocaleDateString() : "Never"}
              </p>
            </div>
          ))}
          {watchlists.length === 0 && !isLoading && (
            <div className="col-span-full p-12 text-center text-gray-500 border border-dashed border-gray-800 rounded-xl">
              No targets are currently being monitored. Add one above!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
