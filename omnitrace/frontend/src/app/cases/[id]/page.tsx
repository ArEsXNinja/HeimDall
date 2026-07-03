'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Download, FileText } from 'lucide-react';

export default function CaseDashboard() {
    const params = useParams();
    const caseId = params.id as string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [caseDetails, setCaseDetails] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const loadCase = async () => {
            setIsLoading(true);
            try {
                const res = await fetch(`http://localhost:8000/api/v1/cases/${caseId}`);
                if (res.ok) {
                    const data = await res.json();
                    setCaseDetails(data);
                }
            } catch (err) {
                console.error("Failed to load case", err);
            }
            setIsLoading(false);
        };
        loadCase();
    }, [caseId]);

    const handleExportJson = async () => {
        window.open(`http://localhost:8000/api/v1/cases/${caseId}/export/json`, '_blank');
    };

    const handleExportPdf = async () => {
        window.open(`http://localhost:8000/api/v1/cases/${caseId}/export/pdf`, '_blank');
    };

    if (isLoading) return <div className="p-8 text-gray-400">Loading Case...</div>;
    if (!caseDetails) return <div className="p-8 text-red-400">Case not found.</div>;

    return (
        <div className="p-8 max-w-6xl mx-auto w-full">
            <div className="flex items-start justify-between border-b border-gray-800 pb-6 mb-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{caseDetails.name}</h1>
                    <p className="text-gray-400">{caseDetails.description || "No description provided."}</p>
                    <div className="flex gap-2 mt-4">
                        <span className={`px-2 py-1 text-xs font-semibold rounded ${caseDetails.status === 'active' ? 'bg-green-900/50 text-green-400' : 'bg-gray-800 text-gray-400'}`}>
                            {caseDetails.status.toUpperCase()}
                        </span>
                        {caseDetails.tags.map((t: string) => (
                            <span key={t} className="px-2 py-1 text-xs bg-blue-900/30 border border-blue-800/50 rounded text-blue-300">
                                {t}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="flex flex-col gap-2">
                    <button onClick={handleExportJson} className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded transition text-sm">
                        <Download size={16} /> Export JSON
                    </button>
                    <button onClick={handleExportPdf} className="flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 rounded transition text-sm text-blue-100">
                        <FileText size={16} /> Export PDF
                    </button>
                </div>
            </div>

            <h2 className="text-xl font-semibold mb-4">Investigations within this Case ({caseDetails.investigations?.length || 0})</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {caseDetails.investigations?.map((inv: any) => (
                    <a href={`/investigate/${inv.id}`} key={inv.id} className="block group">
                        <div className="bg-gray-900 border border-gray-800 group-hover:border-blue-500/50 rounded-lg p-4 transition h-full flex flex-col">
                            <h3 className="font-bold text-lg mb-1">{inv.title}</h3>
                            <p className="text-sm text-gray-400 mb-2 truncate">Target: {inv.query}</p>
                            <div className="flex justify-between items-center mt-auto pt-4 border-t border-gray-800/50">
                                <span className="text-xs bg-gray-800 px-2 py-1 rounded">{inv.query_type}</span>
                                <span className="text-xs text-gray-500">{new Date(inv.created_at).toLocaleDateString()}</span>
                            </div>
                        </div>
                    </a>
                ))}
                {caseDetails.investigations?.length === 0 && (
                    <div className="col-span-full p-8 text-center text-gray-500 bg-gray-900/50 border border-dashed border-gray-800 rounded-lg">
                        No investigations run yet in this case. Start a new scan and select this case!
                    </div>
                )}
            </div>
        </div>
    );
}
