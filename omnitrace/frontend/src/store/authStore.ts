import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface User {
    id: string;
    username: string;
    email: string;
    role: string;
}

interface AuthState {
    token: string | null;
    user: User | null;
    isModalOpen: boolean;
    setToken: (token: string | null) => void;
    setUser: (user: User | null) => void;
    openModal: () => void;
    closeModal: () => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            token: null,
            user: null,
            isModalOpen: false,
            
            setToken: (token) => set({ token }),
            setUser: (user) => set({ user }),
            
            openModal: () => set({ isModalOpen: true }),
            closeModal: () => set({ isModalOpen: false }),
            
            logout: () => set({ token: null, user: null }),
        }),
        {
            name: 'heimdall-auth',
            partialize: (state) => ({ token: state.token, user: state.user }),
        }
    )
);
