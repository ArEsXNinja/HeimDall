'use client';

import { useEffect, useState } from 'react';
import { useCaseStore } from '@/store/caseStore';
import { FolderOpen, Plus, Tag, Archive, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function CaseSidebar() {
    const { cases, activeCaseId, setActiveCaseId, fetchCases, createCase } = useCaseStore();
    const [isCreating, setIsCreating] = useState(false);
    const [newCaseName, setNewCaseName] = useState('');
    const [filterQuery, setFilterQuery] = useState('');
    const router = useRouter();

    useEffect(() => {
        fetchCases().catch(() => {
            // Silently handle — sidebar is in root layout, backend may not be running yet
        });
    }, [fetchCases]);

    const handleCreate = async () => {
        if (!newCaseName.trim()) return;
        await createCase({ name: newCaseName });
        setNewCaseName('');
        setIsCreating(false);
    };

    const filteredCases = cases.filter(c => 
        c.name.toLowerCase().includes(filterQuery.toLowerCase()) || 
        c.tags.some(t => t.toLowerCase().includes(filterQuery.toLowerCase()))
    );

    return (
        <div className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col h-screen text-gray-300">
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                    <FolderOpen size={18} className="text-blue-400" />
                    Cases
                </h2>
                <button 
                    onClick={() => setIsCreating(!isCreating)}
                    className="p-1 hover:bg-gray-800 rounded text-gray-400 hover:text-white transition"
                >
                    <Plus size={18} />
                </button>
            </div>

            {isCreating && (
                <div className="p-4 border-b border-gray-800 bg-gray-800/50">
                    <input 
                        type="text"
                        autoFocus
                        value={newCaseName}
                        onChange={(e) => setNewCaseName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                        placeholder="New Case Name..."
                        className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1 text-sm focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex gap-2 mt-2">
                        <button onClick={handleCreate} className="text-xs bg-blue-600 hover:bg-blue-500 text-white px-2 py-1 rounded">Create</button>
                        <button onClick={() => setIsCreating(false)} className="text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded">Cancel</button>
                    </div>
                </div>
            )}

            <div className="p-3 border-b border-gray-800">
                <div className="relative">
                    <Search size={14} className="absolute left-2 top-2 text-gray-500" />
                    <input 
                        type="text"
                        placeholder="Search cases..."
                        value={filterQuery}
                        onChange={(e) => setFilterQuery(e.target.value)}
                        className="w-full bg-gray-800 border-none rounded pl-8 pr-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {filteredCases.map(c => (
                    <div 
                        key={c.id} 
                        onClick={() => {
                            setActiveCaseId(c.id);
                            router.push(`/cases/${c.id}`);
                        }}
                        className={`p-2 rounded cursor-pointer transition flex items-center justify-between group ${activeCaseId === c.id ? 'bg-blue-900/30 border border-blue-800/50' : 'hover:bg-gray-800 border border-transparent'}`}
                    >
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate group-hover:text-white transition">{c.name}</div>
                            {c.tags.length > 0 && (
                                <div className="flex gap-1 mt-1 overflow-x-hidden">
                                    {c.tags.slice(0, 2).map(tag => (
                                        <span key={tag} className="text-[10px] bg-gray-800 px-1 rounded flex items-center gap-1 border border-gray-700">
                                            <Tag size={8} /> {tag}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                        {c.status === 'archived' && <Archive size={14} className="text-gray-500 ml-2 flex-shrink-0" />}
                    </div>
                ))}
                {filteredCases.length === 0 && (
                    <div className="text-center text-sm text-gray-500 p-4">No cases found</div>
                )}
            </div>
        </div>
    );
}
