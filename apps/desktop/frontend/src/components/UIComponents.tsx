import React from "react";
import { Loader2 } from "lucide-react";

export function LoadingView({ message }: { message?: string }) {
  return (
    <div className="flex flex-col h-full items-center justify-center space-y-4">
      <Loader2 className="w-12 h-12 animate-spin text-eso-gold" />
      {message && <p className="text-eso-stone">{message}</p>}
    </div>
  );
}

export function ErrorBox({
  error,
  prefix,
}: {
  error: string;
  prefix?: string;
}) {
  return (
    <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl">
      {prefix ? `${prefix}: ` : ""}
      {error}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  message,
  iconColorClass = "text-eso-light opacity-20",
  children,
}: {
  icon: any;
  title: string;
  message: string;
  iconColorClass?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-full items-center justify-center text-eso-stone space-y-4">
      <Icon className={`w-24 h-24 ${iconColorClass}`} />
      <h2 className="text-2xl font-display text-eso-light">{title}</h2>
      <p>{message}</p>
      {children}
    </div>
  );
}

interface ToggleSwitchProps {
  isEnabled: boolean;
  isToggling?: boolean;
  onToggle: (e: React.MouseEvent) => void;
  title?: string;
  className?: string;
}

export function ToggleSwitch({
  isEnabled,
  isToggling = false,
  onToggle,
  title,
  className = "",
}: ToggleSwitchProps) {
  return (
    <button
      onClick={onToggle}
      disabled={isToggling}
      title={title || (isEnabled ? "Disable" : "Enable")}
      className={`relative flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isToggling ? "opacity-50 cursor-not-allowed" : ""} ${isEnabled ? "bg-green-500" : "bg-red-500"} ${className}`}
    >
      {isToggling ? (
        <span className="flex items-center justify-center w-full h-full">
          <Loader2 className="w-3 h-3 animate-spin text-white" />
        </span>
      ) : (
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isEnabled ? "translate-x-4" : "translate-x-0"}`}
        />
      )}
    </button>
  );
}

export function ProviderBadge({
  providerName,
  className = "",
}: {
  providerName?: string;
  className?: string;
}) {
  if (!providerName) return null;
  const isMundus = providerName.toLowerCase() === "mundus";
  const label = isMundus
    ? "Mundus"
    : providerName.toLowerCase() === "esoui"
      ? "ESOUI"
      : providerName;

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono tracking-wider uppercase font-semibold ${
        isMundus
          ? "bg-purple-500/10 text-purple-400 border border-purple-500/20"
          : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
      } ${className}`}
    >
      {label}
    </span>
  );
}
