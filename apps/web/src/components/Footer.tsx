import React from "react";

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="glass mt-auto border-t border-white/[0.05] py-8"
      style={{ borderColor: "rgba(255, 255, 255, 0.05)" }}
    >
      <div className="site-container flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-secondary">
        <div>
          <p style={{ color: "var(--text-secondary)" }}>
            &copy; {currentYear} Mundus. Released under the MIT License.
          </p>
          <p className="mt-1" style={{ color: "var(--text-muted)" }}>
            Elder Scrolls Online is a registered trademark of ZeniMax Media Inc.
            Mundus is not affiliated with Zenimax or Bethesda.
          </p>
        </div>

        <div className="flex items-center gap-6">
          <a
            href="https://gitlab.com/bherville/mundus"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gold transition font-medium"
            style={{ color: "var(--text-secondary)", textDecoration: "none" }}
          >
            GitLab
          </a>
          <a
            href="https://apps.bherville.com/mundus-addons"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gold transition font-medium"
            style={{ color: "var(--text-secondary)", textDecoration: "none" }}
          >
            Addons Registry
          </a>
        </div>
      </div>
    </footer>
  );
};
