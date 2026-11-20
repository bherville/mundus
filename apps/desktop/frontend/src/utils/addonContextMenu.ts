import {
  AlertTriangle,
  ArrowUpCircle,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  Power,
  RotateCw,
  Send,
  Share2,
  Trash2,
  Unlink,
  User,
} from "lucide-react";
import { domain } from "../../wailsjs/go/models";
import { ContextMenuItem, ContextMenuSection } from "../components/ContextMenu";
import { writeClipboardText } from "./clipboard";
import { toast } from "react-hot-toast";

export interface AddonContextMenuOptions {
  addon: domain.AddonMetadata;
  status: string;
  displayStatus: string;
  folderName: string;
  isEnabled: boolean;
  isToggling?: boolean;
  isInstalling?: boolean;
  socialSharingEnabled: boolean;
  onViewDetails?: () => void;
  onInstall?: () => void;
  onUpdate?: () => void;
  onToggleEnabled?: () => void;
  onResolveConflict?: () => void;
  onOpenFolder?: () => void;
  onViewWebsite?: () => void;
  onViewAuthor?: () => void;
  onShare?: () => void;
  onShareWithUser?: () => void;
  onToggleIgnore?: () => void;
  onUnlink?: () => void;
  onReinstall?: () => void;
  onUninstall?: () => void;
}

export function buildAddonContextMenuSections(
  opts: AddonContextMenuOptions,
): ContextMenuSection[] {
  const {
    addon,
    status,
    displayStatus,
    isEnabled,
    isToggling,
    isInstalling,
    socialSharingEnabled,
  } = opts;

  const isBusy =
    displayStatus === "queued" ||
    displayStatus === "upgrading" ||
    Boolean(isInstalling);

  const isInstalled =
    status !== "available" && status !== "Unmanaged" && status !== "Conflict";

  const primaryItems: ContextMenuItem[] = [];
  if (opts.onViewDetails) {
    primaryItems.push({
      id: "addon-view-details",
      label: "View Details",
      icon: ExternalLink,
      onSelect: opts.onViewDetails,
    });
  }
  if (status === "available" && opts.onInstall) {
    primaryItems.push({
      id: "addon-install",
      label: "Install",
      icon: Download,
      disabled: isBusy,
      onSelect: opts.onInstall,
    });
  }
  if (status === "update_ready" && opts.onUpdate) {
    primaryItems.push({
      id: "addon-update",
      label: "Update",
      icon: ArrowUpCircle,
      disabled: isBusy,
      onSelect: opts.onUpdate,
    });
  }
  if (status !== "available" && opts.onToggleEnabled) {
    primaryItems.push({
      id: "addon-toggle-enabled",
      label: isEnabled ? "Disable Addon" : "Enable Addon",
      icon: Power,
      disabled: isBusy || Boolean(isToggling),
      onSelect: opts.onToggleEnabled,
    });
  }
  if (status === "Conflict" && opts.onResolveConflict) {
    primaryItems.push({
      id: "addon-resolve-conflict",
      label: "Resolve Match",
      icon: AlertTriangle,
      disabled: isBusy,
      onSelect: opts.onResolveConflict,
    });
  }

  const infoItems: ContextMenuItem[] = [];
  if (status !== "available" && opts.onOpenFolder) {
    infoItems.push({
      id: "addon-open-folder",
      label: "Open Local Folder",
      icon: FolderOpen,
      onSelect: opts.onOpenFolder,
    });
  }
  if (
    addon.url &&
    /^https?:\/\//i.test(addon.url) &&
    opts.onViewWebsite
  ) {
    infoItems.push({
      id: "addon-view-website",
      label: "View Website",
      icon: Globe,
      onSelect: opts.onViewWebsite,
    });
  }
  if (addon.author && opts.onViewAuthor) {
    infoItems.push({
      id: "addon-view-author",
      label: "View Author",
      icon: User,
      onSelect: opts.onViewAuthor,
    });
  }
  if (addon.name) {
    infoItems.push({
      id: "addon-copy-name",
      label: "Copy Addon Name",
      icon: Copy,
      onSelect: async () => {
        const ok = await writeClipboardText(addon.name);
        if (ok) {
          toast.success(`Copied "${addon.name}" to clipboard`);
        }
      },
    });
  }

  const managementItems: ContextMenuItem[] = [];
  if (isInstalled && opts.onShare) {
    if (opts.onShareWithUser && socialSharingEnabled) {
      managementItems.push({
        id: "addon-share-submenu",
        label: "Share Addon",
        icon: Share2,
        children: [
          {
            id: "addon-copy-share-link",
            label: "Copy Share Link",
            icon: Copy,
            onSelect: opts.onShare,
          },
          {
            id: "addon-share-with-user",
            label: "Share with User...",
            icon: Send,
            onSelect: opts.onShareWithUser,
          },
        ],
      });
    } else {
      managementItems.push({
        id: "addon-copy-share-link",
        label: "Copy Share Link",
        icon: Share2,
        onSelect: opts.onShare,
      });
    }
  }
  if (isInstalled && opts.onToggleIgnore) {
    managementItems.push({
      id: "addon-toggle-ignore",
      label: addon.ignored ? "Enable Updates" : "Ignore Updates",
      icon: addon.ignored ? Eye : EyeOff,
      onSelect: opts.onToggleIgnore,
    });
  }
  if (isInstalled && opts.onUnlink) {
    managementItems.push({
      id: "addon-unlink",
      label: "Unlink Addon",
      icon: Unlink,
      onSelect: opts.onUnlink,
    });
  }

  const destructiveItems: ContextMenuItem[] = [];
  if (isInstalled && opts.onReinstall) {
    destructiveItems.push({
      id: "addon-reinstall",
      label: "Reinstall...",
      icon: RotateCw,
      disabled: isBusy,
      onSelect: opts.onReinstall,
    });
  }
  if (isInstalled && opts.onUninstall) {
    destructiveItems.push({
      id: "addon-uninstall",
      label: "Uninstall...",
      icon: Trash2,
      danger: true,
      disabled: isBusy,
      onSelect: opts.onUninstall,
    });
  }

  const sections: ContextMenuSection[] = [];
  if (primaryItems.length > 0) {
    sections.push({ id: "addon-primary", items: primaryItems });
  }
  if (infoItems.length > 0) {
    sections.push({ id: "addon-info", items: infoItems });
  }
  if (managementItems.length > 0) {
    sections.push({ id: "addon-management", items: managementItems });
  }
  if (destructiveItems.length > 0) {
    sections.push({ id: "addon-destructive", items: destructiveItems });
  }
  return sections;
}
