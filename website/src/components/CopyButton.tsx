import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  value: string;
  label?: string;
}

async function copyText(value: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to the selection-based copy path.
    }
  }

  const field = document.createElement("textarea");
  field.value = value;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.left = "-9999px";
  document.body.appendChild(field);
  field.select();

  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(field);
  }
}

export function CopyButton({ value, label = "Copy" }: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function onCopy() {
    const copied = await copyText(value);
    setStatus(copied ? "copied" : "failed");
    window.setTimeout(() => setStatus("idle"), 1800);
  }

  const text = status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : label;

  return (
    <button className="btn btn-secondary copy-btn" type="button" onClick={onCopy}>
      {status === "copied" ? (
        <Check size={15} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span aria-live="polite">{text}</span>
    </button>
  );
}
