import { useRef, useState } from "react";
import { ActionButton, Switch } from "@tact-kit/motion";
import { prefersReduced } from "@tact-kit/motion/engine";
import { Icon, type Theme } from "./shared";

export function Bed() {
  return (
    <svg aria-hidden="true" viewBox="0 0 88 32" width="88" height="32">
      <rect
        x="6"
        y="6"
        width="24"
        height="10"
        rx="5"
        fill="var(--page)"
        stroke="var(--muted)"
        transform="rotate(-10,18,11)"
      />
      <path d="M22 15q2-12 16-12h33q9 0 9 12" fill="var(--tint)" />
      <path
        d="M24 15q2-12 16-12h33q9 0 9 12M37 3q-7 3-7 12"
        stroke="var(--tm-accent)"
        fill="none"
        strokeWidth="1.6"
      />
      <path d="M4 2v27M84 11v18M4 18h80" stroke="currentColor" strokeLinecap="round" strokeWidth="4" />
      <path d="M6 23h76" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function Spring({ id }: { id: string }) {
  return (
    <button className="spring" aria-label="Bounce Ink" title="Bounce Ink" data-play="spring">
      <span data-ledge={id} />
      <svg
        width="68"
        height="16"
        viewBox="0 0 68 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m7 0 11 4-11 4 11 5M50 0l11 4-11 4 11 5M1 14h66" />
      </svg>
    </button>
  );
}

function Lamp({ dark, setDark }: Theme) {
  const y = useRef(0);
  return (
    <button
      className="lamp"
      title="Pull to change the light"
      aria-label="Pull chain to change theme"
      onPointerDown={(e) => {
        y.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId) && !prefersReduced()) {
          e.currentTarget.style.setProperty(
            "--pull",
            String(1 + Math.min(0.9, Math.max(0, (e.clientY - y.current) / 55))),
          );
        }
      }}
      onLostPointerCapture={(e) => e.currentTarget.style.removeProperty("--pull")}
      onClick={(e) => {
        if (!prefersReduced()) {
          e.currentTarget.animate(
            [{ rotate: "0deg" }, { rotate: "8deg" }, { rotate: "-6deg" }, { rotate: "3deg" }, { rotate: "0deg" }],
            { duration: 900, easing: "ease-in-out" },
          );
          e.currentTarget
            .querySelector(".chain")!
            .animate([{ scale: "1 1.45" }, { scale: "1 .9" }, { scale: "1 1" }], 400);
        }
        setDark(!dark);
      }}
    >
      <span className="light" />
      <span className="chain" />
      <svg width="64" height="88" viewBox="0 0 64 88" fill="currentColor" aria-hidden="true">
        <path stroke="currentColor" strokeWidth="2" d="M32 0v46" />
        <rect x="25" y="40" width="14" height="18" rx="5" />
        <circle cx="32" cy="71" r="11" fill="#ffbd38" />
        <path d="M3 73Q4 48 32 48T61 73Z" />
        <rect x="1" y="69" width="62" height="5" rx="2.5" />
        <path
          d="M14 64q3-6 11-8"
          stroke="var(--page)"
          strokeOpacity=".48"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </button>
  );
}

export function Compare(theme: Theme) {
  const [on, toggle] = useState(true);
  const [saved, save] = useState(false);
  return (
    <section id="compare" aria-label="Compare controls">
      <div className="floor">
        <button className="bed" title="Put Ink to sleep" aria-label="Put Ink to sleep" data-play="sleep">
          <span data-ledge="bed" />
          <Bed />
        </button>
        <svg className="flight-path" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M5 76Q50 21 100 76Q172 -18 246 76Q320 -63 398 64"
            stroke="currentColor"
            opacity=".42"
            strokeWidth="1.65"
            strokeDasharray="2 6"
            strokeLinecap="round"
            fill="none"
          />
          <g fill="currentColor">
            <ellipse cx="99" cy="77" rx="7" ry="3" opacity=".28" />
            <ellipse cx="246" cy="77" rx="10" ry="3" opacity=".55" />
          </g>
        </svg>
        <Spring id="board" />
        <Lamp {...theme} />
      </div>
      <div className="comparison">
        <article data-ledge="dead" data-call="Did that one blink?">
          <h3>
            <Icon name="still" />
            Dead UI
          </h3>
          <div className="sample">
            <button
              className="static-switch"
              role="switch"
              aria-label="Static switch"
              aria-checked={on}
              onClick={() => toggle(!on)}
            >
              <i />
            </button>
            <button className="static-save" onClick={() => save(!saved)}>
              {saved ? "Saved" : "Save changes"}
            </button>
          </div>
        </article>
        <article data-ledge="living" data-call="Hi, little me!">
          <h3>
            <Icon name="spark" />
            Living UI
          </h3>
          <div className="sample">
            <span className="exchange" aria-hidden="true">Hi, big me!</span>
            <Switch aria-label="Living switch" defaultChecked />
            <ActionButton doneLabel="Saved" onAction={() => new Promise((resolve) => setTimeout(resolve, 1300))}>
              Save changes
            </ActionButton>
          </div>
        </article>
      </div>
    </section>
  );
}
