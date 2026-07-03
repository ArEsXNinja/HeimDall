"use client";

import { useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function BulkUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post("http://localhost:8000/api/v1/bulk/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      // Redirect to the newly created master case
      router.push(`/cases/${res.data.case_id}`);
    } catch (error) {
      const err = error as { response?: { data?: { detail?: string } } };
      setError(err.response?.data?.detail || "An error occurred during upload.");
      setIsUploading(false);
    }
  };

  return (
    <div className="flex-1 p-6 md:p-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-2xl glass-card rounded-2xl p-8 shadow-xl relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute -top-32 -right-32 w-64 h-64 bg-blue-500/10 blur-[100px] rounded-full" />
        <div className="absolute -bottom-32 -left-32 w-64 h-64 bg-purple-500/10 blur-[100px] rounded-full" />
        
        <div className="relative z-10 text-center space-y-6">
          <div className="space-y-2">
            <span className="text-5xl block mb-4">🗃️</span>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Bulk Investigation Upload</h1>
            <p className="text-muted-foreground text-sm">
              Upload a CSV file containing targets. The system will automatically spawn an investigation for each row and group them into a single Case.
            </p>
          </div>

          <div className="glass-card rounded-xl p-6 border-dashed border-2 border-border/50 hover:border-primary/50 transition-colors group relative cursor-pointer flex flex-col items-center justify-center h-48">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            {file ? (
              <div className="flex flex-col items-center gap-2">
                <span className="text-3xl">📄</span>
                <p className="font-semibold text-primary">{file.name}</p>
                <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(2)} KB</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground group-hover:text-foreground transition-colors">
                <span className="text-3xl block mb-1 text-primary/70">📁</span>
                <p className="font-semibold">Click or drag a CSV file here</p>
                <p className="text-xs">Required CSV columns: <code className="bg-secondary px-1 rounded">target, type</code></p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-4 justify-center pt-4">
            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || isUploading}
              className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2 glow-blue"
            >
              {isUploading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Uploading...
                </>
              ) : (
                "🚀 Start Bulk Scan"
              )}
            </button>
            <Link
              href="/dashboard"
              className="px-6 py-3 rounded-xl bg-secondary text-foreground font-semibold text-sm hover:bg-secondary/80 transition-all"
            >
              Cancel
            </Link>
          </div>
        </div>
      </div>
      
      <div className="mt-8 text-center text-xs text-muted-foreground max-w-md">
        Example CSV format:
        <pre className="mt-2 text-left bg-card p-3 rounded-lg border border-border/40 font-mono text-gray-300">
target,type<br/>
example.com,domain<br/>
johndoe@email.com,email<br/>
username123,username
        </pre>
      </div>
    </div>
  );
}
