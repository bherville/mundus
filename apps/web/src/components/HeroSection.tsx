import React from "react";
import { Download, Monitor, Shield, Zap } from "lucide-react";
import { Button } from "./UIComponents";

export const HeroSection: React.FC = () => {
  return (
    <section className="text-center max-w-4xl mx-auto py-12 md:py-16 flex flex-col items-center gap-6 px-4">
      {/* Badge / Announcement */}
      <div
        className="badge badge-gold px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide uppercase flex items-center gap-1.5"
        style={{
          background: "rgba(212, 175, 55, 0.1)",
          color: "var(--gold)",
          border: "1px solid rgba(212, 175, 55, 0.2)",
        }}
      >
        <Zap className="w-3.5 h-3.5" />
        <span>Version 0.33.3 Available Now</span>
      </div>

      {/* Main Title */}
      <h2
        className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight mt-2"
        style={{
          fontFamily: "var(--font-display)",
          color: "var(--text-primary)",
          lineHeight: "1.15",
        }}
      >
        The Elegant{" "}
        <span style={{ color: "var(--gold)" }}>Elder Scrolls Online</span>
        <br /> Addon Manager
      </h2>

      {/* Subtitle */}
      <p
        className="text-base md:text-lg max-w-2xl text-secondary mt-2"
        style={{ color: "var(--text-secondary)", lineHeight: "1.6" }}
      >
        A modern, fast, cross-platform desktop application built with Go and
        React. Manage your ESO addons, resolve complex dependencies
        automatically, and enjoy automatic backups without the clutter.
      </p>

      {/* Call to Actions */}
      <div className="flex flex-col sm:flex-row items-center gap-4 mt-6">
        <a
          id="hero-download-btn"
          href="https://gitlab.com/bherville/mundus/-/releases"
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: "none" }}
        >
          <Button variant="primary" size="lg" className="gap-2">
            <Download className="w-5 h-5" />
            <span>Download for Windows & Linux</span>
          </Button>
        </a>
        <a
          id="hero-addons-btn"
          href="https://apps.bherville.com/mundus-addons"
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: "none" }}
        >
          <Button variant="glass" size="lg" className="gap-2">
            <Zap className="w-5 h-5" style={{ color: "var(--cyan)" }} />
            <span>Browse Addons Catalog</span>
          </Button>
        </a>
      </div>

      {/* Quick Download Links */}
      <div className="text-xs text-muted mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2">
        <span style={{ color: "var(--text-muted)" }}>Quick Downloads:</span>
        <a
          id="download-win-setup"
          href="https://gitlab.com/bherville/mundus/-/releases"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-gold transition font-medium"
          style={{
            color: "var(--text-secondary)",
            textDecoration: "underline",
          }}
        >
          Windows Setup (EXE)
        </a>
        <span
          className="hidden sm:inline"
          style={{ color: "var(--text-muted)" }}
        >
          |
        </span>
        <a
          id="download-linux-bin"
          href="https://gitlab.com/bherville/mundus/-/releases"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-gold transition font-medium"
          style={{
            color: "var(--text-secondary)",
            textDecoration: "underline",
          }}
        >
          Linux AppImage / Binary
        </a>
      </div>

      {/* Trust Badges */}
      <div className="flex flex-wrap justify-center gap-8 mt-10 md:mt-12 text-sm text-secondary">
        <div className="flex items-center gap-2">
          <Shield
            className="w-4 h-4 text-gold"
            style={{ color: "var(--gold)" }}
          />
          <span>Open Source & Secure</span>
        </div>
        <div className="flex items-center gap-2">
          <Monitor
            className="w-4 h-4 text-cyan"
            style={{ color: "var(--cyan)" }}
          />
          <span>Native Performance (Wails + Go)</span>
        </div>
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-gold" style={{ color: "var(--gold)" }} />
          <span>Zero Bloatware or Ads</span>
        </div>
      </div>
    </section>
  );
};
