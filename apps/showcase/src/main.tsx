import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { DayNightSwitch, PlainSwitch, Toaster } from "@tact-kit/motion";
import { isSchedulerRunning } from "@tact-kit/motion/engine";
import "@tact-kit/motion/styles.css";
import "./style.css";
import { Clipboard, Icon, install, type Theme } from "./shared";
import { Compare, Spring } from "./scenery";
import { Gallery } from "./catalog";
import { Setup } from "./setup";
import { Companion } from "./companion";

function Meter() {
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const el = label.current;
      if (!el) return;
      const value = isSchedulerRunning() ? "240 Hz" : "0% CPU · idle";
      if (el.textContent !== value) el.textContent = value;
    }, 200);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="meter" title="Physics scheduler · 240 steps per second while active">
      <span ref={label}>240 Hz</span>
    </span>
  );
}

const palette = { Cobalt: "#315bff", Violet: "#824aed", Rose: "#e43369", Orange: "#e65312", Jade: "#008766" };

function Toolbar({ dark, setDark, parked, park }: Theme & { parked: boolean; park: (v: boolean) => void }) {
  const [accent, pick] = useState(palette.Cobalt);
  const [system, setSystem] = useState(matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [reduced, reduce] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystem(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.style.setProperty("--tm-accent", accent);
    html.dataset.theme = dark ? "dark" : "light";
    html.dataset.motion = reduced || system ? "reduced" : "full";
  }, [dark, accent, reduced, system]);
  return (
    <header className="toolbar">
      <a href="#top" className="brand">
        <svg width="34" height="30" viewBox="0 0 34 30" fill="currentColor" aria-hidden="true">
          <rect x="3" y="10" width="6" height="11" rx="3" transform="rotate(22 6 15)" />
          <rect x="12" y="5" width="7" height="21" rx="3.5" transform="rotate(22 15 15)" />
          <rect x="23" y="1" width="8" height="28" rx="4" transform="rotate(22 27 15)" />
        </svg>
        Tact Kit
      </a>
      <Meter />
      <div className="swatches" role="group" aria-label="Accent color">
        {Object.entries(palette).map(([name, color]) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={accent === color}
            onClick={() => pick(color)}
            style={{ color }}
          >
            <i />
          </button>
        ))}
      </div>
      <label className="motion">
        <Icon name="motion" />
        <span>Reduced Motion</span>
        <PlainSwitch
          aria-label="Reduced Motion"
          disabled={system}
          checked={reduced || system}
          onCheckedChange={reduce}
        />
      </label>
      <button className="park" aria-pressed={parked} onClick={() => park(!parked)}>
        <i />
        Ink: {parked ? "Parked" : "Free"}
      </button>
      <DayNightSwitch shape="round" aria-label="Dark theme" checked={dark} onCheckedChange={setDark} />
    </header>
  );
}

function App() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const [parked, park] = useState(false);
  return (
    <>
      <div id="top">
        <Toolbar {...{ dark, setDark, parked, park }} />
        <main>
          <section className="hero">
            <h1>
              Tact Motion
              <span data-ledge="period" className="period" aria-hidden="true">
                <i />
              </span>
            </h1>
            <p>29 React controls with a life of their own.</p>
            <div className="actions">
              <a className="primary" href="#controls" data-ledge="explore">
                Explore controls <Icon name="down" />
              </a>
              <Clipboard text={install} hero />
            </div>
          </section>
          <Compare {...{ dark, setDark }} />
          <Gallery {...{ dark, setDark }} />
          <div className="floor bottom">
            <Spring id="board2" />
          </div>
          <Setup />
          <footer data-ledge="footer">
            <a href="#top">
              Tact Motion <Icon name="up" />
            </a>
            <a href="#setup">Setup</a>
            <a href="https://github.com/nghson2812/tact-kit">GitHub ↗</a>
          </footer>
        </main>
        <Companion parked={parked} park={park} />
      </div>
      <Toaster />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
