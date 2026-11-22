import React, { useState, useMemo } from "react";
import Fuse from "fuse.js";
import {
  Search,
  Settings,
  Palette,
  FolderOpen,
  Cloud,
  Shield,
  AlertTriangle,
} from "lucide-react";
import { GeneralSettings } from "./settings/GeneralSettings";
import { AppearanceSettings } from "./settings/AppearanceSettings";
import { DirectorySettings } from "./settings/DirectorySettings";
import { AccountCloudSettings } from "./settings/AccountCloudSettings";
import { PrivacySettings } from "./settings/PrivacySettings";
import { AdvancedSettings } from "./settings/AdvancedSettings";
import { useTranslation } from "react-i18next";

interface SettingsViewProps {
  subView?: string;
}

export function SettingsView({ subView }: SettingsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const { t } = useTranslation();

  const navItems = [
    {
      id: "general",
      label: t("settings.general.title"),
      icon: Settings,
      keywords: [
        "automation",
        "updates",
        "minion",
        "migration",
        "prompts",
        "dialogs",
        "never show again",
        "whats new",
        "dashboard",
        "starting page",
        "default page",
        "startup",
        "weekly vendors",
        "resets",
      ],
    },
    {
      id: "appearance",
      label: t("settings.appearance.title"),
      icon: Palette,
      keywords: [
        "theme",
        "dark",
        "light",
        "system",
        "color",
        "language",
        "locale",
      ],
    },
    {
      id: "directories",
      label: t("settings.directories.title"),
      icon: FolderOpen,
      keywords: ["addon", "path", "folder", "savedvariables", "eso"],
    },
    {
      id: "account",
      label: t("settings.accountCloud.navTitle", "Account & Sync"),
      icon: Cloud,
      keywords: [
        "account",
        "login",
        "sign in",
        "google",
        "gitlab",
        "microsoft",
        "handle",
        "identity",
        "backup",
        "cloud",
        "sync",
        "google drive",
        "onedrive",
        "dropbox",
        "azure",
        "s3",
        "encryption",
        "vault",
        "passphrase",
      ],
    },
    {
      id: "privacy",
      label: t("settings.privacy.title"),
      icon: Shield,
      keywords: [
        "privacy",
        "shortener",
        "telemetry",
        "tracking",
        "updates",
        "media",
        "offline",
        "network",
      ],
    },
    {
      id: "advanced",
      label: t("settings.advanced.title"),
      icon: AlertTriangle,
      keywords: ["troubleshooting", "reset", "links", "destructive"],
    },
  ];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return navItems;
    const fuse = new Fuse(navItems, {
      keys: [
        { name: "label", weight: 0.6 },
        { name: "keywords", weight: 0.4 },
      ],
      threshold: 0.4,
    });
    return fuse.search(q).map((res) => res.item);
  }, [searchQuery, navItems]);

  const rawTabId = subView || "general";
  const activeTabId =
    rawTabId === "backups" || rawTabId === "sync" ? "account" : rawTabId;

  const renderContent = () => {
    switch (activeTabId) {
      case "general":
        return <GeneralSettings />;
      case "appearance":
        return <AppearanceSettings />;
      case "directories":
        return <DirectorySettings />;
      case "account":
        return <AccountCloudSettings />;
      case "privacy":
        return <PrivacySettings />;
      case "advanced":
        return <AdvancedSettings />;
      default:
        return <GeneralSettings />;
    }
  };

  const handleNavClick = (id: string) => {
    window.location.hash = `#/settings/${id}`;
  };

  return (
    <div className="max-w-5xl mx-auto h-full flex flex-col">
      <div className="mb-6">
        <h1 className="text-3xl font-display text-eso-light mb-2">
          {t("settings.title")}
        </h1>
        <p className="text-eso-stone">{t("settings.subtitle")}</p>
      </div>

      <div className="flex-1 flex gap-8 min-h-0">
        {/* Left Sidebar Navigation */}
        <div className="w-64 flex-shrink-0 flex flex-col space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-eso-stone" />
            <input
              type="text"
              placeholder={t("settings.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-eso-navy/50 border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-eso-light text-sm focus:outline-none focus:border-eso-gold/50 transition-colors"
            />
          </div>

          <nav className="space-y-1 overflow-y-auto pr-2 pb-8">
            {filteredItems.length === 0 ? (
              <div className="text-eso-stone text-sm px-3 py-2">
                {t("settings.noSettingsFound")}
              </div>
            ) : (
              filteredItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-left ${
                    activeTabId === item.id
                      ? "bg-eso-gold/10 text-eso-gold font-medium"
                      : "text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50"
                  }`}
                >
                  <item.icon
                    className={`w-4 h-4 ${activeTabId === item.id ? "text-eso-gold" : "text-eso-stone"}`}
                  />
                  <span>{item.label}</span>
                </button>
              ))
            )}
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 overflow-y-auto pb-8 pr-4">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
