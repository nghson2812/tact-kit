import { useState } from "react";
import { toast } from "@tact-kit/motion";

export type Theme = { dark: boolean; setDark: (dark: boolean) => void };
export const install = "npm i @tact-kit/motion";

const paths = {
  copy: "M8 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M4 16H3V5a2 2 0 0 1 2-2h10v1",
  check: "m4 12 5 5L20 6",
  again: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  code: "m7 6-6 6 6 6m10-12 6 6-6 6m-3-15-4 18",
  plus: "M12 5v14M5 12h14",
  down: "M12 4v16M5 13l7 7 7-7",
  up: "M12 20V4M5 11l7-7 7 7",
  motion: "M2 7h8M1 12h6M2 17h8M12 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0",
  spark: "M10 4q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9ZM19 1v6m-3-3h6",
  still: "M3 12h18",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Clipboard({ text, hero = false }: { text: string; hero?: boolean }) {
  const [copied, show] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      show(true);
      setTimeout(() => show(false), 1600);
    } catch {
      toast.error("Clipboard unavailable. Select the text to copy it.");
    }
  }
  return (
    <button
      className={hero ? "install" : "snippet"}
      data-ledge={hero ? "install" : undefined}
      onClick={copy}
      title={copied ? "Copied" : "Copy to clipboard"}
    >
      <code>{text}</code>
      <Icon name={copied ? "check" : "copy"} />
      <span className="tm-sr" aria-live="polite">
        {copied && "Copied"}
      </span>
    </button>
  );
}
