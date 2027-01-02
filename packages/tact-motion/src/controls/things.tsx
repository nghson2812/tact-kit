"use client";
/** Things that Ink can hold. Each one is drawn around its own center, in stage units. */
import { clamp } from "./scene.ts";

export function place(node: SVGElement, x: number, y: number, scale: number, turn: number) {
  node.style.display = scale > 0.02 ? "" : "none";
  node.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${scale.toFixed(3)})`);
}

export function Magnifier() {
  return (
    <g data-p="lens">
      <path className="tm-handle" d="M7 7L15 15" />
      <circle className="tm-lens" r="9.5" />
    </g>
  );
}

/** A found page with a check mark. */
export function FoundNote() {
  return (
    <g data-p="note">
      <rect className="tm-note" x="-10" y="-13" width="20" height="25" rx="4" />
      <path className="tm-check" d="M-5 0L-1.2 4L5.4 -4.4" />
    </g>
  );
}

export function Sparkles() {
  return <g data-p="sparks">{Array.from({ length: 9 }, (_, i) => <path key={i} className="tm-spark" data-tone={i % 3} />)}</g>;
}
export function drawSparkles(group: SVGElement, x: number, y: number, t: number) {
  group.style.display = t >= 1 ? "none" : "";
  if (t >= 1) return;
  const out = 1 - (1 - t) ** 3;
  [...group.children].forEach((node, i) => {
    const angle = (i / group.children.length) * Math.PI * 2 - Math.PI / 2;
    const [near, far] = [15 + 21 * out, 15 + 21 * out + 8 * Math.sin(clamp(t * 1.15) * Math.PI)];
    node.setAttribute("d", `M${(x + Math.cos(angle) * near).toFixed(2)} ${(y + Math.sin(angle) * near).toFixed(2)}L${(x + Math.cos(angle) * far).toFixed(2)} ${(y + Math.sin(angle) * far).toFixed(2)}`);
  });
}

/** It points to the left. The origin is its center. */
export function Flashlight() {
  return (
    <g data-p="torch">
      <rect className="tm-torch" x="-5" y="-4.5" width="19" height="9" rx="3" />
      <path className="tm-torch" d="M-13 -7.5L-4 -4.5V4.5L-13 7.5Z" />
      <path data-p="bulb" className="tm-bulb" d="M-13 -6.5V6.5" />
      <circle className="tm-torch-key" cx="3" cy="0" r="1.8" />
    </g>
  );
}

/** A rubber stamp. The origin is the middle of its lower edge. `half` is half of the plate width. */
export function Stamp({ name = "stamp" }: { name?: string }) {
  return (
    <g data-p={name}>
      <path className="tm-stamp" d="M-4.5 -5L-2.6 -11H-5.5V-15H5.5V-11H2.6L4.5 -5Z" />
      <rect className="tm-stamp" y="-7" height="5.5" rx="2" />
      <rect className="tm-stamp-pad" y="-2.6" height="2.6" rx="1.2" />
    </g>
  );
}
export function drawStamp(group: SVGElement, half: number) {
  const [, plate, pad] = [...group.children] as [Element, Element, Element];
  for (const [node, by] of [[plate, half], [pad, half - 1]] as const) {
    node.setAttribute("x", (-by).toFixed(2));
    node.setAttribute("width", (by * 2).toFixed(2));
  }
}

/** The tip is at the origin and the body goes to the right. The other end is an eraser. */
export const PENCIL = 38;
export function Pencil() {
  return (
    <g data-p="pencil">
      <path className="tm-pencil-wood" d="M0 0L9 -4.6V4.6Z" />
      <path className="tm-pencil-lead" d="M0 0L3.6 -1.9V1.9Z" />
      <rect className="tm-pencil" x="9" y="-4.6" width="20" height="9.2" />
      <rect className="tm-pencil-eraser" x="29" y="-4.6" width="9" height="9.2" rx="2.6" />
    </g>
  );
}

/** An old boot. The origin is the middle of the sole. */
export function Boot() {
  return (
    <g data-p="boot">
      <path className="tm-boot" d="M-8 -3V-21Q-8 -23 -6 -23H1Q3 -23 3 -21V-12Q10 -11 11 -3Z" />
      <path className="tm-boot-sole" d="M-8 -2H11" />
      <path className="tm-boot-lace" d="M-1.5 -18H2.4M-1.5 -14H2.4" />
    </g>
  );
}

/** Clothes. The origin is the point where they sit on his head. Glasses have their origin between the eyes. */
export function Glasses() {
  return <g data-p="glasses"><path className="tm-glasses" d="M-2 0H2M-13 -1L-16 -3M13 -1L16 -3" /><circle className="tm-glasses" cx="-7.6" r="5.7" /><circle className="tm-glasses" cx="7.6" r="5.7" /></g>;
}
export function Crown() {
  return <g data-p="crown"><path className="tm-crown" d="M-10 2L-12 -10L-5.5 -5L0 -13L5.5 -5L12 -10L10 2Q0 5 -10 2Z" /><circle className="tm-crown-gem" cy="-2" r="2" /></g>;
}
export function Cone() {
  return <g data-p="cone"><path className="tm-cone" d="M-9 1L-2 -15.5Q0 -17.5 2 -15.5L9 1Z" /><path className="tm-cone-stripe" d="M-6.4 -5.2L-4.2 -10.3H4.2L6.4 -5.2Z" /><path className="tm-cone-foot" d="M-12.5 2H12.5" /></g>;
}
export function Bandage() {
  return <g data-p="bandage"><g transform="translate(6 4) rotate(24)"><rect className="tm-bandage" x="-10" y="-4.2" width="20" height="8.4" rx="4.2" /><rect className="tm-bandage-pad" x="-3.6" y="-2.8" width="7.2" height="5.6" rx="1.4" /></g></g>;
}
export function HardHat() {
  return <g data-p="helmet"><path className="tm-helmet" d="M-13.5 3A13.5 13.5 0 0 1 13.5 3Z" /><path className="tm-helmet-ridge" d="M0 -10V-1" /><path className="tm-helmet-rim" d="M-16.5 3.4H16.5" /></g>;
}
export function Nightcap() {
  return <g data-p="nightcap"><path className="tm-nightcap" d="M-12 4C-10 -9 0 -15 9 -11C15 -8 18 -2 18 4C14 -1 12 -1 11 4Z" /><path className="tm-nightcap-rim" d="M-12 4.4H11" /><circle className="tm-nightcap-rim-dot" cx="18" cy="6" r="3.4" /></g>;
}

/** The origin is the middle of the bottom. He carries it on his head. */
export function Basket() {
  return <g data-p="basket"><path className="tm-basket" d="M-19 -15H19L14 1Q0 4 -14 1Z" /><path className="tm-basket-weave" d="M-17 -9.5H17M-15.4 -4H15.4M-7 -14L-5.4 1M7 -14L5.4 1" /><path className="tm-basket-rim" d="M-20 -15H20" /></g>;
}
/** The origin is the middle of the body. The nose points up. */
export function Rocket() {
  return (
    <g data-p="rocket">
      <g data-p="flame"><path className="tm-flame" d="M-7 0Q-9 12 0 26Q9 12 7 0Z" /><path className="tm-flame-core" d="M-3.6 0Q-4.6 7 0 15Q4.6 7 3.6 0Z" /></g>
      <path className="tm-rocket-fin" d="M-9 4L-18 19L-8 16ZM9 4L18 19L8 16Z" />
      <path className="tm-rocket" d="M0 -31C10 -21 12 -8 9 17H-9C-12 -8 -10 -21 0 -31Z" />
      <path className="tm-rocket-fin" d="M0 -31C4.4 -26.600 7 -22 8.4 -17H-8.400C-7 -22 -4.400 -26.600 0 -31Z" />
      <circle className="tm-rocket-window" cy="-5" r="5" />
    </g>
  );
}
