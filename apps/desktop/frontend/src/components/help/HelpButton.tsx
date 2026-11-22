import React from "react";
import { HelpCircle } from "lucide-react";
import { useHelpStore } from "../../stores/helpStore";

export interface HelpButtonProps {
  topicId: string; // e.g. "scopes-and-profiles#copy-from"
  label?: string;
  title?: string;
  variant?: "icon" | "pill" | "subtle";
  className?: string;
}

export function HelpButton({
  topicId,
  label,
  title = "Open guide for this topic",
  variant = "icon",
  className = "",
}: HelpButtonProps) {
  const openHelpTopic = useHelpStore((s) => s.openHelpTopic);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    openHelpTopic(topicId);
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleClick}
        title={title}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold border border-eso-charcoal-light/60 transition-colors cursor-pointer shrink-0 ${className}`}
      >
        <HelpCircle className="w-3.5 h-3.5 text-eso-gold" />
        <span>{label || "Help"}</span>
      </button>
    );
  }

  if (variant === "subtle") {
    return (
      <button
        type="button"
        onClick={handleClick}
        title={title}
        className={`p-1 text-eso-stone/70 hover:text-eso-gold transition-colors rounded hover:bg-eso-charcoal/40 cursor-pointer inline-flex items-center justify-center shrink-0 ${className}`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
    );
  }

  // Default "icon" variant
  return (
    <button
      type="button"
      onClick={handleClick}
      title={title}
      className={`p-1.5 rounded-lg text-eso-stone hover:text-eso-gold hover:bg-eso-charcoal/80 transition-colors cursor-pointer inline-flex items-center justify-center shrink-0 border border-transparent hover:border-eso-charcoal ${className}`}
    >
      <HelpCircle className="w-4 h-4" />
      {label && <span className="ml-1.5 text-xs font-medium">{label}</span>}
    </button>
  );
}
