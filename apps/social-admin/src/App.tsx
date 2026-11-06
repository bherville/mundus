import React, { useState } from "react";
import { Navbar } from "./components/Navbar";
import { AdminLogin } from "./components/AdminLogin";
import { DashboardView } from "./components/DashboardView";
import { UsersView } from "./components/UsersView";
import { SharesView } from "./components/SharesView";
import { RelationshipsView } from "./components/RelationshipsView";
import { MaintenanceModal } from "./components/MaintenanceModal";
import { getStoredToken, setStoredToken } from "./api";

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(getStoredToken());
  });

  const [currentTab, setCurrentTab] = useState<
    "dashboard" | "users" | "shares" | "relationships"
  >("dashboard");
  const [purgeModalOpen, setPurgeModalOpen] = useState(false);

  const handleLogout = () => {
    setStoredToken("");
    setIsAuthenticated(false);
  };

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
            onOpenPurgeModal={() => setPurgeModalOpen(true)}
          />
        )}
        {currentTab === "users" && <UsersView />}
        {currentTab === "shares" && <SharesView />}
        {currentTab === "relationships" && <RelationshipsView />}
      </main>

      <footer className="border-t border-white/5 py-4 text-center text-xs text-gray-500 bg-[#090a0f]">
        <p>
          Mundus Social Administration &bull; Cloudflare D1 &bull;
          apps.bherville.com/mundus/admin
        </p>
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
