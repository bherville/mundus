import React, { useState } from "react";
import { Menu, MenuButton, MenuItems, MenuItem } from "@headlessui/react";
import {
  MoreVertical,
  Trash2,
  RotateCw,
  EyeOff,
  Eye,
  Globe,
  FolderOpen,
  Share2,
  Send,
  ChevronRight,
  Copy,
  Unlink,
} from "lucide-react";
import { PrivacyGate } from "../privacy/PrivacyGate";

export interface ActionMenuProps {
  status: string;
  isIgnored?: boolean;
  onUninstall?: () => void;
  onReinstall?: () => void;
  onToggleIgnore?: () => void;
  onViewWebsite?: () => void;
  onOpenFolder?: () => void;
  onShare?: () => void;
  onShareWithUser?: () => void;
  onUnlink?: () => void;
}

export function ActionMenu({
  status,
  isIgnored,
  onUninstall,
  onReinstall,
  onToggleIgnore,
  onViewWebsite,
  onOpenFolder,
  onShare,
  onShareWithUser,
  onUnlink,
}: ActionMenuProps) {
  const [showShareOptions, setShowShareOptions] = useState(false);

  return (
    <Menu as="div" className="relative inline-block text-left">
      <MenuButton
        onClick={() => setShowShareOptions(false)}
        className="p-2 text-eso-stone hover:text-white hover:bg-eso-charcoal/50 rounded-lg transition-colors outline-none focus:ring-2 focus:ring-eso-gold"
      >
        <MoreVertical className="w-5 h-5" />
      </MenuButton>

      <MenuItems
        transition
        className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl bg-eso-navy border border-eso-charcoal shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50 transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
      >
        <div className="p-1">
          {onOpenFolder && (
            <MenuItem>
              <button
                onClick={onOpenFolder}
                className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
              >
                <FolderOpen className="w-4 h-4" />
                Open Local Folder
              </button>
            </MenuItem>
          )}

          {onViewWebsite && (
            <MenuItem>
              <button
                onClick={onViewWebsite}
                className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
              >
                <Globe className="w-4 h-4" />
                View Website
              </button>
            </MenuItem>
          )}

          {Boolean(onShare && onShareWithUser) ? (
            <div className="py-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowShareOptions(!showShareOptions);
                }}
                className="group flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-eso-gold" />
                  <span>Share Addon</span>
                </div>
                <ChevronRight
                  className={`w-4 h-4 text-eso-stone transition-transform duration-150 ${showShareOptions ? "rotate-90 text-white" : ""}`}
                />
              </button>

              {showShareOptions && (
                <div className="mt-1 ml-4 pl-2 border-l border-eso-charcoal space-y-0.5 animate-fade-in">
                  <MenuItem>
                    {({ close }) => (
                      <button
                        onClick={() => {
                          onShare?.();
                          close();
                        }}
                        className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white text-left"
                      >
                        <Copy className="w-3.5 h-3.5 text-eso-gold" />
                        Copy Share Link
                      </button>
                    )}
                  </MenuItem>
                  <PrivacyGate service="social_sharing">
                    <MenuItem>
                      {({ close }) => (
                        <button
                          onClick={() => {
                            onShareWithUser?.();
                            close();
                          }}
                          className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white text-left"
                        >
                          <Send className="w-3.5 h-3.5 text-eso-gold" />
                          Share with User...
                        </button>
                      )}
                    </MenuItem>
                  </PrivacyGate>
                </div>
              )}
            </div>
          ) : (
            <>
              {onShare && (
                <MenuItem>
                  <button
                    onClick={onShare}
                    className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
                  >
                    <Share2 className="w-4 h-4 text-eso-gold" />
                    Copy Share Link
                  </button>
                </MenuItem>
              )}
              {onShareWithUser && (
                <PrivacyGate service="social_sharing">
                  <MenuItem>
                    <button
                      onClick={onShareWithUser}
                      className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
                    >
                      <Send className="w-4 h-4 text-eso-gold" />
                      Share with User...
                    </button>
                  </MenuItem>
                </PrivacyGate>
              )}
            </>
          )}

          {onToggleIgnore && (
            <MenuItem>
              <button
                onClick={onToggleIgnore}
                className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
              >
                {isIgnored ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
                {isIgnored ? "Enable Updates" : "Ignore Updates"}
              </button>
            </MenuItem>
          )}

          {onUnlink && (
            <MenuItem>
              <button
                onClick={onUnlink}
                className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
              >
                <Unlink className="w-4 h-4 text-eso-gold" />
                Unlink Addon
              </button>
            </MenuItem>
          )}
        </div>

        {(onReinstall || onUninstall) && (
          <div className="p-1 border-t border-eso-charcoal">
            {onReinstall && (
              <MenuItem>
                <button
                  onClick={onReinstall}
                  className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white"
                >
                  <RotateCw className="w-4 h-4" />
                  Reinstall
                </button>
              </MenuItem>
            )}

            {onUninstall && (
              <MenuItem>
                <button
                  onClick={onUninstall}
                  className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-400/10 transition-colors data-[focus]:bg-red-400/10 data-[focus]:text-red-300"
                >
                  <Trash2 className="w-4 h-4" />
                  Uninstall
                </button>
              </MenuItem>
            )}
          </div>
        )}
      </MenuItems>
    </Menu>
  );
}
