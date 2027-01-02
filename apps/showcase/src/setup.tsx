import { useState } from "react";
import { Clipboard, install } from "./shared";

const usage = `import { Switch } from "@tact-kit/motion";

export default function App() {
  return <Switch aria-label="Notifications" />;
}`;
const css = 'import "@tact-kit/motion/styles.css";';
const steps = {
  Vite: ["Add the stylesheet once in src/main.tsx. Render a control in App.tsx.", css + "\n" + usage],
  "Next.js App Router": [
    "Import the CSS in app/layout.tsx. Put the switch in a client component.",
    "// app/layout.tsx\n" + css + '\n\n// app/page.tsx\n"use client";\n' + usage,
  ],
  "Tailwind v4 / shadcn": [
    "Import the styles after Tailwind in your global stylesheet. Use the switch in a React component.",
    '/* globals.css */\n@import "tailwindcss";\n@import "@tact-kit/motion/styles.css";\n\n// App.tsx\n' + usage,
  ],
  "Plain CSS": [
    "Import the standalone styles in your CSS entry file. Set tokens on the page or a wrapper.",
    '/* app.css */\n@import "@tact-kit/motion/styles.css";\n:root { --tm-accent: #315bff; }\n\n// App.tsx\n' + usage,
  ],
};
const tokens = [
  ["accent", "Primary fill and highlights"],
  ["accent-foreground", "Text on accent"],
  ["ink", "Ink’s body"],
  ["ink-eyes", "Ink’s eyes"],
  ["surface", "Cards and fields"],
  ["surface-subtle", "Recessed surfaces"],
  ["track", "Switches and tabs"],
  ["border", "Edges and dividers"],
  ["ring", "Focus ring and caret"],
  ["text", "Primary text"],
  ["text-muted", "Hints and placeholders"],
  ["danger", "Errors and destructive actions"],
  ["success", "Completed actions"],
  ["warning", "Caution states"],
  ["radius", "Control corners"],
  ["radius-pill", "Pill corners"],
];

export function Setup() {
  const [active, choose] = useState<keyof typeof steps>("Vite");
  const [description, code] = steps[active];
  return (
    <>
      <section id="setup">
        <h2>60s setup</h2>
        <div className="guide" data-ledge="setup">
          <div className="options">
            {(Object.keys(steps) as (keyof typeof steps)[]).map((key) => (
              <button key={key} aria-pressed={active === key} onClick={() => choose(key)}>
                {key}
              </button>
            ))}
          </div>
          <p>Start with React 18 or 19.</p>
          <Clipboard text={install} />
          <p>{description}</p>
          <div className="setup-code" data-ledge="example">
            <Clipboard text={code} />
          </div>
        </div>
      </section>
      <section id="tokens">
        <h2>
          CSS tokens <sup>16</sup>
        </h2>
        <table aria-label="Public CSS tokens">
          {Array.from({ length: 4 }, (_, group) => (
            <tbody key={group}>
              {tokens.slice(group * 4, group * 4 + 4).map(([key, meaning], i) => (
                <tr key={key} data-ledge={i === 0 ? "tokens-" + group : undefined}>
                  <th scope="row">
                    <code>--tm-{key}</code>
                  </th>
                  <td>{meaning}</td>
                  <td>
                    {key.startsWith("radius") ? (
                      <code>{key === "radius" ? "0.75rem" : "9999px"}</code>
                    ) : (
                      <i style={{ backgroundColor: "var(--tm-" + key + ")" }} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </section>
    </>
  );
}
