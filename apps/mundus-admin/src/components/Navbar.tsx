import React, { useState } from "react";
import {
  Shield,
  Users,
  Share2,
  HeartHandshake,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Store,
  Menu,
  X,
  ExternalLink,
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

const ADMIN_TABS: Array<{
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: RefreshCw },
  { id: "users", label: "Users", icon: Users },
  { id: "shares", label: "Shares", icon: Share2 },
  { id: "relationships", label: "Relationships", icon: HeartHandshake },
  { id: "vendors", label: "Vendors", icon: Store },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onLogout,
  onOpenPurgeModal,
}) => {
  const apiUrl = getApiBaseUrl();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (tab: AdminTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  return (
    <header className="glass sticky top-0 z-40 border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3.5 sm:py-4 gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-600/10 border border-amber-400/30 flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.2)] shrink-0">
              <Shield className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg tracking-tight text-neutral-100">
                  MUNDUS
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded font-mono bg-amber-400/15 text-amber-300 border border-amber-400/30 font-semibold tracking-wider">
                  ADMIN
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 hidden sm:block truncate max-w-xs font-mono">
                {apiUrl}
              </p>
            </div>
          </div>

          {/* Desktop Floating Pill Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-white/[0.03] p-1.5 rounded-full border border-white/[0.06]">
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelect(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-amber-400/15 text-amber-400 border border-amber-400/30 shadow-[0_0_15px_rgba(212,175,55,0.18)]"
                      : "text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/mundus/vendors/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-300 hover:text-amber-300 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] rounded-xl transition-colors no-underline"
              title="Open Public Weekly Vendors Page"
            >
              <span>Public Vendors</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              type="button"
              onClick={onOpenPurgeModal}
              title="Purge Database"
              className="px-2.5 py-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Purge DB</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="p-1.5 sm:px-3 sm:py-1.5 text-xs text-neutral-400 hover:text-white hover:bg-white/[0.05] border border-transparent hover:border-white/[0.1] rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden p-2 text-neutral-400 hover:text-white rounded-xl hover:bg-white/[0.06]"
              aria-label="Toggle Admin Navigation"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/[0.08] bg-[#0f111a]/95 backdrop-blur-xl px-4 py-4 space-y-2">
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelect(tab.id)}
                className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-amber-400/15 text-amber-400 border border-amber-400/30"
                    : "text-neutral-300 hover:bg-white/[0.05]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
