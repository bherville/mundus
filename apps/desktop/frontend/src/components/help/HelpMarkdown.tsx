import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Info,
  Lightbulb,
  AlertTriangle,
  ShieldAlert,
  Flame,
  ExternalLink,
} from "lucide-react";
import { BrowserOpenURL } from "../../../wailsjs/runtime/runtime";
import { useHelpStore } from "../../stores/helpStore";
import { slugifyHeading } from "../../help/registry";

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

  return (
    <div
      className={`prose prose-invert prose-eso max-w-none text-eso-stone leading-relaxed ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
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
            const text = String(children);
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
            const text = String(children);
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
          p: ({ children, ...props }) => (
            <p {...props} className="mb-4 text-sm sm:text-base text-eso-stone">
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
            const isInline = !className;
            if (isInline) {
              return (
                <code
                  {...props}
                  className="px-1.5 py-0.5 rounded bg-eso-charcoal border border-eso-charcoal-light/40 text-eso-gold font-mono text-xs"
                >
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
              className="bg-eso-navy/90 border border-eso-charcoal rounded-xl p-4 my-4 overflow-x-auto text-xs sm:text-sm font-mono text-eso-light shadow-inner"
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
          blockquote: ({ children }) => {
            const textContent = React.Children.toArray(children)
              .map((c: any) => c?.props?.children || "")
              .flat()
              .join(" ");

            let alertType: "note" | "tip" | "important" | "warning" | "caution" | null = null;
            if (textContent.includes("[!NOTE]")) alertType = "note";
            else if (textContent.includes("[!TIP]")) alertType = "tip";
            else if (textContent.includes("[!IMPORTANT]")) alertType = "important";
            else if (textContent.includes("[!WARNING]")) alertType = "warning";
            else if (textContent.includes("[!CAUTION]")) alertType = "caution";

            if (alertType) {
              const styles = {
                note: {
                  border: "border-blue-500/40 bg-blue-500/10 text-blue-200",
                  icon: <Info className="w-4 h-4 text-blue-400 shrink-0" />,
                  title: "Note",
                },
                tip: {
                  border: "border-green-500/40 bg-green-500/10 text-green-200",
                  icon: <Lightbulb className="w-4 h-4 text-green-400 shrink-0" />,
                  title: "Tip",
                },
                important: {
                  border: "border-purple-500/40 bg-purple-500/10 text-purple-200",
                  icon: <AlertTriangle className="w-4 h-4 text-purple-400 shrink-0" />,
                  title: "Important",
                },
                warning: {
                  border: "border-amber-500/40 bg-amber-500/10 text-amber-200",
                  icon: <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />,
                  title: "Warning",
                },
                caution: {
                  border: "border-red-500/40 bg-red-500/10 text-red-200",
                  icon: <Flame className="w-4 h-4 text-red-400 shrink-0" />,
                  title: "Caution",
                },
              }[alertType];

              // Cleanly strip the leading [!TAG] marker so it doesn't render as redundant text
              let stripped = false;
              const stripAlertTag = (node: React.ReactNode): React.ReactNode => {
                if (stripped || !node) return node;
                if (typeof node === "string") {
                  const replaced = node.replace(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i, "");
                  if (replaced !== node) {
                    stripped = true;
                    return replaced;
                  }
                  return node;
                }
                if (React.isValidElement(node)) {
                  const sub = React.Children.map(
                    (node.props as any).children,
                    stripAlertTag,
                  );
                  return React.cloneElement(node, {
                    ...(node.props as any),
                    children: sub,
                  });
                }
                if (Array.isArray(node)) {
                  return node.map(stripAlertTag);
                }
                return node;
              };

              const cleanedChildren = React.Children.map(children, stripAlertTag);

              return (
                <div className={`p-4 my-4 rounded-xl border ${styles.border} text-xs sm:text-sm space-y-1`}>
                  <div className="flex items-center gap-2 font-bold tracking-wide uppercase text-[11px]">
                    {styles.icon}
                    <span>{styles.title}</span>
                  </div>
                  <div className="text-eso-light/90 pl-6 leading-relaxed">
                    {cleanedChildren}
                  </div>
                </div>
              );
            }

            return (
              <blockquote className="border-l-4 border-eso-gold/50 pl-4 my-4 italic text-eso-stone/90">
                {children}
              </blockquote>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
