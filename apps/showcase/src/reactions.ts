import type { Mood } from "@tact-kit/motion/engine";

const lastIndex = new Map<string, number>();

// Draw from the other slots directly, even if the random source is constant.
export function pickNextVariant<T>(key: string, pool: readonly T[], avoid?: T): T {
  const last = lastIndex.get(key);
  const available = pool.map((_, index) => index).filter((index) => index !== last && pool[index] !== avoid);
  const next = available[Math.floor(Math.random() * available.length)] ?? (last === 0 && pool.length > 1 ? 1 : 0);
  lastIndex.set(key, next);
  return pool[next];
}

export const moods = {
  roll: "determined", flip: "joy", double: "wink", peek: "inspect", dodge: "shock",
  spin: "dazed", portal: "alert", balance: "strain", duck: "drowsy", nod: "skeptic", sigh: "sad",
} as const satisfies Record<string, Mood>;

export type Move = keyof typeof moods;
type Exchange = readonly [move: Move, line: string, reply: string];

const exchanges: Record<string, readonly Exchange[]> = {
  switch: [
    ["roll", "Race you!", "Already here."],
    ["flip", "Heads or tails?", "Both sides are heads."],
    ["double", "Best of three?", "You’re two behind."],
    ["portal", "I know a shortcut.", "That’s cheating."],
  ],
  "plain-switch": [
    ["peek", "Where are your eyes?", "I’m off duty."],
    ["dodge", "You blinked!", "Impossible."],
    ["nod", "Strong silent type?", "…"],
  ],
  "day-night-switch": [
    ["duck", "Is it bedtime?", "Check the sky."],
    ["spin", "Jet lag again.", "One day per tap."],
    ["peek", "Forecast?", "A change of light."],
  ],
  "action-button": [
    ["flip", "Stamp of approval?", "Signed and sealed."],
    ["double", "Two copies?", "One for the fridge."],
    ["roll", "Save me a spot.", "Front row."],
  ],
  "copy-button": [
    ["peek", "Hey, twin!", "Copy that."],
    ["portal", "Where’s my clone?", "On the clipboard."],
    ["spin", "Which one am I?", "The original. I think."],
  ],
  "delete-button": [
    ["dodge", "Am I in the trash?", "You’re safe up there."],
    ["duck", "You can’t see me.", "I can see your eyes."],
    ["portal", "Emergency exit!", "Undo is over here."],
  ],
  checkbox: [
    ["double", "One down.", "Who’s a good dot?"],
    ["roll", "Walkies?", "Grab the leash."],
    ["flip", "Did I pass?", "With flying colors."],
  ],
  tabs: [
    ["roll", "Room for one?", "Slide over."],
    ["peek", "What day is it?", "Pick one."],
    ["portal", "Time travel!", "Mind the weekend."],
  ],
  disclosure: [
    ["peek", "Was that a plus?", "It blinked at me."],
    ["duck", "Going down?", "Mind the edge."],
    ["double", "Is it spring yet?", "It’s always spring."],
  ],
  progress: [
    ["balance", "No safety net?", "HOLD ON!"],
    ["spin", "How far now?", "Don’t look down."],
    ["double", "Halfway there?", "Count the steps."],
  ],
  loading: [
    ["spin", "Are we there yet?", "Still juggling."],
    ["duck", "Wake me when…", "No naps on shift."],
    ["double", "I can juggle too!", "You’re the ball."],
  ],
  "file-upload": [
    ["double", "Lift off!", "See you in orbit."],
    ["peek", "What’s in the box?", "Just a few bytes."],
    ["flip", "Can I fly?", "Buckle up."],
  ],
  toaster: [
    ["flip", "Going up?", "Just popping in."],
    ["double", "Extra crispy?", "Lightly toasted."],
    ["dodge", "Hot!", "Fresh out of the app."],
  ],
  "search-field": [
    ["peek", "Found me?", "You’re hard to miss."],
    ["roll", "Follow the clues.", "Tiny footprints."],
    ["double", "Any leads?", "Right under your nose."],
  ],
  "search-field-empty": [
    ["sigh", "No dots here.", "Try a shorter clue."],
    ["duck", "Lost the trail.", "Let’s start over."],
    ["spin", "A wild goose chase!", "No geese either."],
  ],
  "notice-info": [
    ["peek", "Nice glasses.", "Reading the fine print."],
    ["duck", "Idle means nap?", "Doctor’s orders."],
    ["nod", "Zero, really?", "Even springs rest."],
  ],
  "notice-success": [
    ["flip", "Crown earned!", "All green."],
    ["double", "A perfect score!", "Take a bow."],
    ["roll", "Victory lap!", "I’ll time you."],
  ],
  "notice-warning": [
    ["dodge", "Room for me?", "Eight percent left."],
    ["peek", "Where’s the space?", "Check Downloads."],
    ["nod", "Another screenshot?", "Maybe tomorrow."],
  ],
  "notice-error": [
    ["sigh", "That left a mark.", "Already patched."],
    ["roll", "Rolling back!", "Safe and sound."],
    ["dodge", "Medic!", "Just a scratch."],
  ],
  "notice-working": [
    ["roll", "On the clock!", "Keep it moving."],
    ["double", "Need a hand?", "Pass the tokens."],
    ["spin", "Sync or swim!", "Hard hats on."],
  ],
  "notice-waiting": [
    ["duck", "Wake me at approval.", "Pillow’s ready."],
    ["peek", "Any news?", "Still in review."],
    ["sigh", "Long queue?", "You’re next."],
  ],
};

const previousMove = new Map<string, Move>();

export function exchangeFor(action: string, state: string) {
  const key = exchanges[action + "-" + state] ? action + "-" + state : action;
  const pool = exchanges[key];
  if (!pool) return;
  // A tone or search state can change between clicks. Avoid the last pose
  // for the whole card as well as the last line for this specific state.
  const last = previousMove.get(action);
  const next = pickNextVariant(key, pool, pool.find(([move]) => move === last));
  previousMove.set(action, next[0]);
  return next;
}

export const arrivals: Record<string, readonly string[]> = {
  compare: ["That button’s asleep.", "Spot the live one.", "My little sibling!"],
  controls: ["Pick any of my 24 jobs!", "Welcome to my day jobs.", "Twenty-four chances to poke me."],
  setup: ["60s and I’m in your app.", "Pack me in a package.", "One install away."],
  tokens: ["My entire wardrobe.", "Try a new color.", "These are my measurements."],
  hero: ["Back on point.", "Home sweet dot.", "Full stop."],
};
