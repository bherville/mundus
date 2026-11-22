import React, { useState } from "react";
import { Layers, Menu, X, ExternalLink } from "lucide-react";
import { AccountMenu } from "./AccountMenu";

const NAV_LINKS = [
  { label: "Overview", href: "/", active: false },
  { label: "Mundus App", href: "/mundus", active: false },
  { label: "Weekly Vendors", href: "/mundus/vendors/", active: true },
  { label: "Mundus Addons", href: "/mundus-addons", active: false },
  { label: "Pelican Plugins", href: "/pelican-plugins", active: false },
];

export const SiteNavbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="glass sticky top-0 z-50 border-b border-white/[0.08]">
      <div className="site-container flex items-center justify-between py-4 sm:py-5">
        <a
          href="/"
          className="flex items-center gap-3.5 group no-underline text-inherit"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-600/10 border border-amber-400/30 flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.2)] group-hover:border-amber-400/60 transition-all">
            <Layers className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg sm:text-xl tracking-tight text-neutral-100 group-hover:text-amber-400 transition-colors">
                BHERVILLE
              </span>
              <span className="text-xs px-2 py-0.5 rounded font-mono bg-white/[0.08] text-neutral-300 font-semibold tracking-wider">
                APPS
              </span>
            </div>
            <p className="text-[11px] font-medium tracking-wide text-neutral-400">
              apps.bherville.com
            </p>
          </div>
        </a>

        <nav className="hidden lg:flex items-center gap-1.5 bg-white/[0.03] p-1.5 rounded-full border border-white/[0.06]">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all no-underline ${
                link.active
                  ? "bg-amber-400/15 text-amber-400 border border-amber-400/30 shadow-[0_0_15px_rgba(212,175,55,0.18)]"
                  : "text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]"
              }`}
            >
              <span>{link.label}</span>
            </a>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-3">
          <AccountMenu />
          <a
            href="https://gitlab.com/bherville/apps"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs sm:text-sm text-neutral-400 hover:text-amber-400 font-medium transition-colors no-underline px-3.5 py-2 rounded-xl hover:bg-white/[0.04]"
          >
            <span>GitLab</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="lg:hidden p-2 text-neutral-400 hover:text-white rounded-xl hover:bg-white/[0.06] transition-colors"
          aria-label="Toggle Navigation Menu"
        >
          {mobileMenuOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-white/[0.08] bg-[#0f111a]/95 backdrop-blur-xl px-6 py-6 space-y-3">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-colors no-underline ${
                link.active
                  ? "bg-amber-400/15 text-amber-400 border border-amber-400/30"
                  : "text-neutral-300 hover:bg-white/[0.05]"
              }`}
            >
              <span>{link.label}</span>
            </a>
          ))}
          <div className="pt-4 border-t border-white/[0.06] flex flex-col gap-3">
            <div className="flex justify-center">
              <AccountMenu />
            </div>
            <a
              href="https://gitlab.com/bherville/apps"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 text-sm py-2.5 text-neutral-400 hover:text-white no-underline"
            >
              <span>View GitLab Group</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
