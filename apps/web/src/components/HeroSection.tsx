import React from "react";
import {
  CalendarClock,
  Download,
  Monitor,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";

export const HeroSection: React.FC = () => {
  return (
    <section className="text-center max-w-4xl mx-auto py-12 md:py-20 flex flex-col items-center gap-6 px-4">
      <div className="badge badge-gold gap-2">
        <Sparkles className="w-3.5 h-3.5" />
        <span>Elder Scrolls Online Desktop Client</span>
      </div>

      <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-neutral-100 leading-[1.12]">
        The Elegant <span className="text-amber-400">Elder Scrolls Online</span>
        <br /> Addon Manager
      </h2>

      <p className="text-base md:text-lg max-w-2xl text-neutral-300 leading-relaxed">
        An open-source desktop addon manager built with Go and React. Manage ESO
        addons, resolve dependencies, profile load times, track Weekly Vendor
        Rests, and view your Character Showcase without bloatware.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-4 mt-4">
        <a
          id="hero-download-btn"
          href="https://gitlab.com/bherville/mundus/-/releases"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-sm sm:text-base transition-all shadow-[0_0_25px_rgba(212,175,55,0.35)] no-underline hover:-translate-y-0.5"
        >
          <Download className="w-4 h-4" />
          <span>Download for Windows, macOS &amp; Linux</span>
        </a>
        <a
          id="hero-vendors-btn"
          href="https://apps.bherville.com/mundus/vendors/"
          className="flex items-center gap-2 px-6 py-3.5 rounded-2xl glass hover:bg-white/[0.08] text-neutral-200 font-semibold text-sm sm:text-base transition-all border border-white/[0.12] no-underline hover:-translate-y-0.5"
        >
          <CalendarClock className="w-4 h-4 text-cyan-400" />
          <span>Weekly Vendor Rests</span>
        </a>
        <a
          id="hero-addons-btn"
          href="https://apps.bherville.com/mundus-addons"
          className="flex items-center gap-2 px-6 py-3.5 rounded-2xl glass hover:bg-white/[0.08] text-neutral-200 font-semibold text-sm sm:text-base transition-all border border-white/[0.12] no-underline hover:-translate-y-0.5"
        >
          <Zap className="w-4 h-4 text-amber-400" />
          <span>Addons Catalog</span>
        </a>
      </div>

      <div className="flex flex-wrap justify-center gap-8 mt-8 text-xs sm:text-sm text-neutral-400">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-400" />
          <span>Privacy-First &amp; Open Source</span>
        </div>
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-cyan-400" />
          <span>Native Performance (Wails + Go)</span>
        </div>
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <span>Zero Telemetry or Ads</span>
        </div>
      </div>
    </section>
  );
};
