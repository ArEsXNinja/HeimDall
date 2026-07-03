'use client';

import { useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { X, Lock, Mail, User as UserIcon } from 'lucide-react';
import axios from 'axios';

export default function AuthModal() {
    const { isModalOpen, closeModal, setToken, setUser } = useAuthStore();
    const [isLogin, setIsLogin] = useState(true);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    if (!isModalOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            if (isLogin) {
                const formData = new URLSearchParams();
                formData.append('username', username);
                formData.append('password', password);

                const res = await axios.post('http://localhost:8000/api/v1/auth/login', formData, {
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
                });
                
                setToken(res.data.access_token);
                // Optional: fetch /api/v1/users/me here to set full user profile
                setUser({ id: 'temp', username, email: '', role: 'ANALYST' });
                closeModal();
            } else {
                const res = await axios.post('http://localhost:8000/api/v1/auth/register', {
                    username,
                    email,
                    password
                });
                
                // Auto login after register
                const formData = new URLSearchParams();
                formData.append('username', username);
                formData.append('password', password);
                const loginRes = await axios.post('http://localhost:8000/api/v1/auth/login', formData);
                
                setToken(loginRes.data.access_token);
                setUser(res.data);
                closeModal();
            }
        } catch (error) {
            const err = error as { response?: { data?: { detail?: string } } };
            setError(err.response?.data?.detail || 'Authentication failed');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl shadow-2xl w-full max-w-md relative">
                <button 
                    onClick={closeModal}
                    className="absolute top-4 right-4 text-gray-500 hover:text-white transition"
                >
                    <X size={20} />
                </button>
                
                <h2 className="text-2xl font-bold text-center mb-6">
                    {isLogin ? 'Welcome Back' : 'Create Account'}
                </h2>

                {error && (
                    <div className="mb-4 p-3 rounded bg-red-900/30 border border-red-500/50 text-red-400 text-sm text-center">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="relative">
                        <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input 
                            type="text" 
                            placeholder="Username" 
                            required
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:border-blue-500 transition"
                        />
                    </div>

                    {!isLogin && (
                        <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                            <input 
                                type="email" 
                                placeholder="Email Address" 
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:border-blue-500 transition"
                            />
                        </div>
                    )}

                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input 
                            type="password" 
                            placeholder="Password" 
                            required
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:border-blue-500 transition"
                        />
                    </div>

                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-50 flex justify-center items-center h-11"
                    >
                        {isLoading ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : (isLogin ? 'Sign In' : 'Register')}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-gray-400">
                    {isLogin ? "Don't have an account? " : "Already have an account? "}
                    <button 
                        onClick={() => { setIsLogin(!isLogin); setError(''); }}
                        className="text-blue-400 hover:text-blue-300 font-medium hover:underline"
                    >
                        {isLogin ? 'Sign up' : 'Log in'}
                    </button>
                </p>
            </div>
        </div>
    );
}
