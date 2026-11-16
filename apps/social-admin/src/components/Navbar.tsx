import React from "react";
import {
  Shield,
  Users,
  Share2,
  HeartHandshake,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Store,
} from "lucide-react";
import { getApiBaseUrl } from "../api";

export type AdminTab =
  | "dashboard"
  | "users"
  | "shares"
  | "relationships"
  | "vendors";

interface NavbarProps {
  currentTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
  onOpenPurgeModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onLogout,
  onOpenPurgeModal,
}) => {
  const apiUrl = getApiBaseUrl();

  return (
    <header className="border-b border-white/10 bg-[#090a0f]/80 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500/20 to-amber-600/40 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10">
              <Shield className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <span className="font-semibold text-lg tracking-tight text-white flex items-center gap-2">
                Mundus{" "}
                <span className="text-amber-400 font-medium text-xs px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/20">
                  Admin
                </span>
              </span>
              <p className="text-[11px] text-gray-400 hidden sm:block truncate max-w-xs">
                {apiUrl}
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => onSelectTab("dashboard")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                currentTab === "dashboard"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <RefreshCw className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => onSelectTab("users")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                currentTab === "users"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Users</span>
            </button>

            <button
              onClick={() => onSelectTab("shares")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                currentTab === "shares"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <Share2 className="w-4 h-4" />
              <span>Shares</span>
            </button>

            <button
              onClick={() => onSelectTab("relationships")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                currentTab === "relationships"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <HeartHandshake className="w-4 h-4" />
              <span className="hidden sm:inline">Relationships</span>
            </button>

            <button
              onClick={() => onSelectTab("vendors")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                currentTab === "vendors"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Vendors</span>
            </button>
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenPurgeModal}
              title="Purge Database"
              className="px-2.5 py-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg flex items-center gap-1 transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Purge DB</span>
            </button>

            <button
              onClick={onLogout}
              className="p-1.5 sm:px-3 sm:py-1.5 text-xs text-gray-400 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/10 rounded-lg flex items-center gap-1.5 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
