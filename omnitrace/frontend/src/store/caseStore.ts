import { create } from 'zustand';

export interface Case {
    id: string;
    name: string;
    description: string | null;
    tags: string[];
    status: 'active' | 'archived';
    created_at: string;
    updated_at: string;
}

interface CaseState {
    cases: Case[];
    activeCaseId: string | null;
    isLoading: boolean;
    error: string | null;
    fetchCases: () => Promise<void>;
    setActiveCaseId: (id: string | null) => void;
    createCase: (data: { name: string; description?: string; tags?: string[] }) => Promise<void>;
    updateCase: (id: string, data: Partial<Case>) => Promise<void>;
}

export const useCaseStore = create<CaseState>((set) => ({
    cases: [],
    activeCaseId: null,
    isLoading: false,
    error: null,
    
    setActiveCaseId: (id) => set({ activeCaseId: id }),

    fetchCases: async () => {
        set({ isLoading: true, error: null });
        try {
            const res = await fetch('http://localhost:8000/api/v1/cases');
            if (!res.ok) throw new Error('Failed to fetch cases');
            const data = await res.json();
            set({ cases: data, isLoading: false });
        } catch (error) {
            const err = error as Error;
            set({ error: err.message, isLoading: false });
        }
    },

    createCase: async (data) => {
        set({ isLoading: true, error: null });
        try {
            const res = await fetch('http://localhost:8000/api/v1/cases/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (!res.ok) throw new Error('Failed to create case');
            const newCase = await res.json();
            set((state) => ({ cases: [newCase, ...state.cases], isLoading: false, activeCaseId: newCase.id }));
        } catch (error) {
            const err = error as Error;
            set({ error: err.message, isLoading: false });
        }
    },

    updateCase: async (id, data) => {
        set({ isLoading: true, error: null });
        try {
            const res = await fetch(`http://localhost:8000/api/v1/cases/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (!res.ok) throw new Error('Failed to update case');
            const updatedCase = await res.json();
            set((state) => ({
                cases: state.cases.map(c => c.id === id ? updatedCase : c),
                isLoading: false
            }));
        } catch (error) {
            const err = error as Error;
            set({ error: err.message, isLoading: false });
        }
    }
}));
