import React from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { ExternalLink } from "lucide-react";
import { BrowserOpenURL } from "../../wailsjs/runtime/runtime";
import { useHelpStore } from "../stores/helpStore";

export const INLINE_CODE_CLASSES =
  "px-1.5 py-0.5 rounded bg-eso-charcoal/90 border border-eso-charcoal-light/50 text-eso-gold font-mono text-[0.875em] break-words before:content-none after:content-none";

export const PRE_CODE_RESET_CLASSES =
  "[&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 [&_code]:rounded-none [&_code]:text-inherit [&_code]:text-[inherit] [&_code]:break-normal [&_code]:before:content-none [&_code]:after:content-none";

export interface ChangelogMarkdownProps {
  content: string;
  inline?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Shared Mundus-themed Markdown renderer for release notes, What's New highlights,
 * and changelog modals.
 */
export function ChangelogMarkdown({
  content,
  inline = false,
  compact = false,
  className = "",
}: ChangelogMarkdownProps) {
  const { navigateArticle } = useHelpStore();

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href?: string,
  ) => {
    if (!href) return;

    if (href.startsWith("help://")) {
      e.preventDefault();
      navigateArticle(href.replace(/^help:\/\//, ""));
      return;
    }

    if (href.startsWith("http://") || href.startsWith("https://")) {
      e.preventDefault();
      BrowserOpenURL(href);
    }
  };

  const markdown = (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      urlTransform={(url) =>
        url.startsWith("help://") ? url : defaultUrlTransform(url)
      }
      components={{
        p: ({ node: _node, children, ...props }) =>
          inline ? (
            <>{children}</>
          ) : (
            <p
              {...props}
              className={
                compact
                  ? "mb-1.5 last:mb-0 leading-relaxed text-eso-stone"
                  : "mb-3 last:mb-0 leading-relaxed text-eso-stone text-sm"
              }
            >
              {children}
            </p>
          ),
        strong: ({ node: _node, children, ...props }) => (
          <strong {...props} className="font-semibold text-eso-light">
            {children}
          </strong>
        ),
        em: ({ node: _node, children, ...props }) => (
          <em {...props} className="italic text-eso-light/90">
            {children}
          </em>
        ),
        code: ({ node: _node, className: codeClassName, children, ...props }) => {
          const isLanguageTagged = Boolean(codeClassName?.includes("language-"));
          if (!isLanguageTagged) {
            return (
              <code {...props} className={INLINE_CODE_CLASSES}>
                {children}
              </code>
            );
          }
          return (
            <code {...props} className={codeClassName}>
              {children}
            </code>
          );
        },
        pre: ({ node: _node, children, ...props }) => (
          <pre
            {...props}
            className={`bg-eso-navy/90 border border-eso-charcoal rounded-lg p-3 my-2 overflow-x-auto text-xs font-mono text-eso-light shadow-inner ${PRE_CODE_RESET_CLASSES}`}
          >
            {children}
          </pre>
        ),
        ul: ({ node: _node, children, ...props }) => (
          <ul
            {...props}
            className={
              compact
                ? "list-disc pl-4 space-y-1 my-1.5 text-eso-stone"
                : "list-disc pl-5 space-y-1.5 my-2 text-eso-stone"
            }
          >
            {children}
          </ul>
        ),
        ol: ({ node: _node, children, ...props }) => (
          <ol
            {...props}
            className={
              compact
                ? "list-decimal pl-4 space-y-1 my-1.5 text-eso-stone"
                : "list-decimal pl-5 space-y-1.5 my-2 text-eso-stone"
            }
          >
            {children}
          </ol>
        ),
        li: ({ node: _node, children, ...props }) => (
          <li {...props} className="text-eso-stone leading-relaxed">
            {children}
          </li>
        ),
        blockquote: ({ node: _node, children, ...props }) => (
          <blockquote
            {...props}
            className="border-l-4 border-eso-gold/50 pl-3 my-2 italic text-eso-stone/90"
          >
            {children}
          </blockquote>
        ),
        h1: ({ node: _node, children, ...props }) => (
          <h1
            {...props}
            className="text-xl font-display text-eso-gold mt-4 mb-2 font-bold border-b border-eso-charcoal pb-2"
          >
            {children}
          </h1>
        ),
        h2: ({ node: _node, children, ...props }) => (
          <h2
            {...props}
            className="text-lg font-display text-eso-light mt-5 mb-2 font-semibold border-b border-eso-charcoal/50 pb-1.5"
          >
            {children}
          </h2>
        ),
        h3: ({ node: _node, children, ...props }) => (
          <h3
            {...props}
            className="text-sm font-semibold text-eso-gold mt-4 mb-1.5"
          >
            {children}
          </h3>
        ),
        a: ({ node: _node, href, children, ...props }) => {
          const isExternal = Boolean(
            href && (href.startsWith("http://") || href.startsWith("https://")),
          );
          return (
            <a
              {...props}
              href={href}
              onClick={(e) => handleLinkClick(e, href)}
              className="text-eso-gold hover:text-eso-gold-dim underline decoration-eso-gold/40 hover:decoration-eso-gold transition-colors inline-flex items-center gap-1 cursor-pointer font-medium"
            >
              <span>{children}</span>
              {isExternal && <ExternalLink className="w-3 h-3 opacity-70" />}
            </a>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );

  if (inline) {
    return className ? <span className={className}>{markdown}</span> : markdown;
  }

  return (
    <div
      className={`prose prose-invert prose-eso max-w-none text-eso-stone ${className}`.trim()}
    >
      {markdown}
    </div>
  );
}
