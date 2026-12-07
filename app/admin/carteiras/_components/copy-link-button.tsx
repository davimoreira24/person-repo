"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
      className={`flex items-center gap-1.5 rounded-lg border-2 border-line px-3 py-1.5 text-xs font-bold shadow-pop-sm transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
        copied ? "bg-tint-mint text-ink" : "bg-surface text-ink hover:bg-tint-yellow"
      }`}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copiado" : "Copiar"}
    </button>
  );
}
