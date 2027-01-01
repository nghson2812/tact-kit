import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, tune } from "./scene.ts";
import { SwitchButton, type SwitchProps } from "./switch-button.tsx";

const R = 15.5;
const Y = 28;
/** Here the headphones are above the window. */
const AWAY = -46;

/** A bell rings beside Ink. When the focus time starts, he puts on headphones and the bell leaves. */
class FocusScene extends Scene {
  readonly slides = false;
  readonly thumb = 26;
  private ink = new Ink(this, "ink", 26, Y, R);
  private fill;
  private phones;
  private bell;
  private swing = this.spring(0, 210, 5);
  private hover = false;
  private since = -99;

  constructor(private on: boolean) {
    super();
    this.ink.shadow = false;
    this.fill = this.spring(on ? 1 : 0, 120, 20);
    this.phones = this.spring(on ? 0 : AWAY, 260, 19);
    this.bell = this.spring(on ? 0 : 1, 320, 16);
    this.ink.feel(on ? "sleep" : "normal");
  }

  flip(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    const { ink } = this;
    this.drop();
    this.fill.t = on ? 1 : 0;
    if (on) {
      ink.feel("alert");
      ink.look(0, -1);
      this.bell.t = 0;
      tune(this.phones, 0, 240, 20);
      this.cue("land", 0.16, () => {
        ink.kick(4);
        ink.look(0, 0);
        ink.feel("joy");
      });
      this.cue("calm", 1, () => {
        this.since = this.time;
        this.rest();
      });
    } else {
      ink.feel("alert");
      ink.look(0, -0.6);
      ink.kick(-3);
      tune(this.phones, AWAY, 170, 24);
      this.cue("bell", 0.2, () => {
        this.bell.t = 1;
        this.swing.d = 420;
        ink.look(0.9, -0.8);
      });
      this.cue("calm", 1.1, () => this.rest());
    }
    this.wake();
  }
  private rest() {
    this.ink.look(0, 0);
    this.ink.feel(this.on ? (this.hover ? "wink" : "sleep") : "normal");
  }
  drag() {}
  release() {
    return this.on;
  }
  point(hover: boolean) {
    this.hover = hover;
    const { mood } = this.ink;
    if (this.on && (mood === "sleep" || mood === "wink")) this.rest();
    if (!this.on && hover) this.swing.d = 260;
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    if (ink.mood === "wink" || (ink.mood === "normal" && !this.on)) ink.lookAt(this.pointer);
    // He nods to the music for some seconds, and then he is still.
    const played = this.time - this.since;
    const fade = this.on && !this.quiet ? clamp(7 - played) : 0;
    ink.tilt.t = 7 * fade * Math.sin(played * 4.2);
  }
  protected draw() {
    const { ink } = this;
    this.part("fill").style.opacity = clamp(this.fill.v).toFixed(3);
    ink.draw();
    const phones = this.part("phones");
    phones.style.display = this.phones.v < AWAY + 1 ? "none" : "";
    phones.setAttribute("transform", `translate(${ink.at.x.toFixed(2)} ${(ink.at.y + this.phones.v).toFixed(2)}) rotate(${(ink.tilt.v * 0.7).toFixed(2)})`);
    const bell = this.part("bell");
    bell.style.display = this.bell.v < 0.02 ? "none" : "";
    bell.setAttribute("transform", `translate(40 8) rotate(${(16 + this.swing.v).toFixed(2)}) scale(${Math.max(0, this.bell.v).toFixed(3)})`);
  }
}

/** Focus: notices wait while it is on. One round button for a toolbar. */
export function FocusSwitch({ size = "default", className = "", ...props }: SwitchProps) {
  return (
    <SwitchButton {...props} data-size={size} className={`tm-focus ${className}`} make={(on) => new FocusScene(on)}>
      <span className="tm-focus-window" aria-hidden="true">
        <svg className="tm-stage">
          <rect data-p="fill" className="tm-fill-primary" width="52" height="52" />
          <InkShape name="ink" />
          <g data-p="phones">
            <path className="tm-phones-band" d="M-16.5 1V-2A16.5 16.5 0 0 1 16.5 -2V1" />
            <rect className="tm-phones-cup" x="-20" y="-5" width="7.5" height="13" rx="3.6" />
            <rect className="tm-phones-cup" x="12.5" y="-5" width="7.5" height="13" rx="3.6" />
          </g>
          <g data-p="bell"><circle className="tm-bell" cy="11.4" r="1.7" /><path className="tm-bell" d="M-6 9.5C-4.6 8 -4.8 6.2 -4.8 4.6A4.8 4.8 0 0 1 4.8 4.6C4.8 6.2 4.6 8 6 9.5Z" /></g>
        </svg>
      </span>
    </SwitchButton>
  );
}
