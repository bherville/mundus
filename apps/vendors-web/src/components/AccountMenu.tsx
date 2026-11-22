import React, { useState } from "react";
import { LogIn, LogOut, User } from "lucide-react";
import { useMundusAccount } from "@mundus/web-auth";

export const AccountMenu: React.FC = () => {
  const { account, isAuthenticated, isLoading, signInWithProvider, signOut } =
    useMundusAccount();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (isLoading) {
    return (
      <span className="px-3 py-1.5 rounded-xl text-xs text-neutral-400 bg-white/[0.03] border border-white/[0.06]">
        Account...
      </span>
    );
  }

  if (isAuthenticated && account) {
    return (
      <div className="flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-400/15 text-amber-300 border border-amber-400/30"
          data-testid="account-handle-badge"
        >
          <User className="w-3.5 h-3.5" />
          <span>@{account.handle}</span>
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await signOut();
            } finally {
              setBusy(false);
            }
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors disabled:opacity-50"
          aria-label="Sign Out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 transition-colors"
        aria-expanded={menuOpen}
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>Sign In</span>
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-[#141724] border border-white/[0.12] shadow-2xl p-2 z-50 space-y-1">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signInWithProvider("google");
              } finally {
                setBusy(false);
              }
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-neutral-200 hover:bg-white/[0.08] transition-colors disabled:opacity-50"
          >
            Continue with Google
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signInWithProvider("gitlab");
              } finally {
                setBusy(false);
              }
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-neutral-200 hover:bg-white/[0.08] transition-colors disabled:opacity-50"
          >
            Continue with GitLab
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signInWithProvider("microsoft");
              } finally {
                setBusy(false);
              }
            }}
            className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-neutral-200 hover:bg-white/[0.08] transition-colors disabled:opacity-50"
          >
            Continue with Microsoft
          </button>
        </div>
      )}
    </div>
  );
};
