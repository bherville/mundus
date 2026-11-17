import React from "react";
import { Github, ExternalLink } from "lucide-react";

export const Navbar: React.FC = () => {
  return (
    <header
      className="glass sticky top-0 z-40 border-b border-white/[0.05]"
      style={{ borderColor: "rgba(255, 255, 255, 0.05)" }}
    >
      <div className="site-container py-4 md:py-5 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3">
          <img
            src="/appicon.png"
            alt="Mundus Logo"
            className="w-8 h-8 md:w-9 md:h-9 object-contain drop-shadow-[0_0_10px_rgba(212,175,55,0.3)]"
          />
          <div>
            <h1
              className="text-xl font-bold tracking-tight"
              style={{
                fontFamily: "var(--font-display)",
                color: "var(--text-primary)",
              }}
            >
              MUNDUS
            </h1>
            <p
              className="text-[10px] tracking-wider uppercase font-semibold"
              style={{ color: "var(--gold)" }}
            >
              ESO Addon Manager
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-8">
          <a
            href="#features"
            className="text-sm text-secondary hover:text-gold transition font-medium"
            style={{ textDecoration: "none", color: "var(--text-secondary)" }}
          >
            Features
          </a>
          <a
            href="https://apps.bherville.com/mundus/vendors/"
            className="text-sm text-secondary hover:text-gold transition font-medium"
            style={{ textDecoration: "none", color: "var(--text-secondary)" }}
          >
            Weekly Vendors
          </a>
          <a
            href="https://apps.bherville.com/mundus-addons"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-secondary hover:text-gold transition font-medium flex items-center gap-1"
            style={{ textDecoration: "none", color: "var(--text-secondary)" }}
          >
            <span>Addons Registry</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </nav>

        {/* Action / Repo Link */}
        <a
          id="navbar-repo-link"
          href="https://gitlab.com/bherville/mundus"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs text-secondary hover:text-gold transition font-medium"
          style={{ textDecoration: "none" }}
        >
          <Github className="w-4 h-4" />
          <span>GitLab Repository</span>
        </a>
      </div>
    </header>
  );
};
