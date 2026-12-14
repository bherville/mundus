import React from "react";
import { Layers, GitFork, ShieldCheck } from "lucide-react";

interface SiteFooterProps {
  apiHost: string;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ apiHost }) => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="glass mt-20 md:mt-28 border-t border-white/[0.08] py-14 md:py-20">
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
                  href="/mundus"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Overview &amp; Features
                </a>
              </li>
              <li>
                <a
                  href="/mundus/vendors/"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Weekly Vendor Rests
                </a>
              </li>
              <li>
                <a
                  href="/mundus#downloads"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Download Manager
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/bherville/mundus"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Source Repository
                </a>
              </li>
              <li>
                <a
                  href="/mundus/privacy"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/mundus/terms"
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
                  href="/mundus-addons"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Addons Registry
                </a>
              </li>
              <li>
                <a
                  href="/mundus-addons#diagnostics"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Diagnostics &amp; Profiling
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
                  href="/pelican-plugins"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Plugins Catalog
                </a>
              </li>
              <li>
                <a
                  href="/pelican-plugins#azure-backup"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  Azure Blob Backup
                </a>
              </li>
              <li>
                <a
                  href="/pelican-plugins#xcpng-wings-manager"
                  className="hover:text-amber-400 transition-colors no-underline text-inherit"
                >
                  XCP-ng Wings Manager
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-white/[0.06] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-neutral-400">
          <div className="space-y-1">
            <p>
              &copy; {currentYear} bherville. Released under the MIT License.
            </p>
            <p className="text-neutral-500">
              Weekly vendor data served from{" "}
              <code className="text-amber-300/90 font-mono">{apiHost}</code>{" "}
              &bull; Inventory sourced from{" "}
              <a
                href="https://eso-hub.com/en/weekly-vendors"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 hover:text-cyan-300"
              >
                ESO-Hub
              </a>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="/mundus/privacy"
              className="hover:text-amber-400 transition-colors no-underline text-inherit"
            >
              Privacy Policy
            </a>
            <a
              href="/mundus/terms"
              className="hover:text-amber-400 transition-colors no-underline text-inherit"
            >
              Terms of Service
            </a>
            <a
              href="/mundus#downloads"
              className="text-amber-400 hover:text-amber-300 font-semibold no-underline"
            >
              Get Mundus Desktop &rarr;
            </a>
            <a
              href="https://gitlab.com/bherville/apps"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-amber-400 transition-colors no-underline text-inherit flex items-center gap-2"
            >
              <GitFork className="w-4 h-4" />
              <span>GitLab bherville/apps</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
