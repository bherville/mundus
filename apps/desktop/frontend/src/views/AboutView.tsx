import { useState, useEffect } from "react";
import { ExternalLink, RefreshCw, Download, Sparkles, BookOpen, MessageSquarePlus } from "lucide-react";
import { SiGitlab } from "@icons-pack/react-simple-icons";
import {
  BrowserOpenURL,
  EventsOn,
  EventsOff,
} from "../../wailsjs/runtime/runtime";
import {
  GetVersion,
  QueueAppUpdateCheck,
  ApplyAppUpdate,
} from "../../wailsjs/go/main/App";
import { toast } from "react-hot-toast";
import { UpdateInfo } from "../components/UpdateBanner";
import { ChangelogModal } from "../components/ChangelogModal";
import { WhatsNewModal } from "../components/WhatsNewModal";
import { useTranslation } from "react-i18next";

export function AboutView() {
  const [version, setVersion] = useState<string>("...");
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    GetVersion()
      .then((v: string) => setVersion(v))
      .catch(() => setVersion("unknown"));

    EventsOn("app-update-found", (info: any) => {
      setUpdateInfo(info);
      setIsCheckingUpdate(false);
      toast.success(t("toast.updateAvailable", { version: info.version }), {
        id: "app-update",
      });
    });

    EventsOn("app-update-not-found", () => {
      setUpdateInfo(null);
      setIsCheckingUpdate(false);
      toast.success(t("toast.upToDate"), { id: "app-update" });
    });

    return () => {
      EventsOff("app-update-found");
      EventsOff("app-update-not-found");
    };
  }, [t]);

  const openRepo = () => {
    BrowserOpenURL("https://gitlab.com/bherville/mundus");
  };

  const handleCheckUpdate = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    toast(t("toast.checkingUpdates"), { icon: "🔍", id: "app-update" });
    try {
      await QueueAppUpdateCheck();
    } catch (e: any) {
      toast.error(t("toast.failedQueue") + e, { id: "app-update" });
      setIsCheckingUpdate(false);
    }
  };

  const handleApplyUpdate = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    toast(t("toast.applyingUpdate"), { icon: "⚙️", duration: 5000 });
    try {
      await ApplyAppUpdate(updateInfo as any);
    } catch (e: any) {
      toast.error(t("toast.failedApply") + e);
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto space-y-8 animate-in fade-in zoom-in duration-300">
      <div className="flex flex-col items-center space-y-4">
        <div className="w-32 h-32 bg-eso-charcoal rounded-full flex items-center justify-center border-4 border-eso-gold shadow-lg shadow-eso-gold/20 overflow-hidden relative group">
          <img
            src="/appicon.png"
            alt="Mundus Logo"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            onError={(e) => {
              // Fallback to text if image fails to load
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <span className="absolute text-5xl font-display text-eso-gold opacity-0 group-hover:opacity-0 transition-opacity">
            M
          </span>
        </div>
        <h1 className="text-5xl font-display text-eso-gold tracking-widest uppercase">
          Mundus
        </h1>
        <p className="text-xl text-eso-stone font-medium">v{version}</p>
      </div>

      <div className="bg-eso-navy/80 p-8 rounded-xl border border-eso-charcoal w-full shadow-2xl backdrop-blur-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-eso-gold to-transparent opacity-50" />

        <div className="space-y-6 text-center">
          <p className="text-lg text-eso-light leading-relaxed">
            {t("about.description")}
          </p>

          <div className="bg-eso-charcoal/30 rounded-lg p-4 border border-eso-charcoal mx-auto max-w-md">
            {updateInfo ? (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-eso-gold">
                  <Download className="w-5 h-5" />
                  <span className="font-bold">
                    {t("about.updateAvailable", {
                      version: updateInfo.version,
                    })}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsChangelogOpen(true)}
                    className="flex-1 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors border border-eso-stone/30 hover:border-eso-gold/50"
                  >
                    {t("about.viewChangelog")}
                  </button>
                  <button
                    onClick={handleApplyUpdate}
                    disabled={isUpdating}
                    className="flex-1 flex justify-center items-center gap-2 px-4 py-2 bg-eso-gold text-eso-charcoal font-bold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50"
                  >
                    {isUpdating
                      ? t("about.installing")
                      : t("about.installUpdate")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleCheckUpdate}
                disabled={isCheckingUpdate}
                className="w-full flex justify-center items-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors border border-eso-stone/30 hover:border-eso-gold/50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isCheckingUpdate ? "animate-spin" : ""}`}
                />
                {isCheckingUpdate
                  ? t("about.checking")
                  : t("about.checkUpdate")}
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 border-t border-eso-charcoal/50">
            <button
              onClick={() => setIsWhatsNewOpen(true)}
              className="flex items-center gap-2 px-6 py-3 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-eso-gold/10 group"
            >
              <Sparkles className="w-5 h-5 text-eso-gold group-hover:scale-110 transition-transform" />
              <span>{t("whatsNew.title", "What's New in Mundus")}</span>
            </button>
            <button
              onClick={() => {
                window.location.hash = "#/help";
              }}
              className="flex items-center gap-2 px-6 py-3 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-eso-gold/10 group cursor-pointer"
            >
              <BookOpen className="w-5 h-5 text-eso-gold" />
              <span>User Guides</span>
            </button>
            <button
              onClick={() => {
                window.location.hash = "#/feedback";
              }}
              className="flex items-center gap-2 px-6 py-3 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-eso-gold/10 group cursor-pointer"
            >
              <MessageSquarePlus className="w-5 h-5 text-eso-gold" />
              <span>Submit Feedback</span>
            </button>
            <button
              onClick={openRepo}
              className="flex items-center gap-2 px-6 py-3 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-eso-gold/10 group"
            >
              <SiGitlab className="w-5 h-5 group-hover:text-eso-gold transition-colors" />
              <span>{t("about.gitlab")}</span>
              <ExternalLink className="w-4 h-4 ml-2 opacity-50" />
            </button>
          </div>
        </div>
      </div>

      <div className="text-center space-y-2 mt-8">
        <p className="text-eso-stone text-sm">
          {t("about.copyright", { year: new Date().getFullYear() })}
        </p>
        <p className="text-eso-stone/60 text-xs">{t("about.disclaimer")}</p>
      </div>

      <WhatsNewModal
        isOpen={isWhatsNewOpen}
        version={version}
        onClose={() => setIsWhatsNewOpen(false)}
      />

      {updateInfo && (
        <ChangelogModal
          isOpen={isChangelogOpen}
          version={updateInfo.version}
          releaseNotes={updateInfo.release_notes}
          onClose={() => setIsChangelogOpen(false)}
        />
      )}
    </div>
  );
}
