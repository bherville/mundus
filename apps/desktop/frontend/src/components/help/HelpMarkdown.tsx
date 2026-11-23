import React from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkAlert from "remark-github-blockquote-alert";
import "remark-github-blockquote-alert/alert.css";
import { ExternalLink } from "lucide-react";
import { BrowserOpenURL } from "../../../wailsjs/runtime/runtime";
import { useHelpStore } from "../../stores/helpStore";
import { slugifyHeading } from "../../help/registry";
import { INLINE_CODE_CLASSES, PRE_CODE_RESET_CLASSES } from "../ChangelogMarkdown";

function extractTextContent(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return "";
}

/**
 * Remark plugin to transform HTML <br> tags into standard Markdown break AST nodes
 * so they render properly in markdown tables and blocks.
 */
function remarkHtmlBreaks() {
  return (tree: any) => {
    const walk = (node: any) => {
      if (!node || !node.children) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (child.type === "html") {
          const val = String(child.value || "").trim().toLowerCase();
          if (val === "<br>" || val === "<br/>" || val === "<br />") {
            node.children[i] = { type: "break" };
          }
        }
        walk(node.children[i]);
      }
    };
    walk(tree);
  };
}

interface HelpMarkdownProps {
  content: string;
  className?: string;
  onNavigateView?: (view: string, subView?: string) => void;
}

export function HelpMarkdown({
  content,
  className = "",
  onNavigateView,
}: HelpMarkdownProps) {
  const { navigateArticle, closeHelpDrawer } = useHelpStore();

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href?: string) => {
    if (!href) return;

    if (href.startsWith("help://")) {
      e.preventDefault();
      const topicId = href.replace(/^help:\/\//, "");
      navigateArticle(topicId);
      return;
    }

    if (href.startsWith("mundus://view/")) {
      e.preventDefault();
      const path = href.replace(/^mundus:\/\/view\//, "");
      const [view, ...rest] = path.split("/");
      const subView = rest.join("/");
      closeHelpDrawer();
      if (onNavigateView) {
        onNavigateView(view, subView);
      } else {
        window.location.hash = `#/${path}`;
      }
      return;
    }

    if (href.startsWith("http://") || href.startsWith("https://")) {
      e.preventDefault();
      BrowserOpenURL(href);
    }
  };

  const sanitizedContent = React.useMemo(() => {
    return content
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<kbd>(.*?)<\/kbd>/gi, "`$1`");
  }, [content]);

  return (
    <div
      className={`prose prose-invert prose-eso max-w-none text-eso-stone leading-relaxed ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkHtmlBreaks, remarkGfm, remarkAlert]}
        urlTransform={(url) =>
          url.startsWith("help://") || url.startsWith("mundus://")
            ? url
            : defaultUrlTransform(url)
        }
        components={{
          h1: ({ children, ...props }) => (
            <h1
              {...props}
              className="text-2xl sm:text-3xl font-display text-eso-gold mt-6 mb-4 font-bold border-b border-eso-charcoal pb-3 tracking-wide"
            >
              {children}
            </h1>
          ),
          h2: ({ children, ...props }) => {
            const text = extractTextContent(children);
            const id = slugifyHeading(text);
            return (
              <h2
                id={id}
                {...props}
                className="text-lg sm:text-xl font-display text-eso-light mt-8 mb-3 font-semibold flex items-center gap-2 group scroll-mt-20 border-b border-eso-charcoal/40 pb-2"
              >
                <span>{children}</span>
                <a
                  href={`#${id}`}
                  className="opacity-0 group-hover:opacity-100 text-eso-gold/60 hover:text-eso-gold text-sm transition-opacity"
                  title="Direct link to section"
                >
                  #
                </a>
              </h2>
            );
          },
          h3: ({ children, ...props }) => {
            const text = extractTextContent(children);
            const id = slugifyHeading(text);
            return (
              <h3
                id={id}
                {...props}
                className="text-base sm:text-lg font-semibold text-eso-gold-light mt-6 mb-2 group scroll-mt-20"
              >
                {children}
              </h3>
            );
          },
          p: ({ className: propClassName, children, ...props }) => (
            <p
              {...props}
              className={`${propClassName ? `${propClassName} ` : ""}mb-4 text-sm sm:text-base text-eso-stone`}
            >
              {children}
            </p>
          ),
          ul: ({ children, ...props }) => (
            <ul {...props} className="list-disc list-inside mb-4 space-y-1.5 text-sm sm:text-base text-eso-stone">
              {children}
            </ul>
          ),
          ol: ({ children, ...props }) => (
            <ol {...props} className="list-decimal list-inside mb-4 space-y-1.5 text-sm sm:text-base text-eso-stone">
              {children}
            </ol>
          ),
          li: ({ children, ...props }) => (
            <li {...props} className="text-eso-stone">
              {children}
            </li>
          ),
          code: ({ className, children, ...props }) => {
            const isLanguageTagged = Boolean(className?.includes("language-"));
            if (!isLanguageTagged) {
              return (
                <code {...props} className={INLINE_CODE_CLASSES}>
                  {children}
                </code>
              );
            }
            return (
              <code {...props} className={className}>
                {children}
              </code>
            );
          },
          pre: ({ children, ...props }) => (
            <pre
              {...props}
              className={`bg-eso-navy/90 border border-eso-charcoal rounded-xl p-4 my-4 overflow-x-auto text-xs sm:text-sm font-mono text-eso-light shadow-inner ${PRE_CODE_RESET_CLASSES}`}
            >
              {children}
            </pre>
          ),
          table: ({ children, ...props }) => (
            <div className="overflow-x-auto my-6 rounded-xl border border-eso-charcoal shadow-sm">
              <table {...props} className="w-full text-left text-xs sm:text-sm border-collapse divide-y divide-eso-charcoal">
                {children}
              </table>
            </div>
          ),
          thead: ({ children, ...props }) => (
            <thead {...props} className="bg-eso-charcoal/80 text-eso-light font-semibold">
              {children}
            </thead>
          ),
          tbody: ({ children, ...props }) => (
            <tbody {...props} className="divide-y divide-eso-charcoal/50 bg-eso-navy/40">
              {children}
            </tbody>
          ),
          tr: ({ children, ...props }) => (
            <tr {...props} className="hover:bg-eso-charcoal/30 transition-colors">
              {children}
            </tr>
          ),
          th: ({ children, ...props }) => (
            <th {...props} className="px-4 py-3 text-eso-gold font-medium uppercase tracking-wider text-[11px]">
              {children}
            </th>
          ),
          td: ({ children, ...props }) => (
            <td {...props} className="px-4 py-3 text-eso-stone leading-relaxed align-top">
              {children}
            </td>
          ),
          a: ({ href, children, ...props }) => (
            <a
              {...props}
              href={href}
              onClick={(e) => handleLinkClick(e, href)}
              className="text-eso-gold hover:text-eso-gold-dim underline decoration-eso-gold/40 hover:decoration-eso-gold transition-colors inline-flex items-center gap-1 cursor-pointer font-medium"
            >
              <span>{children}</span>
              {href && (href.startsWith("http://") || href.startsWith("https://")) && (
                <ExternalLink className="w-3 h-3 opacity-70" />
              )}
            </a>
          ),
          blockquote: ({ children, ...props }) => (
            <blockquote
              {...props}
              className="border-l-4 border-eso-gold/50 pl-4 my-4 italic text-eso-stone/90"
            >
              {children}
            </blockquote>
          ),
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  );
}
