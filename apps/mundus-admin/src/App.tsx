import React, { useState, useEffect } from "react";
import { Navbar, AdminTab } from "./components/Navbar";
import { AdminLogin } from "./components/AdminLogin";
import { DashboardView } from "./components/DashboardView";
import { UsersView } from "./components/UsersView";
import { SharesView } from "./components/SharesView";
import { RelationshipsView } from "./components/RelationshipsView";
import { VendorsView } from "./components/VendorsView";
import { MaintenanceModal } from "./components/MaintenanceModal";
import { getStoredToken, setStoredToken, api } from "./api";

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(getStoredToken());
  });
  const [checkingAuth, setCheckingAuth] = useState<boolean>(!getStoredToken());

  const [currentTab, setCurrentTab] = useState<AdminTab>("dashboard");
  const [purgeModalOpen, setPurgeModalOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      // Probe stats endpoint to check for active Cloudflare Zero Trust session
      api
        .getStats()
        .then(() => {
          setIsAuthenticated(true);
        })
        .catch(() => {
          // Zero Trust assertion not present; fall back to AdminLogin token prompt
        })
        .finally(() => {
          setCheckingAuth(false);
        });
    }
  }, [isAuthenticated]);

  const handleLogout = () => {
    setStoredToken("");
    setIsAuthenticated(false);
    // If running under Cloudflare Access, redirect to logout endpoint to clear CF session
    if (
      typeof window !== "undefined" &&
      window.location.hostname.includes("bherville.com")
    ) {
      window.location.href = "/cdn-cgi/access/logout";
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#090a0f] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-gray-400">
            Verifying Zero Trust authentication...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin onSuccess={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-[#090a0f] text-gray-100 flex flex-col font-sans">
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onLogout={handleLogout}
        onOpenPurgeModal={() => setPurgeModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentTab === "dashboard" && (
          <DashboardView
            onNavigateUsers={() => setCurrentTab("users")}
            onNavigateShares={() => setCurrentTab("shares")}
            onNavigateRelationships={() => setCurrentTab("relationships")}
            onNavigateVendors={() => setCurrentTab("vendors")}
            onOpenPurgeModal={() => setPurgeModalOpen(true)}
          />
        )}
        {currentTab === "users" && <UsersView />}
        {currentTab === "shares" && <SharesView />}
        {currentTab === "relationships" && <RelationshipsView />}
        {currentTab === "vendors" && <VendorsView />}
      </main>

      <footer className="border-t border-white/[0.06] py-5 text-xs text-neutral-500 bg-[#090a0f]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            Mundus Administration &bull; Cloudflare D1 &bull;{" "}
            <span className="font-mono">apps.bherville.com/mundus/admin</span>
          </p>
          <div className="flex items-center gap-4">
            <a href="/" className="hover:text-amber-400 transition-colors">
              Bherville Apps
            </a>
            <a
              href="/mundus"
              className="hover:text-amber-400 transition-colors"
            >
              Mundus App
            </a>
            <a
              href="/mundus/vendors/"
              className="hover:text-amber-400 transition-colors"
            >
              Weekly Vendors
            </a>
          </div>
        </div>
      </footer>

      <MaintenanceModal
        isOpen={purgeModalOpen}
        onClose={() => setPurgeModalOpen(false)}
        onSuccess={() => {
          alert("Database tables have been purged successfully.");
          setCurrentTab("dashboard");
        }}
      />
    </div>
  );
}

export default App;
