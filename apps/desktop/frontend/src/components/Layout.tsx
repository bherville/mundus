import React from "react";
import { Sidebar } from "./Sidebar";

interface LayoutProps {
  currentView: string;
  onChangeView: (view: string) => void;
  updateCount: number;
  children: React.ReactNode;
}

export function Layout({
  currentView,
  onChangeView,
  updateCount,
  children,
}: LayoutProps) {
  return (
    <div className="flex h-full bg-eso-charcoal text-eso-light overflow-hidden">
      <Sidebar
        currentView={currentView}
        onChangeView={onChangeView}
        updateCount={updateCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-eso-navy/40 to-transparent pointer-events-none" />
        <div
          id="main-scroll-container"
          className="flex-1 overflow-y-auto p-8 relative z-10"
        >
          {children}
        </div>
      </main>
    </div>
  );
}
