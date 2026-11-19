import React from "react";
import {
  Layers,
  ShieldCheck,
  Terminal,
  CalendarClock,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { Card } from "./UIComponents";

export const FeaturesGrid: React.FC = () => {
  const features = [
    {
      icon: <RefreshCw className="w-6 h-6 text-amber-400" />,
      title: "One-Click Addon Management",
      description:
        "Search, install, toggle, update, and remove ESO addons with automated dependency resolution and zero clutter.",
    },
    {
      icon: <CalendarClock className="w-6 h-6 text-cyan-400" />,
      title: "Weekly Vendor Rests Tracker",
      description:
        "Track The Golden, Dalvin Lindres, Luxury Furnisher, Filer Ool, Tel Var Merchant, and Chronicler Firandil with owned-item detection and debuts.",
    },
    {
      icon: <UserCheck className="w-6 h-6 text-amber-400" />,
      title: "Character Showcase & Portraits",
      description:
        "Inspect character attributes, gear paper-dolls, and active cosmetics out of game with layered screenshots and race/class portraits.",
    },
    {
      icon: <Layers className="w-6 h-6 text-cyan-400" />,
      title: "Load Profiling & Conflict Matrix",
      description:
        "Pair with Mundus Profiler and Inspector to pinpoint slow addon boot times and UI hook conflicts before they break gameplay.",
    },
    {
      icon: <Terminal className="w-6 h-6 text-amber-400" />,
      title: "Full CLI Parity (mundus-cli)",
      description:
        "Manage addons, backups, profiles, social shares, and weekly vendor watchlists directly from your terminal.",
    },
    {
      icon: <ShieldCheck className="w-6 h-6 text-cyan-400" />,
      title: "Defense-in-Depth Privacy",
      description:
        "Every external service is individually gated at the HTTP transport level with full visibility and one-click opt-out.",
    },
  ];

  return (
    <section
      id="features"
      className="w-full py-12 md:py-16 px-4 flex flex-col gap-10"
    >
      <div className="text-center max-w-2xl mx-auto self-center flex flex-col items-center gap-3">
        <span className="text-xs uppercase font-mono tracking-widest text-amber-400 font-semibold">
          Core Capabilities
        </span>
        <h3 className="text-3xl sm:text-4xl font-extrabold text-neutral-100 text-center">
          Engineered for ESO Players
        </h3>
        <p className="text-sm sm:text-base text-neutral-400 text-center leading-relaxed">
          Open-source, privacy-respecting, and crafted for speed across Windows
          and Linux.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((feature, idx) => (
          <Card
            key={idx}
            interactive
            className="rounded-3xl p-7 sm:p-8 flex flex-col gap-3"
          >
            <div className="p-3 bg-white/[0.04] border border-white/[0.08] w-fit rounded-xl">
              {feature.icon}
            </div>
            <h4 className="text-lg font-bold text-neutral-100">
              {feature.title}
            </h4>
            <p className="text-sm text-neutral-400 leading-relaxed">
              {feature.description}
            </p>
          </Card>
        ))}
      </div>
    </section>
  );
};
