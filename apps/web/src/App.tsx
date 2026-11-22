import React from "react";
import { MundusAccountProvider } from "@mundus/web-auth";
import { Navbar } from "./components/Navbar";
import { HeroSection } from "./components/HeroSection";
import { FeaturesGrid } from "./components/FeaturesGrid";
import { Footer } from "./components/Footer";
import { Button } from "./components/UIComponents";
import { Download } from "lucide-react";

const App: React.FC = () => {
  return (
    <MundusAccountProvider>
      <div className="flex flex-col min-h-screen">
        {/* Header */}
        <Navbar />

        {/* Main Content */}
        <main className="site-container flex-grow py-8 md:py-12 flex flex-col items-center gap-12 md:gap-16">
          {/* Hero Banner */}
          <HeroSection />

          {/* Features List */}
          <FeaturesGrid />

          {/* CTA Banner Section */}
          <section
            className="glass rounded-3xl p-8 md:p-12 text-center flex flex-col items-center gap-5 border max-w-4xl w-full my-6"
            style={{
              borderColor: "var(--border-card)",
              backgroundImage:
                "linear-gradient(135deg, rgba(212,175,55,0.03) 0%, rgba(6,182,212,0.02) 100%)",
            }}
          >
            <h3
              className="text-2xl md:text-3xl font-extrabold"
              style={{
                fontFamily: "var(--font-display)",
                color: "var(--text-primary)",
              }}
            >
              Ready to Streamline Your Addons?
            </h3>
            <p
              className="text-sm text-secondary max-w-xl leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Download Mundus now and spend less time troubleshooting your addon
              installation and more time exploring Tamriel.
            </p>
            <a
              id="cta-download-btn"
              href="https://gitlab.com/bherville/mundus/-/releases"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: "none", marginTop: "0.5rem" }}
            >
              <Button variant="primary" size="lg" className="gap-2">
                <Download className="w-5 h-5" />
                <span>Get Mundus Addon Manager</span>
              </Button>
            </a>
          </section>
        </main>

        {/* Footer */}
        <Footer />
      </div>
    </MundusAccountProvider>
  );
};

export default App;
