import React from "react";
import { X } from "lucide-react";
import { getTagBadgeStyle, parseTag } from "./tagUtils";

interface TagPillProps {
  tag: string;
  variant?: "user" | "source";
  size?: "xs" | "sm";
  onRemove?: (tag: string) => void;
  onClick?: (tag: string) => void;
  title?: string;
  className?: string;
}

export const TagPill: React.FC<TagPillProps> = ({
  tag,
  variant = "user",
  size = "sm",
  onRemove,
  onClick,
  title,
  className = "",
}) => {
  const { namespace, value } = parseTag(tag);
  const styleClass = getTagBadgeStyle(tag, variant);
  const sizeClass =
    size === "xs"
      ? "px-1.5 py-0.5 text-[10px] gap-1"
      : "px-2 py-0.5 text-[11px] gap-1";

  const labelContent = (
    <>
      {namespace ? (
        <span className="inline-flex items-baseline">
          <span className="opacity-70 font-normal">{namespace}:</span>
          <span className="font-semibold">{value}</span>
        </span>
      ) : (
        <span className="font-semibold">{value}</span>
      )}
    </>
  );

  return (
    <span
      title={
        title ||
        (variant === "source" ? `${tag} (from addon metadata)` : tag)
      }
      className={`inline-flex items-center rounded border leading-tight select-none ${sizeClass} ${styleClass} ${className}`}
    >
      {onClick ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClick(tag);
          }}
          className="inline-flex items-center hover:underline cursor-pointer focus:outline-none"
        >
          {labelContent}
        </button>
      ) : (
        labelContent
      )}
      {onRemove && variant === "user" && (
        <button
          type="button"
          aria-label={`Remove tag ${tag}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(tag);
          }}
          className="ml-0.5 rounded-sm p-0.5 opacity-70 hover:opacity-100 hover:bg-white/10 transition-opacity cursor-pointer focus:outline-none"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );
};
