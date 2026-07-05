import React, { useState } from "react";

interface AddonUrlInputProps {
  onSubmit: (input: string) => void;
  placeholder?: string;
  buttonText?: string;
  disabled?: boolean;
  isProcessing?: boolean;
  buttonIcon?: React.ReactNode;
}

export function AddonUrlInput({
  onSubmit,
  placeholder = "e.g. https://www.esoui.com/downloads/info477... or ID",
  buttonText = "Submit",
  disabled = false,
  isProcessing = false,
  buttonIcon,
}: AddonUrlInputProps) {
  const [url, setUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || disabled || isProcessing) return;
    onSubmit(url.trim());
    setUrl(""); // Clear after submit
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 w-full">
      <input
        type="text"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-eso-charcoal border border-eso-charcoal-light text-eso-light rounded-lg px-4 py-2 focus:outline-none focus:border-eso-gold min-w-0 transition-colors"
        disabled={disabled || isProcessing}
      />
      <button
        type="submit"
        disabled={!url.trim() || disabled || isProcessing}
        className="flex items-center justify-center gap-2 px-6 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
      >
        {buttonIcon && buttonIcon}
        {buttonText}
      </button>
    </form>
  );
}
