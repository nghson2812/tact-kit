import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActionButton,
  Checkbox,
  CopyButton,
  DayNightSwitch,
  DeleteButton,
  Disclosure,
  DisclosureGroup,
  EmptyState,
  FileUpload,
  Heading,
  Highlight,
  LoadMoreButton,
  Loading,
  Notice,
  PasswordField,
  PinInput,
  PlainSwitch,
  Progress,
  Rating,
  RisingText,
  RollingText,
  SearchField,
  Select,
  Slider,
  StatusBadge,
  Stepper,
  Switch,
  Tabs,
  TextField,
  toast,
  type NoticeTone,
  type PinStatus,
  type UploadFile,
} from "@tact-kit/motion";
import { Clipboard, Icon, install, type Theme } from "./shared";

export const groups = ["All", "Act", "Choose", "Enter", "Tell", "Write"];
// Each example doubles as the short prop reference in the drawer.
const examples = [
  [
    "Act",
    "ActionButton",
    "3.58",
    '<ActionButton onAction={save} doneLabel="Saved">Save changes</ActionButton>',
    "Stamp of approval?",
    "Signed and sealed.",
  ],
  [
    "Act",
    "CopyButton",
    "2.87",
    '<CopyButton value="npm i @tact-kit/motion">Copy command</CopyButton>',
    "Hey, twin!",
    "Copy that.",
  ],
  [
    "Act",
    "DeleteButton",
    "3.67",
    "<DeleteButton holdMs={1200} onDelete={remove} onUndo={restore}>Hold to delete</DeleteButton>",
    "Am I in the trash?",
    "You’re safe up there.",
  ],
  [
    "Act",
    "LoadMoreButton",
    "4.94",
    "<LoadMoreButton loading={busy} onLoad={loadPage} />",
    "Need a hand?",
    "Send a bucket.",
  ],
  [
    "Choose",
    "Switch",
    "1.79",
    '<Switch aria-label="Sound" onCheckedChange={setSound} />',
    "Race you!",
    "Already here.",
  ],
  [
    "Choose",
    "PlainSwitch",
    "1.73",
    '<PlainSwitch aria-label="Alerts" defaultChecked />',
    "Where are your eyes?",
    "I’m off duty.",
  ],
  [
    "Choose",
    "DayNightSwitch",
    "2.58",
    '<DayNightSwitch aria-label="Dark mode" checked={dark} onCheckedChange={setDark} />',
    "Is it bedtime?",
    "Check the sky.",
  ],
  ["Choose", "Checkbox", "4.05", "<Checkbox strike>Walk the dog</Checkbox>", "One down.", "Who’s a good dot?"],
  [
    "Choose",
    "Tabs",
    "6.15",
    '<Tabs label="Period" items={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }]} />',
    "Room for one?",
    "Slide over.",
  ],
  [
    "Choose",
    "Disclosure",
    "4.17",
    '<DisclosureGroup>\n  <Disclosure summary="Shipping">Orders leave within one day.</Disclosure>\n  <Disclosure summary="Returns">Send it back within 30 days.</Disclosure>\n</DisclosureGroup>',
    "Was that a plus?",
    "It blinked at me.",
  ],
  [
    "Choose",
    "Select",
    "4.91",
    '<Select label="City" defaultValue="hanoi" options={[{ value: "hanoi", label: "Hanoi" }, { value: "tokyo", label: "Tokyo" }]} />',
    "Nice crown.",
    "For now.",
  ],
  [
    "Choose",
    "Slider",
    "4.47",
    '<Slider label="Volume" defaultValue={60} formatValue={(v) => v + "%"} />',
    "He’s waiting for you.",
    "Almost there!",
  ],
  [
    "Choose",
    "Rating",
    "3.11",
    '<Rating label="Rate your stay" defaultValue={2} />',
    "One star? Alone?",
    "Give us five.",
  ],
  [
    "Enter",
    "PinInput",
    "3.77",
    '<PinInput label="Enter your code" length={4} status={status} onComplete={verify} />',
    "What’s the code?",
    "We can’t say.",
  ],
  [
    "Enter",
    "Stepper",
    "2.93",
    '<Stepper label="Guests" defaultValue={2} min={0} max={5} />',
    "One more drop?",
    "I’m full.",
  ],
  [
    "Enter",
    "TextField",
    "2.79",
    '<TextField label="Name" face onValueChange={setName} />',
    "You have a name?",
    "Call me Dot.",
  ],
  [
    "Enter",
    "SearchField",
    "3.76",
    '<SearchField label="Find a control" onValueChange={search} status="found" count={3} />',
    "Found me?",
    "You’re hard to miss.",
  ],
  [
    "Enter",
    "PasswordField",
    "3.03",
    '<PasswordField label="Password" help="Try the reveal button" />',
    "I won’t look.",
    "Then close BOTH eyes.",
  ],
  [
    "Enter",
    "FileUpload",
    "4.68",
    '<FileUpload label="Add a file" files={files} onFiles={add} onRemove={remove} />',
    "Lift off!",
    "See you in orbit.",
  ],
  [
    "Tell",
    "Loading",
    "1.99",
    '<Loading label="Loading…" done={ready} doneLabel="Ready" />',
    "Are we there yet?",
    "Still juggling.",
  ],
  [
    "Tell",
    "Progress",
    "2.42",
    '<Progress label="Export" value={percent} text={percent + "%"} />',
    "No safety net?",
    "HOLD ON!",
  ],
  ["Tell", "Notice", "2.04", '<Notice tone="success">Changes saved</Notice>', "Nice hat.", "It came with the job."],
  ["Tell", "StatusBadge", "1.90", '<StatusBadge tone="success">Online</StatusBadge>', "You still there?", "Signal’s a bit spotty."],
  [
    "Tell",
    "EmptyState",
    "2.76",
    '<EmptyState title="Inbox zero" text="Nothing to read." />',
    "I’ll stay.",
    "Now it’s less empty.",
  ],
  [
    "Tell",
    "Toaster",
    "4.73",
    '<Toaster />\n// Once at the app root. Then, in a handler…\ntoast.success("Changes saved")',
    "Going up?",
    "Just popping in.",
  ],
  ["Write", "Heading", "2.58", "<Heading level={3} dot>Hello world</Heading>", "Big entrance!", "I get top billing."],
  ["Write", "RisingText", "2.58", "<RisingText>Up and away</RisingText>", "Going my way?", "Only up."],
  ["Write", "RollingText", "2.58", "<RollingText>{count}</RollingText>", "On a roll?", "Count on it."],
  [
    "Write",
    "Highlight",
    "2.58",
    '<Highlight tone="primary">Worth a look</Highlight>',
    "Spotlight?",
    "You’re glowing.",
  ],
] as const;

export const catalog = examples.map(([group, name, size, code, call, reply]) => ({
  group,
  name,
  size,
  code,
  call,
  reply,
  slug: name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase(),
}));

const mockFiles = [
  { name: "ink-demo.mp4", size: 8_600_000 },
  { name: "release-notes.pdf", size: 241_000 },
  { name: "design-tokens.json", size: 12_000 },
  { name: "spring-bench.csv", size: 58_000 },
];

type PreviewFile = UploadFile & { started: number; fail: boolean };

function Upload() {
  const [files, set] = useState<PreviewFile[]>([]);
  const serial = useRef(0);
  const sample = useRef(0);
  const busy = files.some((file) => file.status === "uploading");
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      set((list) => list.map((file) => {
        if (file.status !== "uploading") return file;
        const limit = file.fail ? 46 : 100;
        const progress = Math.min(limit, Math.floor((now - file.started) / 13));
        const status = progress < limit ? "uploading" : file.fail ? "failed" : "done";
        return { ...file, progress, status };
      }));
    }, 32);
    return () => clearInterval(timer);
  }, [busy]);

  const add = (items: Pick<File, "name" | "size">[], fail = false) => {
    const started = performance.now();
    const batch = items.map<PreviewFile>(({ name, size }) => ({
      id: String(++serial.current), name, size, started, fail, progress: 0, status: "uploading",
    }));
    set((list) => [...list, ...batch]);
  };
  const simulate = (fail: boolean) => add([mockFiles[sample.current++ % mockFiles.length]], fail);
  const retry = (id: string) => {
    const started = performance.now();
    set((list) => list.map((file) => file.id !== id ? file :
      { ...file, started, fail: false, progress: 0, status: "uploading" }));
  };
  return (
    <>
      <FileUpload
        label="Add a file"
        hint="Local preview only"
        files={files}
        onFiles={add}
        onRetry={retry}
        labels={{ retry: "Retry" }}
        onRemove={(id) => set((list) => list.filter((file) => file.id !== id))}
      />
      <div className="options demo-options" role="group" aria-label="Simulate file transfers">
        <button onClick={() => simulate(false)}>+ Simulate upload</button>
        <button onClick={() => simulate(true)}>+ Simulate fail</button>
        <button disabled={!files.length} onClick={() => set([])}>Clear</button>
      </div>
    </>
  );
}

const descriptions: Record<(typeof catalog)[number]["name"], string> = {
  ActionButton: "save and confirm", CopyButton: "clipboard command", DeleteButton: "hold to remove undo",
  LoadMoreButton: "fetch next page", Switch: "spring toggle sound", PlainSwitch: "toggle alerts",
  DayNightSwitch: "theme light dark", Checkbox: "check task complete", Tabs: "spring sliding selection",
  Disclosure: "expand collapse accordion details", Select: "dropdown listbox menu options",
  Slider: "range thumb drag percentage", Rating: "stars score feedback review",
  PinInput: "otp code digits verification", Stepper: "counter quantity increment decrement",
  TextField: "name input validation", SearchField: "find results",
  PasswordField: "secret reveal", FileUpload: "drag and drop files", Loading: "spinner busy ready",
  Progress: "export percentage", Notice: "warning error message", StatusBadge: "online offline",
  EmptyState: "inbox zero", Toaster: "notification", Heading: "title", RisingText: "spring entrance",
  RollingText: "animated counter", Highlight: "emphasis marker",
};

function Search() {
  const [request, submit] = useState({ value: "" });
  const [results, setResults] = useState<typeof catalog | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const search = (value: string) => {
    submit({ value });
    setResults(null);
  };
  const query = request.value.trim().toLowerCase();
  useEffect(() => {
    if (!query) return;
    const timer = window.setTimeout(() => {
      setResults(catalog.filter(({ name, group, slug }) =>
        [name, group, slug.replaceAll("-", " "), descriptions[name]].some((text) => text.toLowerCase().includes(query))));
    }, 2000);
    return () => clearTimeout(timer);
  }, [request, query]);
  const status = !query ? "idle" : !results ? "searching" : results.length ? "found" : "empty";
  useEffect(() => {
    if (status === "empty" || status === "found") {
      input.current?.dispatchEvent(new Event("search-settled", { bubbles: true }));
    }
  }, [status]);
  return (
    <>
      <SearchField ref={input} label="Find a control" placeholder="Try switch" value={request.value}
        onValueChange={search} status={status} count={results?.length} />
      <div className="matches" aria-label="Search results">
        {status === "searching" && "Searching…"}
        {status === "empty" && "No matching controls"}
        {results?.slice(0, 4).map(({ name, slug }) => <a key={slug} href={"#" + slug}>{name}</a>)}
      </div>
      <div className="options demo-options" role="group" aria-label="Sample searches">
        {["switch", "spring", "delete", "xyz"].map((term) => (
          <button key={term} aria-pressed={query === term} onClick={() => search(term)}>
            {term === "xyz" ? "xyz (no match)" : term}
          </button>
        ))}
        <button disabled={!request.value} onClick={() => search("")}>Clear</button>
      </div>
    </>
  );
}

const notices = {
  info: "240 Hz springs sleep at 0% idle CPU.",
  success: "All 69 tests passed.",
  warning: "Storage is 92% full.",
  error: "Deploy failed — rolled back safely.",
  working: "Syncing workspace tokens…",
  waiting: "Waiting for reviewer approval…",
} satisfies Record<NoticeTone, string>;

function Tones() {
  const [tone, select] = useState<NoticeTone>("info");
  return (
    <>
      <Notice tone={tone}>{notices[tone]}</Notice>
      <div className="options demo-options" role="group" aria-label="Notice tone">
        {(Object.keys(notices) as NoticeTone[]).map((name) => (
          <button key={name} aria-pressed={name === tone} onClick={() => select(name)}>{name}</button>
        ))}
      </div>
    </>
  );
}

function PinDemo() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<PinStatus>("idle");
  const check = (val: string) => {
    setCode(val);
    if (val.trim().length < 4) {
      setStatus("idle");
      return;
    }
    setStatus(val === "1234" ? "valid" : "error");
  };
  return (
    <>
      <PinInput
        label="Enter your code"
        length={4}
        value={code}
        onValueChange={check}
        status={status}
        error={status === "error" ? "Wrong code. Try 1234." : undefined}
        help={status === "valid" ? "Code accepted." : "Try 1234, or any other code."}
      />
      <div className="options demo-options" role="group" aria-label="Test PIN states">
        <button onClick={() => check("1234")}>Valid (1234)</button>
        <button onClick={() => check("9999")}>Wrong (9999)</button>
        <button disabled={!code} onClick={() => check("")}>Clear</button>
      </div>
    </>
  );
}

function Demo({ name, dark, setDark }: Theme & { name: string }) {
  const [value, set] = useState("");
  const [cycle, next] = useState(0);
  const [busy, start] = useState(false);
  const [percent, progress] = useState(35);
  useEffect(() => {
    if (!busy) return;
    if (name === "Progress") {
      const startAt = performance.now() + 550;
      const timer = setInterval(() => {
        progress(Math.min(100, Math.max(0, Math.round((performance.now() - startAt) / 24))));
      }, 48);
      return () => clearInterval(timer);
    }
    const timer = setTimeout(() => start(false), name === "Loading" ? 3400 : 1450);
    return () => clearTimeout(timer);
  }, [name, busy]);
  useEffect(() => {
    if (percent === 100) start(false);
  }, [percent]);
  const repeat = (content: ReactNode, text = "Replay", run = () => next(cycle + 1)) => (
    <>
      {content}
      <button className="repeat" disabled={busy} onClick={run}>
        <Icon name="again" />
        {text}
      </button>
    </>
  );
  switch (name) {
    case "ActionButton":
      return (
        <ActionButton onAction={() => new Promise((resolve) => setTimeout(resolve, 1350))} doneLabel="Saved">
          Save changes
        </ActionButton>
      );
    case "CopyButton":
      return <CopyButton value={install}>Copy command</CopyButton>;
    case "DeleteButton":
      return <DeleteButton holdMs={1200}>Hold to delete</DeleteButton>;
    case "LoadMoreButton":
      return <LoadMoreButton loading={busy} onLoad={() => start(true)} />;
    case "Switch":
      return <Switch aria-label="Sound" size="large" />;
    case "PlainSwitch":
      return <PlainSwitch aria-label="Alerts" size="large" defaultChecked />;
    case "DayNightSwitch":
      return <DayNightSwitch aria-label="Dark mode" size="large" checked={dark} onCheckedChange={setDark} />;
    case "Checkbox":
      return <Checkbox strike>Walk the dog</Checkbox>;
    case "Tabs":
      return <Tabs label="Period" items={["Day", "Week", "Month"].map((label) => ({ value: label, label }))} />;
    case "Disclosure":
      return (
        <DisclosureGroup style={{ width: "100%" }}>
          <Disclosure summary="Shipping">Orders leave within one day and arrive in two to four days.</Disclosure>
          <Disclosure summary="Returns">Send it back within 30 days. We pay for the return label.</Disclosure>
          <Disclosure summary="Warranty">Every product is covered for two years, parts and labor included.</Disclosure>
        </DisclosureGroup>
      );
    case "Select":
      return (
        <Select
          label="City"
          defaultValue="hanoi"
          options={[
            { value: "hanoi", label: "Hanoi" },
            { value: "tokyo", label: "Tokyo" },
            { value: "london", label: "London" },
            { value: "mars", label: "Mars", description: "Opens in 2040", disabled: true },
          ]}
        />
      );
    case "Slider":
      return <Slider label="Volume" defaultValue={60} formatValue={(v) => `${v}%`} />;
    case "Rating":
      return <Rating label="Rate your stay" defaultValue={2} />;
    case "PinInput":
      return <PinDemo />;
    case "Stepper":
      return <Stepper label="Guests" defaultValue={2} min={0} max={5} />;
    case "TextField":
      return (
        <TextField
          label="Name"
          face
          placeholder="Try Ink"
          onValueChange={set}
          status={value.trim() ? "valid" : "idle"}
        />
      );
    case "SearchField":
      return <Search />;
    case "PasswordField":
      return <PasswordField label="Password" defaultValue="secret" autoComplete="off" help="Try the reveal button" />;
    case "FileUpload":
      return <Upload />;
    case "Loading":
      return repeat(<Loading label="Loading…" done={!busy} doneLabel="Ready" />, "Load again", () => start(true));
    case "Progress":
      return repeat(
        <Progress value={percent} label="Export" text={percent + "%"} active={busy} />,
        "Run export",
        () => {
          progress(0);
          start(true);
        },
      );
    case "Notice":
      return <Tones />;
    case "StatusBadge":
      return repeat(
        <StatusBadge tone={cycle % 2 ? "neutral" : "success"}>{cycle % 2 ? "Offline" : "Online"}</StatusBadge>,
        "Change status",
      );
    case "EmptyState":
      return repeat(<EmptyState key={cycle} title="Inbox zero" text="Nothing to read." />);
    case "Toaster":
      return (
        <button className="primary" onClick={() => toast.success("Changes saved")}>
          Show toast
        </button>
      );
    case "Heading":
      return repeat(
        <Heading level={3} key={cycle} dot>
          Hello world
        </Heading>,
      );
    case "RisingText":
      return repeat(<RisingText key={cycle}>Up and away</RisingText>);
    case "RollingText":
      return repeat(<RollingText>{128 + cycle * 37}</RollingText>, "Add 37");
    case "Highlight":
      return repeat(
        <Highlight tone="primary" key={cycle}>
          Worth a look
        </Highlight>,
      );
  }
}

function Drawer({ entry }: { entry: (typeof catalog)[number] }) {
  const [registry, select] = useState(false);
  const cmd = registry ? "npx shadcn add https://nghson2812.github.io/tact-kit/r/ink-" + entry.slug + ".json" : install;
  const imports = entry.name === "Toaster" ? "Toaster, toast" : entry.name;
  const code =
    (registry
      ? ""
      : "import { " + imports + ' } from "@tact-kit/motion";\nimport "@tact-kit/motion/styles.css";\n\n') +
    entry.code;
  return (
    <details>
      <summary data-ledge={entry.slug + "-code"}>
        <Icon name="code" />
        Code &amp; props
        <Icon name="plus" />
      </summary>
      <div className="drawer">
        <div className="options">
          {["npm", "shadcn"].map((s, i) => (
            <button key={s} aria-pressed={registry === !!i} onClick={() => select(!!i)}>
              {s}
            </button>
          ))}
        </div>
        <Clipboard text={cmd} />
        <Clipboard text={code} />
      </div>
    </details>
  );
}

export function Gallery(theme: Theme) {
  const [group, filter] = useState("All");
  useEffect(() => {
    const reveal = () => {
      const slug = location.hash.slice(1);
      if (catalog.some((c) => c.slug === slug)) {
        filter("All");
        requestAnimationFrame(() => document.getElementById(slug)?.scrollIntoView());
      }
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return (
    <section id="controls">
      <div className="section-head">
        <h2>
          Controls <sup>{catalog.length}</sup>
        </h2>
        <span className="stats" data-ledge="stats">
          10.26 kB engine · 13.10 kB CSS
        </span>
      </div>
      <nav className="filters" data-ledge="filters" aria-label="Filter controls">
        {groups.map((g) => (
          <button key={g} aria-pressed={group === g} onClick={() => filter(g)}>
            {g}
            <small>
              {g === "All"
                ? catalog.length
                : catalog.filter((c) => c.group === g).length}
            </small>
          </button>
        ))}
      </nav>
      <div className="gallery">
        {catalog
          .filter((c) => group === "All" || group === c.group)
          .map((c) => (
            <article
              className="tile"
              id={c.slug}
              key={c.slug}
              data-ledge={c.slug}
              data-call={c.call}
              data-reply={c.reply}
            >
              <div className="tile-head">
                <a href={"#" + c.slug}>{c.name}</a>
                <small title="Gzipped size">{c.size} kB</small>
              </div>
              <div className={"sample " + c.group}>
                <span className="exchange" aria-hidden="true">{c.reply}</span>
                <Demo name={c.name} {...theme} />
              </div>
              <Drawer entry={c} />
            </article>
          ))}
      </div>
    </section>
  );
}
