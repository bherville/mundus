import React from "react";
import { Layers, GitFork, ShieldCheck } from "lucide-react";

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="glass mt-auto border-t border-white/[0.08] py-14 md:py-20">
      <div className="site-container">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 md:gap-14 mb-12">
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-400/30 flex items-center justify-center">
                <Layers className="w-4 h-4 text-amber-400" />
              </div>
              <span className="font-extrabold text-neutral-100 tracking-tight text-base">
                BHERVILLE APPS
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
              Hub for open-source gaming tools, diagnostic addons, and cloud
              infrastructure modules.
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-neutral-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Direct CDN &amp; Verified Releases</span>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300 font-mono">
              Mundus
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-400 list-none p-0">
              <li>
                <a
                  href="https://apps.bherville.com/mundus"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Overview &amp; Features
                </a>
              </li>
              <li>
                <a
                  href="https://apps.bherville.com/mundus/vendors/"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Weekly Vendor Rests
                </a>
              </li>
              <li>
                <a
                  href="https://gitlab.com/bherville/mundus/-/releases"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Download Manager
                </a>
              </li>
              <li>
                <a
                  href="https://apps.bherville.com/mundus/privacy"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="https://apps.bherville.com/mundus/terms"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300 font-mono">
              Mundus Addons
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-400 list-none p-0">
              <li>
                <a
                  href="https://apps.bherville.com/mundus-addons"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Addons Registry
                </a>
              </li>
              <li>
                <a
                  href="https://gitlab.com/bherville/mundus-addons"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Addons Repository
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300 font-mono">
              Pelican Plugins
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-400 list-none p-0">
              <li>
                <a
                  href="https://apps.bherville.com/pelican-plugins"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Plugins Catalog
                </a>
              </li>
              <li>
                <a
                  href="https://gitlab.com/bherville/apps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  GitLab Group
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <p>
            &copy; {currentYear} bherville. Elder Scrolls Online is a registered
            trademark of ZeniMax Media Inc.
          </p>
          <div className="flex items-center gap-6">
            <a
              href="https://apps.bherville.com/mundus/privacy"
              className="hover:text-amber-400 transition-colors no-underline text-inherit"
            >
              Privacy Policy
            </a>
            <a
              href="https://apps.bherville.com/mundus/terms"
              className="hover:text-amber-400 transition-colors no-underline text-inherit"
            >
              Terms of Service
            </a>
            <a
              href="https://gitlab.com/bherville/mundus"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-amber-400 transition-colors no-underline text-inherit flex items-center gap-2"
            >
              <GitFork className="w-4 h-4" />
              <span>GitLab bherville/mundus</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
