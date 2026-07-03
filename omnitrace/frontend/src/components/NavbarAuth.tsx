"use client";

import { useAuthStore } from "@/store/authStore";

export default function NavbarAuth() {
  const { user, openModal, logout } = useAuthStore();

  if (user) {
    return (
      <div className="flex items-center gap-4 ml-2">
        <span className="text-sm font-medium text-blue-400">@{user.username}</span>
        <button onClick={logout} className="text-xs text-gray-500 hover:text-white transition">Logout</button>
      </div>
    );
  }

  return (
    <button 
      onClick={openModal}
      className="ml-2 flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all"
    >
      Sign In
    </button>
  );
}
