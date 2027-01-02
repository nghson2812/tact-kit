import { clamp, mix, smoothstep } from "@tact-kit/motion/engine";

export const stunts = ["portal", "paper-plane", "bungee", "skateboard", "web", "parachute", "rocket"] as const;
export type Stunt = (typeof stunts)[number];
export type Transport = "hop" | Stunt;
type Point = { x: number; y: number };

export const flights = {
  web: [1.04, "Thwip!!", "Just hanging out."],
  parachute: [1.32, "Incoming!", "Soft landing guaranteed."],
  rocket: [0.88, "Jetpack engaged!", "No stairs today."],
  portal: [1.08, "Shortcut.", "Now you’re thinking with springs!"],
  "paper-plane": [1.36, "First class.", "Airmail!"],
  bungee: [1.58, "Boing-boing!", "Gravity, we meet again."],
  skateboard: [1.04, "Kickflip!", "Clean landing."],
} as const satisfies Record<Stunt, [number, string, string]>;

// Favor the least recently used of the routes that fit the scroll.
export function transportFor(dy: number, recent: Transport[]): Transport {
  const distance = Math.abs(dy);
  const choices: Transport[] = distance < 380 ? ["hop", "skateboard", "portal"] :
    distance < 700 ? ["skateboard", "web", "paper-plane", "portal"] : ["web", "paper-plane", "portal"];
  if (distance >= 380) choices.push(...(dy > 0 ? ["parachute", "bungee"] as const : ["rocket"] as const));
  const fresh = choices.filter((mode) => !recent.includes(mode));
  if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
  return recent.find((mode) => choices.includes(mode))!;
}

type StuntFrame = Point & { twist: number; gearX: number; gearY: number; bank: number; opacity: number; size: number };
export function stuntFrame(): StuntFrame {
  return { x: 0, y: 0, twist: 0, gearX: 0, gearY: 0, bank: 0, opacity: 1, size: 1 };
}

// Positions are in document pixels. Keep the gear's pose relative to Ink
// so a flip and the departing vehicle can move independently.
export function sampleStunt(out: StuntFrame, mode: Transport, from: Point, to: Point, top: number, u: number) {
  const dir = to.x >= from.x ? 1 : -1;
  const room = Math.max(0, to.y - top - 54);
  const turn = Math.PI * dir;
  if (mode === "portal") {
    const dive = smoothstep(0.12, 0.42, u);
    const emerge = smoothstep(0.48, 0.68, u);
    const land = smoothstep(0.48, 1, u);
    const entrance = u < 0.45;
    const exitY = to.y - Math.min(room * 0.45, 52);
    out.size = entrance ? 1 - dive : emerge + 0.13 * Math.sin(emerge * Math.PI);
    out.x = entrance ? from.x : to.x;
    out.y = entrance ? from.y + 8 * dive - 22 * Math.sin(dive * Math.PI)
      : mix(exitY, to.y, land) - Math.min(room * 0.55, 55) * Math.sin(land * Math.PI);
    out.twist = entrance ? turn * dive : turn * 2 * land;
  } else if (mode === "bungee") {
    const drop = clamp(u / 0.33);
    const rebound = clamp((u - 0.33) / 0.46);
    const release = clamp((u - 0.79) / 0.21);
    const slack = Math.min(44, room * 0.24);
    const bounce = Math.sin(rebound * Math.PI * 2) ** 2 * (1 - 0.68 * rebound);
    out.x = to.x;
    out.y = mix(from.y, to.y - slack, drop * drop) - Math.min(170, room * 0.55) * bounce + slack * release ** 2;
    out.twist = Math.PI * (smoothstep(0.06, 0.31, u) + smoothstep(0.75, 0.98, u));
    out.gearY = -(out.y - top);
    out.opacity = 1 - smoothstep(0.77, 0.83, u);
  } else {
    const plane = mode === "paper-plane";
    const off = clamp((u - (plane ? 0.72 : 0.66)) / (plane ? 0.28 : 0.34));
    const arc = Math.sin(Math.PI * off);
    const glide = Math.sin(Math.PI * u);
    const bank = Math.sin(Math.PI * u * 2);
    const lift = plane ? Math.min(room * 0.34, 62) * glide : Math.min(room * 0.52, 86) * Math.sin(Math.PI * clamp((u - 0.35) / 0.65));
    out.x = mix(from.x, to.x, 1 - (1 - u) ** 1.38);
    out.y = mix(from.y, to.y, plane ? u : smoothstep(0.33, 1, u)) - lift - (plane ? 0 : 9 * (1 - off));
    out.bank = plane ? 11 * bank - 22 * off : -23 * Math.sin(Math.PI * clamp((u - 0.3) / 0.5)) + 26 * off;
    out.gearX = dir * off * (plane ? 155 : 106);
    out.gearY = plane ? -76 * off : 36 * off ** 2;
    out.opacity = 1 - smoothstep(0.5, 1, off);
    const hop = Math.min(room * 0.42, plane ? 46 : 28) * arc;
    out.y -= hop;
    out.gearY += hop;
    out.twist = turn * 2 * smoothstep(0, 1, off) + dir * (1 - off) * out.bank * Math.PI / 180;
  }
}

// Plan once, in document coordinates. The middle of the trip follows a
// fixed-length pendulum. Release with its tangent velocity, then fall.
export function webSwing(from: Point, to: Point, top: number, width: number, height: number) {
  const direction = to.x >= from.x ? 1 : -1;
  const reach = Math.min(width * 0.7, height * 0.68, direction > 0 ? to.x - 30 : width - to.x - 30);
  const anchor = { x: to.x - direction * reach * 0.42, y: top + 16 };
  const radius = Math.min(height * 0.68, Math.hypot(reach * 0.58, Math.max(76, to.y - top - 124)));
  const amplitude = Math.asin((reach * 0.58) / radius);
  const angle = (u: number) => -direction * amplitude * Math.cos(Math.PI * u);
  const arcX = (a: number) => anchor.x + radius * Math.sin(a);
  const arcY = (a: number) => anchor.y + radius * Math.cos(a) + 18;
  const release = 0.66;
  const a = angle(release);
  const speed = direction * radius * amplitude * Math.PI * Math.sin(release * Math.PI);
  const coast = 0.32;
  return {
    anchor,
    sample(out: Point, u: number) {
      if (u < 1 - coast) {
        const t = release * clamp((u - 0.1) / (0.9 - coast));
        const enter = smoothstep(0, 0.25, u);
        out.x = mix(from.x, arcX(angle(t)), enter);
        out.y = mix(from.y, arcY(angle(t)), enter);
        return;
      }
      const t = (u - 1 + coast) / coast;
      const tangent = (speed * coast * release) / (0.9 - coast);
      out.x = mix(arcX(a), to.x, smoothstep(0, 1, t)) + tangent * Math.cos(a) * t * (1 - t) ** 2;
      out.y = mix(arcY(a), to.y, t * t) - tangent * Math.sin(a) * t * (1 - t);
    },
  };
}

export function FlightGear() {
  return (
    <g className="flight-gear" fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
      <g data-p="portal" stroke="var(--tm-accent)">
        {["entrance", "exit"].map((part) => (
          <g key={part} data-p={part}>
            <ellipse rx="38" ry="9" strokeWidth="10" opacity=".12" />
            <ellipse rx="38" ry="9" strokeWidth="5" opacity=".32" />
            <ellipse rx="38" ry="9" strokeWidth="2.4" fill="var(--tint)" />
            <path d="M-47-5v-8m-4 4h8M41 9v6m-3-3h6" strokeWidth="2" />
          </g>
        ))}
      </g>
      <g data-p="paper-plane" stroke="var(--fg)" strokeWidth="2">
        <path fill="var(--page)" d="M-55-6 61-3-18 25-23 9Z" />
        <path fill="var(--tm-accent)" d="M-23 9 61-3-8 12-18 25Z" />
        <path d="M-8 12 61-3M-71 3h17m-9 9h20" />
      </g>
      <g data-p="bungee" stroke="var(--fg)" strokeWidth="2.5">
        <path data-p="cord" d="M0 0V-1" strokeLinecap="butt" />
        <path d="M18 3q6-6 12 0" />
      </g>
      <g data-p="skateboard" stroke="var(--fg)" strokeWidth="2.5">
        <path fill="var(--tm-accent)" d="M-42-6q4 6 12 6h60q8 0 12-6Q39 5 30 5h-60q-9 0-12-11Z" />
        <circle cx="-24" cy="10" r="4" fill="var(--page)" />
        <circle cx="24" cy="10" r="4" fill="var(--page)" />
        <path d="M-60 3h12m-7 7h16" strokeWidth="1.8" />
      </g>
      <g data-p="web" stroke="var(--fg)" strokeWidth="1.8">
        <line x1="24" y1="24" data-p="thread" />
        <path data-p="anchor" d="M-4 0h8M0-4v8M-3-3l6 6m0-6-6 6" />
      </g>
      <g data-p="parachute" stroke="var(--fg)" strokeWidth="1.8">
        <path d="M10 11-38-54 18 6M30 6 86-54 38 11M4-54 18 6M44-54 30 6" />
        <path fill="var(--page)" d="M-38-54a62 53 0 0 1 124 0q-21-14-42 0-20-14-40 0-21-14-42 0Z" />
        <path fill="var(--tm-accent)" d="M4-54q2-43 20-53 18 10 20 53-20-14-40 0Z" />
      </g>
      <g data-p="rocket">
        <g data-p="flame">
          <path fill="#ff772d" d="M12 44Q9 61 24 82 39 61 36 44Z" />
          <path fill="#ffdc61" d="M18 45Q16 57 24 68 32 57 30 45Z" />
        </g>
        <rect x="9" y="39" width="30" height="10" rx="5" fill="var(--fg)" />
        <g data-p="puffs" fill="var(--muted)">
          <circle cx="14" cy="78" r="4" />
          <circle cx="32" cy="87" r="6" />
          <circle cx="20" cy="99" r="3" />
        </g>
      </g>
    </g>
  );
}
