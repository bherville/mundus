import React from "react";
import {
  Layers,
  ShieldCheck,
  Terminal,
  Compass,
  RefreshCw,
  Cpu,
} from "lucide-react";
import { Card } from "./UIComponents";

export const FeaturesGrid: React.FC = () => {
  const features = [
    {
      icon: (
        <RefreshCw
          className="w-6 h-6 text-gold"
          style={{ color: "var(--gold)" }}
        />
      ),
      title: "One-Click Addon Management",
      description:
        "Easily search, install, toggle, update, and remove ESO addons. Keep your setup perfectly synchronized with minimal effort.",
    },
    {
      icon: (
        <Layers
          className="w-6 h-6 text-cyan"
          style={{ color: "var(--cyan)" }}
        />
      ),
      title: "Automated Dependency Resolution",
      description:
        "No more missing libraries. Mundus automatically traces required libraries, identifies duplicates, and resolves them with a single click.",
    },
    {
      icon: (
        <Cpu className="w-6 h-6 text-gold" style={{ color: "var(--gold)" }} />
      ),
      title: "Native Wails & Go Backend",
      description:
        "Enjoy lightning-fast load times and low RAM usage. Wails and Go power a native experience on both Windows and Linux.",
    },
    {
      icon: (
        <Compass
          className="w-6 h-6 text-cyan"
          style={{ color: "var(--cyan)" }}
        />
      ),
      title: "High-Speed Edge CDN",
      description:
        "Mundus connects to our custom-built edge-cached Addons Registry catalog, guaranteeing fast download rates worldwide.",
    },
    {
      icon: (
        <Terminal
          className="w-6 h-6 text-gold"
          style={{ color: "var(--gold)" }}
        />
      ),
      title: "Powerful CLI Utility",
      description:
        "Prefer the terminal? The repository includes a lightweight CLI companion (`mundus-cli`) to manage addons via headless servers or scripting.",
    },
    {
      icon: (
        <ShieldCheck
          className="w-6 h-6 text-cyan"
          style={{ color: "var(--cyan)" }}
        />
      ),
      title: "Backup & Share Profiles",
      description:
        "Back up your installed addons configuration locally, or export them to easily restore your ESO settings on another system.",
    },
  ];

  return (
    <section
      id="features"
      className="w-full py-12 md:py-16 px-4 flex flex-col gap-10"
    >
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto self-center flex flex-col items-center gap-3">
        <h3
          className="text-3xl font-extrabold text-center"
          style={{
            fontFamily: "var(--font-display)",
            color: "var(--text-primary)",
          }}
        >
          Engineered for ESO Players
        </h3>
        <p
          className="text-sm text-secondary text-center"
          style={{ color: "var(--text-secondary)", lineHeight: "1.6" }}
        >
          Avoid heavy, telemetry-filled corporate addon managers. Mundus is
          open-source, advertisement-free, and optimized for speed and
          simplicity.
        </p>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((feature, idx) => (
          <Card
            key={idx}
            interactive
            className="feature-card flex flex-col gap-3"
          >
            <div
              className="p-3 bg-white/5 w-fit rounded-xl"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.03)",
                border: "1px solid rgba(255, 255, 255, 0.05)",
              }}
            >
              {feature.icon}
            </div>
            <h4
              className="text-lg font-bold"
              style={{
                fontFamily: "var(--font-display)",
                color: "var(--text-primary)",
              }}
            >
              {feature.title}
            </h4>
            <p
              className="text-sm text-secondary leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {feature.description}
            </p>
          </Card>
        ))}
      </div>
    </section>
  );
};
