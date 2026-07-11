import React from "react";

interface ComponentProps {
  className?: string;
  children?: React.ReactNode;
}

// Reusable Button Component
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "glass";
  size?: "sm" | "md" | "lg";
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = "primary",
  size = "md",
  className = "",
  style = {},
  ...props
}) => {
  let baseStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 600,
    fontFamily: "var(--font-display)",
    borderRadius: "10px",
    cursor: "pointer",
    transition: "var(--transition-smooth)",
    textDecoration: "none",
    border: "none",
  };

  let padding = "0.5rem 1.25rem";
  let fontSize = "0.875rem";
  if (size === "sm") {
    padding = "0.375rem 0.875rem";
    fontSize = "0.75rem";
  } else if (size === "lg") {
    padding = "0.75rem 1.75rem";
    fontSize = "1rem";
  }

  let colorStyle: React.CSSProperties = {};
  if (variant === "primary") {
    colorStyle = {
      backgroundColor: "var(--gold)",
      color: "var(--bg-obsidian)",
    };
  } else if (variant === "secondary") {
    colorStyle = {
      backgroundColor: "rgba(255, 255, 255, 0.05)",
      border: "1px solid rgba(255, 255, 255, 0.1)",
      color: "var(--text-primary)",
    };
  } else if (variant === "glass") {
    colorStyle = {
      backgroundColor: "var(--bg-card)",
      border: "1px solid var(--border-card)",
      color: "var(--text-primary)",
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
    };
  }

  return (
    <button
      className={`${className}`}
      style={{
        ...baseStyle,
        padding,
        fontSize,
        ...colorStyle,
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  );
};

// Reusable Badge Component
interface BadgeProps extends ComponentProps {
  variant?: "gold" | "cyan" | "muted";
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = "muted",
  className = "",
}) => {
  let badgeClass = "badge-muted";
  if (variant === "gold") badgeClass = "badge-gold";
  else if (variant === "cyan") badgeClass = "badge-cyan";

  return <span className={`badge ${badgeClass} ${className}`}>{children}</span>;
};

// Reusable Card Component
interface CardProps extends ComponentProps {
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  interactive = false,
  className = "",
}) => {
  const baseClass = interactive ? "glass-interactive" : "glass";
  return (
    <div
      className={`${baseClass} rounded-2xl p-6 md:p-8 flex flex-col gap-4 border ${className}`}
      style={{ borderColor: "var(--border-card)" }}
    >
      {children}
    </div>
  );
};
