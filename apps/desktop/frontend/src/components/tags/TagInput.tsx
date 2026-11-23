import React, { useMemo, useRef, useState } from "react";
import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
} from "@headlessui/react";
import { AlertCircle, ChevronDown, Plus, Tag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TagPill } from "./TagPill";
import {
  MAX_TAGS_PER_ENTITY,
  normalizeTagInput,
  normalizeTagsList,
  sortTags,
} from "./tagUtils";

interface TagOption {
  id: string;
  value: string;
  kind: "preset" | "existing" | "create";
}

export interface TagInputProps {
  tags: string[];
  onChange: (nextTags: string[]) => void | Promise<void>;
  presets?: readonly string[];
  existingTags?: string[];
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  ariaLabel?: string;
  maxTags?: number;
  autoFocus?: boolean;
  className?: string;
}

export const TagInput: React.FC<TagInputProps> = ({
  tags,
  onChange,
  presets = [],
  existingTags = [],
  placeholder,
  disabled = false,
  compact = false,
  ariaLabel,
  maxTags = MAX_TAGS_PER_ENTITY,
  autoFocus = false,
  className = "",
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedCurrent = useMemo(() => normalizeTagsList(tags || []), [tags]);
  const currentSet = useMemo(
    () => new Set(normalizedCurrent),
    [normalizedCurrent],
  );

  const options = useMemo<TagOption[]>(() => {
    const trimmed = query.trim().toLowerCase();
    const list: TagOption[] = [];
    const seen = new Set<string>();

    const matchesQuery = (candidate: string) => {
      if (!trimmed) return true;
      const cleanedQuery = trimmed.replace(/\s*:\s*/g, ":");
      return (
        candidate.includes(trimmed) ||
        candidate.includes(cleanedQuery)
      );
    };

    for (const p of presets) {
      const { tag } = normalizeTagInput(p);
      if (!tag || currentSet.has(tag) || seen.has(tag)) continue;
      if (matchesQuery(tag)) {
        seen.add(tag);
        list.push({ id: `preset:${tag}`, value: tag, kind: "preset" });
      }
    }

    for (const ex of existingTags) {
      const { tag } = normalizeTagInput(ex);
      if (!tag || currentSet.has(tag) || seen.has(tag)) continue;
      if (matchesQuery(tag)) {
        seen.add(tag);
        list.push({ id: `existing:${tag}`, value: tag, kind: "existing" });
      }
    }

    if (trimmed) {
      const { tag, error } = normalizeTagInput(query);
      if (!error && tag && !currentSet.has(tag) && !seen.has(tag)) {
        list.unshift({ id: `create:${tag}`, value: tag, kind: "create" });
      }
    }

    return list;
  }, [query, presets, existingTags, currentSet]);

  const commitTag = (rawInput: string) => {
    if (disabled) return;
    const { tag, error } = normalizeTagInput(rawInput);
    if (error || !tag) {
      setValidationError(error || "Invalid tag");
      return;
    }
    if (currentSet.has(tag)) {
      setQuery("");
      setValidationError(null);
      return;
    }
    if (normalizedCurrent.length >= maxTags) {
      setValidationError(
        t("tags.maxLimitReached", {
          defaultValue: "Maximum of {{count}} tags reached",
          count: maxTags,
        }),
      );
      return;
    }

    setValidationError(null);
    setQuery("");
    if (inputRef.current) {
      inputRef.current.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    }
    void onChange(sortTags([...normalizedCurrent, tag]));
  };

  const handleRemove = (tagToRemove: string) => {
    if (disabled) return;
    setValidationError(null);
    void onChange(normalizedCurrent.filter((tag) => tag !== tagToRemove));
  };

  const handleSelectOption = (val: string | null) => {
    if (!val) return;
    commitTag(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === ",") {
      e.preventDefault();
      if (query.trim()) {
        commitTag(query);
      }
      return;
    }

    if (e.key === "Enter") {
      if (!query.trim()) return;
      // Let Combobox handle active option selection via onChange if an option is selected;
      // if user typed a custom tag and no option is highlighted, commit raw query cleanly.
      const hasExactOrCreate = options.length > 0;
      if (!hasExactOrCreate) {
        e.preventDefault();
        e.stopPropagation();
        commitTag(query);
      }
      return;
    }

    if (
      e.key === "Backspace" &&
      query === "" &&
      normalizedCurrent.length > 0 &&
      !disabled
    ) {
      e.preventDefault();
      handleRemove(normalizedCurrent[normalizedCurrent.length - 1]);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <Combobox
        value={null as string | null}
        onChange={handleSelectOption}
        disabled={disabled}
      >
        <div
          className={`flex flex-wrap items-center gap-1.5 rounded-lg bg-eso-navy/80 border transition-colors ${
            validationError
              ? "border-rose-500/70 focus-within:border-rose-400"
              : "border-eso-charcoal focus-within:border-eso-gold/70"
          } ${compact ? "px-2 py-1 min-h-[30px]" : "px-2.5 py-1.5 min-h-[36px]"}`}
        >
          <Tag className="w-3.5 h-3.5 text-eso-gold-dim shrink-0" />
          {normalizedCurrent.map((tag) => (
            <TagPill
              key={tag}
              tag={tag}
              size={compact ? "xs" : "sm"}
              onRemove={disabled ? undefined : handleRemove}
            />
          ))}
          <ComboboxInput
            ref={inputRef}
            autoFocus={autoFocus}
            aria-label={
              ariaLabel ||
              t("tags.inputAriaLabel", { defaultValue: "Add tag" })
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              normalizedCurrent.length === 0
                ? placeholder ||
                  t("tags.placeholder", {
                    defaultValue: "Add tag (e.g. role:tank, essential)...",
                  })
                : t("tags.addMorePlaceholder", { defaultValue: "Add tag..." })
            }
            className="flex-1 min-w-[110px] bg-transparent text-xs text-eso-light placeholder-eso-stone/60 focus:outline-none"
          />
          {!disabled && (
            <ComboboxButton
              aria-label={t("tags.browseSuggestions", {
                defaultValue: "Browse tag suggestions",
              })}
              className="p-0.5 rounded text-eso-stone hover:text-eso-gold transition-colors cursor-pointer focus:outline-none"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </ComboboxButton>
          )}
        </div>

        {options.length > 0 && (
          <ComboboxOptions className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-lg bg-eso-charcoal border border-eso-stone/30 shadow-2xl py-1 text-xs focus:outline-none">
            {options.map((opt) => (
              <ComboboxOption
                key={opt.id}
                value={opt.value}
                className="flex items-center justify-between gap-2 px-3 py-1.5 cursor-pointer text-eso-light data-[focus]:bg-eso-gold/20 data-[focus]:text-eso-gold"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.kind === "create" ? (
                    <>
                      <Plus className="w-3.5 h-3.5 text-eso-gold shrink-0" />
                      <span>
                        {t("tags.createOption", {
                          defaultValue: 'Add "{{tag}}"',
                          tag: opt.value,
                        })}
                      </span>
                    </>
                  ) : (
                    <TagPill tag={opt.value} size="xs" />
                  )}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-eso-stone shrink-0">
                  {opt.kind === "create"
                    ? t("tags.kindCustom", { defaultValue: "Custom" })
                    : opt.kind === "preset"
                      ? t("tags.kindSuggested", { defaultValue: "Suggested" })
                      : t("tags.kindExisting", { defaultValue: "Existing" })}
                </span>
              </ComboboxOption>
            ))}
          </ComboboxOptions>
        )}
      </Combobox>

      {validationError && (
        <p
          role="alert"
          className="mt-1 inline-flex items-center gap-1 text-[11px] text-rose-400"
        >
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{validationError}</span>
        </p>
      )}
    </div>
  );
};
