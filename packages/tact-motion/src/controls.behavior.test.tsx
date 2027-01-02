import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import * as rootExports from "./index.ts";
import * as controlExports from "./controls/index.ts";
import * as engine from "./engine.ts";

const {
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
  Toaster,
  toast,
} = rootExports;

const { isSchedulerRunning, prefersReduced, segmentGraphemes, useReducedMotion } = engine;

const CONTROL_NAMES = [
  "ActionButton",
  "Checkbox",
  "CopyButton",
  "DayNightSwitch",
  "DeleteButton",
  "Disclosure",
  "DisclosureGroup",
  "EmptyState",
  "FileUpload",
  "Heading",
  "Highlight",
  "LoadMoreButton",
  "Loading",
  "Notice",
  "PasswordField",
  "PinInput",
  "PlainSwitch",
  "Progress",
  "Rating",
  "RisingText",
  "RollingText",
  "SearchField",
  "Select",
  "Slider",
  "StatusBadge",
  "Stepper",
  "Switch",
  "Tabs",
  "TextField",
  "Toaster",
] as const;

let previousMotion: string | null = null;

beforeEach(() => {
  previousMotion = document.documentElement.getAttribute("data-motion");
  // Ink scenes snap to their targets in tests unless a test removes this marker.
  document.documentElement.dataset.motion = "reduced";
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (previousMotion === null) delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = previousMotion;
});

describe("entrypoint exports", () => {
  it("exports all 30 Ink controls and toast from root and controls entrypoints", () => {
    const root = rootExports as Record<string, unknown>;
    const controls = controlExports as Record<string, unknown>;
    for (const name of CONTROL_NAMES) {
      expect(root[name], `root export ${name}`).toBeDefined();
      expect(controls[name], `controls export ${name}`).toBeDefined();
      expect(root[name]).toBe(controls[name]);
    }
    expect(root.toast).toBeDefined();
    expect(controls.toast).toBe(root.toast);
    expect(typeof toast.success).toBe("function");
    expect(typeof toast.info).toBe("function");
    expect(typeof toast.error).toBe("function");
    expect(typeof toast.dismiss).toBe("function");
  });

  it("exports Scene, Ink, spring helpers, and scheduler from the engine entrypoint", () => {
    expect(typeof engine.Scene).toBe("function");
    expect(typeof engine.Ink).toBe("function");
    for (const name of ["createSpring", "stepSpring", "snapSpring", "isSpringSettled", "clamp", "mix", "smoothstep"] as const) {
      expect(typeof engine[name], `spring export ${name}`).toBe("function");
    }
    expect(typeof engine.wakeScheduler).toBe("function");
    expect(typeof engine.isSchedulerRunning).toBe("function");
    expect(typeof engine.mergeRefs).toBe("function");
    expect(typeof engine.composeHandlers).toBe("function");
    expect(typeof engine.setInert).toBe("function");
    expect(typeof engine.segmentGraphemes).toBe("function");
  });
});

describe("ref forwarding", () => {
  it("forwards caller refs to real DOM elements for every ref-forwarding control", () => {
    const cases: Array<[string, React.ReactElement, React.RefObject<HTMLElement | null>, string, string]> = [];

    const actionRef = React.createRef<HTMLButtonElement>();
    const switchRef = React.createRef<HTMLButtonElement>();
    const checkboxRef = React.createRef<HTMLInputElement>();
    const textRef = React.createRef<HTMLInputElement>();
    const passwordRef = React.createRef<HTMLInputElement>();
    const searchRef = React.createRef<HTMLInputElement>();
    const tabsRef = React.createRef<HTMLDivElement>();
    const disclosureRef = React.createRef<HTMLDivElement>();
    const headingRef = React.createRef<HTMLElement>();
    const toasterRef = React.createRef<HTMLElement>();

    cases.push(
      ["ActionButton", <ActionButton ref={actionRef} onAction={async () => {}}>Save</ActionButton>, actionRef, "BUTTON", "tm-action"],
      ["Switch", <Switch ref={switchRef} aria-label="Daily" />, switchRef, "BUTTON", "tm-switch"],
      ["Checkbox", <Checkbox ref={checkboxRef}>Water</Checkbox>, checkboxRef, "INPUT", "tm-checkbox"],
      ["TextField", <TextField ref={textRef} label="Email" />, textRef, "INPUT", "tm-entry"],
      ["PasswordField", <PasswordField ref={passwordRef} label="Password" />, passwordRef, "INPUT", "tm-password"],
      ["SearchField", <SearchField ref={searchRef} label="Search" />, searchRef, "INPUT", "tm-search"],
      ["Tabs", <Tabs ref={tabsRef} label="Views" items={[{ value: "a", label: "A" }]} />, tabsRef, "DIV", "tm-tabs"],
      ["Disclosure", <Disclosure ref={disclosureRef} summary="More">Body</Disclosure>, disclosureRef, "DIV", "tm-fold"],
      ["Heading", <Heading ref={headingRef}>Hello</Heading>, headingRef, "HEADER", "tm-heading"],
      ["Toaster", <Toaster ref={toasterRef} />, toasterRef, "SECTION", "tm-toaster"],
    );

    for (const [name, element, ref, tagName, className] of cases) {
      const { container, unmount } = render(element);
      const node = ref.current;
      expect(node, `${name} ref`).toBeTruthy();
      expect(node, `${name} ref`).toBeInstanceOf(HTMLElement);
      expect(node?.tagName, `${name} tag`).toBe(tagName);
      expect(node?.isConnected, `${name} connected`).toBe(true);
      expect(node?.textContent, `${name} rendered`).toBeDefined();
      expect(container.querySelector(`.${className.split(" ")[0]}`), `${name} root`).toBeTruthy();
      unmount();
    }
  });
});

describe("handler composition", () => {
  it("CopyButton calls caller onClick and still copies", async () => {
    const onClick = vi.fn();
    const copy = vi.fn(async () => {});
    const { container } = render(<CopyButton value="abc" copy={copy} onClick={onClick}>Copy</CopyButton>);
    const button = container.querySelector("button.tm-copy") as HTMLButtonElement;
    await act(async () => {
      fireEvent.click(button);
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(copy).toHaveBeenCalledWith("abc");
    expect(button.dataset.state).toBe("copied");
  });

  it("DeleteButton calls caller onClick and onKeyDown alongside internal handling", () => {
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    const { container } = render(
      <DeleteButton onClick={onClick} onKeyDown={onKeyDown} holdMs={20}>Remove</DeleteButton>,
    );
    const button = container.querySelector("button.tm-delete") as HTMLButtonElement;
    fireEvent.click(button, { detail: 1 });
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, { key: "Enter" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(button, { key: "Enter" });
  });

  it("Switch calls caller onClick and onKeyDown and toggles itself", () => {
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    render(<Switch onClick={onClick} onKeyDown={onKeyDown} aria-label="Daily" />);
    const sw = screen.getByRole("switch");
    expect(sw.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sw);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(sw, { key: "Enter" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it("SearchField calls caller onChange and onKeyDown while Escape clears", () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn();
    render(<SearchField label="Notes" defaultValue="cats" onChange={onChange} onKeyDown={onKeyDown} />);
    const input = screen.getByRole("searchbox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "dogs" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input.value).toBe("dogs");
    expect(screen.getByRole("button", { name: "Clear notes" })).toBeTruthy();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(input.value).toBe("");
    expect(screen.queryByRole("button", { name: "Clear notes" })).toBeNull();
  });

  it("PasswordField calls caller onChange and onKeyDown alongside internal handling", () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn();
    render(<PasswordField label="Password" onChange={onChange} onKeyDown={onKeyDown} />);
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "secret" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input.value).toBe("secret");
    fireEvent.keyDown(input, { key: "Tab" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it("ActionButton calls caller onClick and starts onAction", async () => {
    const onClick = vi.fn();
    const onAction = vi.fn(async () => {});
    const { container } = render(<ActionButton onClick={onClick} onAction={onAction}>Save</ActionButton>);
    const button = container.querySelector("button.tm-action") as HTMLButtonElement;
    await act(async () => {
      fireEvent.click(button);
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe("uncontrolled and controlled state flows", () => {
  it("Switch supports defaultChecked and controlled checked", () => {
    const onCheckedChange = vi.fn();
    const first = render(<Switch defaultChecked onCheckedChange={onCheckedChange} aria-label="Daily" />);
    const sw = screen.getByRole("switch");
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw);
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    first.unmount();

    const controlledChange = vi.fn();
    render(<Switch checked={false} onCheckedChange={controlledChange} aria-label="Daily" />);
    const controlled = screen.getByRole("switch");
    expect(controlled.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(controlled);
    expect(controlledChange).toHaveBeenCalledWith(true);
    expect(controlled.getAttribute("aria-checked")).toBe("false");
  });

  it("Checkbox supports defaultChecked and controlled checked", () => {
    const onCheckedChange = vi.fn();
    const first = render(<Checkbox defaultChecked onCheckedChange={onCheckedChange}>Water</Checkbox>);
    const input = first.container.querySelector("input[type=checkbox]") as HTMLInputElement;
    expect(input.checked).toBe(true);
    fireEvent.click(input);
    expect(input.checked).toBe(false);
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    first.unmount();

    const controlledChange = vi.fn();
    render(<Checkbox checked={false} onCheckedChange={controlledChange}>Water</Checkbox>);
    const controlled = screen.getByRole("checkbox") as HTMLInputElement;
    expect(controlled.checked).toBe(false);
    fireEvent.click(controlled);
    expect(controlledChange).toHaveBeenCalledWith(true);
    expect(controlled.checked).toBe(false);
  });

  it("TextField supports defaultValue and controlled value", () => {
    const onValueChange = vi.fn();
    const first = render(<TextField label="Email" defaultValue="a@b.test" onValueChange={onValueChange} />);
    const input = screen.getByLabelText("Email") as HTMLInputElement;
    expect(input.value).toBe("a@b.test");
    fireEvent.change(input, { target: { value: "new@b.test" } });
    expect(input.value).toBe("new@b.test");
    expect(onValueChange).toHaveBeenLastCalledWith("new@b.test");
    first.unmount();

    const controlledChange = vi.fn();
    render(<TextField label="Email" value="fixed" onValueChange={controlledChange} />);
    const controlled = screen.getByLabelText("Email") as HTMLInputElement;
    fireEvent.change(controlled, { target: { value: "changed" } });
    expect(controlledChange).toHaveBeenCalledWith("changed");
    expect(controlled.value).toBe("fixed");
  });

  it("SearchField supports defaultValue and controlled value", () => {
    const onValueChange = vi.fn();
    const first = render(<SearchField label="Search" defaultValue="cats" onValueChange={onValueChange} />);
    const input = screen.getByRole("searchbox") as HTMLInputElement;
    expect(input.value).toBe("cats");
    fireEvent.change(input, { target: { value: "dogs" } });
    expect(input.value).toBe("dogs");
    expect(onValueChange).toHaveBeenLastCalledWith("dogs");
    first.unmount();

    const controlledChange = vi.fn();
    render(<SearchField label="Search" value="fixed" onValueChange={controlledChange} />);
    const controlled = screen.getByRole("searchbox") as HTMLInputElement;
    fireEvent.change(controlled, { target: { value: "changed" } });
    expect(controlledChange).toHaveBeenCalledWith("changed");
    expect(controlled.value).toBe("fixed");
  });

  it("PasswordField supports defaultValue and controlled value", () => {
    const onValueChange = vi.fn();
    const first = render(<PasswordField label="Password" defaultValue="secret" onValueChange={onValueChange} />);
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    expect(input.value).toBe("secret");
    expect(input.type).toBe("password");
    fireEvent.change(input, { target: { value: "newpass" } });
    expect(input.value).toBe("newpass");
    expect(onValueChange).toHaveBeenLastCalledWith("newpass");
    first.unmount();

    const controlledChange = vi.fn();
    render(<PasswordField label="Password" value="fixed" onValueChange={controlledChange} />);
    const controlled = screen.getByLabelText("Password") as HTMLInputElement;
    fireEvent.change(controlled, { target: { value: "changed" } });
    expect(controlledChange).toHaveBeenCalledWith("changed");
    expect(controlled.value).toBe("fixed");
  });

  it("Tabs supports defaultValue and controlled value", () => {
    const items = [
      { value: "a", label: "Alpha", panel: "Panel A" },
      { value: "b", label: "Beta", panel: "Panel B" },
    ];
    const onValueChange = vi.fn();
    const first = render(<Tabs label="Views" defaultValue="b" onValueChange={onValueChange} items={items} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("Panel B");
    fireEvent.click(tabs[0]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("Panel A");
    expect(onValueChange).toHaveBeenCalledWith("a");
    first.unmount();

    const controlledChange = vi.fn();
    render(<Tabs label="Views" value="b" onValueChange={controlledChange} items={items} />);
    const controlledTabs = screen.getAllByRole("tab");
    fireEvent.click(controlledTabs[0]);
    expect(controlledChange).toHaveBeenCalledWith("a");
    expect(controlledTabs[1].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("Panel B");
  });

  it("Disclosure supports defaultOpen and controlled open", () => {
    const onOpenChange = vi.fn();
    const first = render(<Disclosure summary="Why?" defaultOpen onOpenChange={onOpenChange}>Because.</Disclosure>);
    const button = screen.getByRole("button", { name: "Why?" });
    const panel = first.container.querySelector(".tm-fold-blind") as HTMLElement;
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(panel.hasAttribute("inert")).toBe(false);
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hasAttribute("inert")).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    first.unmount();

    const controlledChange = vi.fn();
    render(<Disclosure summary="Why?" open={false} onOpenChange={controlledChange}>Because.</Disclosure>);
    const controlled = screen.getByRole("button", { name: "Why?" });
    fireEvent.click(controlled);
    expect(controlledChange).toHaveBeenCalledWith(true);
    expect(controlled.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("DeleteButton audit fixes", () => {
  it("keeps Vietnamese combining diacritics in whole graphemes", () => {
    const text = "Xóa dữ liệu";
    const { container, unmount } = render(<DeleteButton>{text}</DeleteButton>);
    const letters = [...container.querySelectorAll(".tm-word > span")].map((node) => node.textContent ?? "");
    expect(letters.join("")).toBe(text);
    expect(letters).toEqual(segmentGraphemes(text));
    expect(letters.some((letter) => /^[\p{M}\u200d\ufe0f]+$/u.test(letter))).toBe(false);
    unmount();

    const decomposed = "Xo\u0301a du\u031b\u0303 lie\u0323\u0302u";
    const second = render(<DeleteButton>{decomposed}</DeleteButton>);
    const segments = [...second.container.querySelectorAll(".tm-word > span")].map((node) => node.textContent ?? "");
    expect(segments).toEqual(segmentGraphemes(decomposed));
    expect(segments.some((segment) => /^[\p{M}\u200d\ufe0f]+$/u.test(segment))).toBe(false);
  });

  it("keeps a ZWJ family emoji in one piece", () => {
    const emoji = "👨‍👩‍👧‍👦";
    const { container } = render(<DeleteButton>{emoji}</DeleteButton>);
    const letters = [...container.querySelectorAll(".tm-word > span")].map((node) => node.textContent);
    expect(letters).toHaveLength(1);
    expect(letters[0]).toBe(emoji);
  });

  it("does not block a desktop mouse right-click context menu", () => {
    const { container } = render(<DeleteButton>Remove</DeleteButton>);
    const button = container.querySelector("button.tm-delete") as HTMLButtonElement;
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    button.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("triggers onDelete after a hold and onUndo from the undo state", async () => {
    const onDelete = vi.fn();
    const onUndo = vi.fn();
    const { container } = render(
      <DeleteButton holdMs={30} onDelete={onDelete} onUndo={onUndo}>Remove</DeleteButton>,
    );
    const button = container.querySelector("button.tm-delete") as HTMLButtonElement;
    fireEvent.pointerDown(button, {
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
      pointerId: 1,
      clientX: 20,
      clientY: 20,
    });
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(button.dataset.state).toBe("deleted");
    }, { timeout: 2000 });
    expect(button.getAttribute("aria-label")).toBe("Undo");

    fireEvent.pointerUp(button, { pointerType: "mouse", button: 0, isPrimary: true, pointerId: 1 });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    await act(async () => {
      fireEvent.click(button, { detail: 1 });
    });
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(button.dataset.state).toBe("ready");
  });
});

describe("ActionButton and LoadMoreButton lifecycles", () => {
  it("ActionButton onAction(finish) resolves finish() cleanly and only once", async () => {
    let first: Promise<void> | undefined;
    let second: Promise<void> | undefined;
    let resolved = false;
    const onAction = vi.fn(async (finish: () => Promise<void>) => {
      first = finish();
      second = finish();
      expect(second).toBe(first);
      await first;
      resolved = true;
    });
    const { container } = render(<ActionButton onAction={onAction}>Save</ActionButton>);
    const button = container.querySelector("button.tm-action") as HTMLButtonElement;
    await act(async () => {
      fireEvent.click(button);
    });
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(first).toBeInstanceOf(Promise);
    expect(resolved).toBe(false);
    expect(button.dataset.state).toBe("done");
    await waitFor(() => expect(resolved).toBe(true), { timeout: 3000 });
    expect(button.dataset.state).toBe("done");
  });

  it("LoadMoreButton respects disabled and calls onFinished after loading ends", async () => {
    const onLoad = vi.fn();
    const onFinished = vi.fn();
    const view = render(
      <LoadMoreButton loading={false} onLoad={onLoad} onFinished={onFinished} disabled />,
    );
    const button = view.container.querySelector("button.tm-more") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onLoad).not.toHaveBeenCalled();

    view.rerender(<LoadMoreButton loading={false} onLoad={onLoad} onFinished={onFinished} />);
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(onLoad).toHaveBeenCalledTimes(1);

    view.rerender(<LoadMoreButton loading onLoad={onLoad} onFinished={onFinished} />);
    expect(button.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(button);
    expect(onLoad).toHaveBeenCalledTimes(1);

    view.rerender(<LoadMoreButton loading={false} onLoad={onLoad} onFinished={onFinished} />);
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1), { timeout: 3000 });
  });
});

describe("Disclosure inert behavior", () => {
  it("sets the real inert attribute on a closed panel and removes it when opened", () => {
    const { container } = render(<Disclosure summary="Details">Hidden body</Disclosure>);
    const button = screen.getByRole("button", { name: "Details" });
    const panel = container.querySelector(".tm-fold-blind") as HTMLElement;
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hasAttribute("inert")).toBe(true);
    expect(panel.inert).toBe(true);

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(panel.hasAttribute("inert")).toBe(false);
    expect(panel.inert).toBe(false);

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hasAttribute("inert")).toBe(true);
  });

  it("disabled blocks toggling", () => {
    const onOpenChange = vi.fn();
    render(<Disclosure summary="Details" disabled onOpenChange={onOpenChange}>Hidden body</Disclosure>);
    const button = screen.getByRole("button", { name: "Details" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("DisclosureGroup", () => {
  const cards = (
    <>
      <Disclosure summary="One">A</Disclosure>
      <Disclosure summary="Two">B</Disclosure>
    </>
  );
  const states = () => screen.getAllByRole("button").map((button) => button.getAttribute("aria-expanded"));

  it("closes the open card when another one opens", () => {
    render(<DisclosureGroup>{cards}</DisclosureGroup>);
    fireEvent.click(screen.getByRole("button", { name: "One" }));
    expect(states()).toEqual(["true", "false"]);
    fireEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(states()).toEqual(["false", "true"]);
  });

  it("keeps several cards open with multiple", () => {
    render(<DisclosureGroup multiple>{cards}</DisclosureGroup>);
    fireEvent.click(screen.getByRole("button", { name: "One" }));
    fireEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(states()).toEqual(["true", "true"]);
  });

  it("keeps a nested card inside its own parts", () => {
    render(<Disclosure summary="Outer" defaultOpen><Disclosure summary="Inner">Deep</Disclosure></Disclosure>);
    fireEvent.click(screen.getByRole("button", { name: "Inner" }));
    expect(states()).toEqual(["true", "true"]);
    fireEvent.click(screen.getByRole("button", { name: "Inner" }));
    expect(states()).toEqual(["true", "false"]);
  });
});

describe("Select", () => {
  const options = [
    { value: "a", label: "Hanoi" },
    { value: "b", label: "Mars", disabled: true },
    { value: "c", label: "London" },
  ];

  it("chooses with the keyboard, skips disabled options, and reports the change", () => {
    const onValueChange = vi.fn();
    const { container } = render(<Select label="City" defaultValue="a" options={options} onValueChange={onValueChange} />);
    const field = screen.getByLabelText("City", { selector: "button" });
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(field.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    const active = container.querySelector(`[id="${field.getAttribute("aria-activedescendant")}"]`);
    expect(active?.textContent).toBe("London");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("c");
    expect(field.getAttribute("aria-expanded")).toBe("false");
    expect(field.textContent).toBe("London");
  });

  it("keeps the value of a parent that refuses a change", () => {
    const { container } = render(<Select label="City" value="a" options={options} />);
    const field = screen.getByLabelText("City", { selector: "button" });
    fireEvent.click(field);
    fireEvent.click(container.querySelectorAll('[role="option"]')[2]!);
    expect(field.textContent).toBe("Hanoi");
    fireEvent.click(field);
    fireEvent.keyDown(field, { key: "Escape" });
    expect(field.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("Slider", () => {
  it("moves with the keyboard and stays inside its limits", () => {
    const onValueChange = vi.fn();
    render(<Slider label="Volume" defaultValue={90} step={5} onValueChange={onValueChange} formatValue={(v) => `${v}%`} />);
    const slider = screen.getByRole("slider", { name: "Volume" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider.getAttribute("aria-valuetext")).toBe("95%");
    fireEvent.keyDown(slider, { key: "End" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider.getAttribute("aria-valuenow")).toBe("100");
    fireEvent.keyDown(slider, { key: "Home" });
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([95, 100, 0]);
  });
});

describe("Rating", () => {
  it("supports clicks, arrow keys, and another number of stars", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Rating label="Rate" onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "4 of 5 stars" }));
    fireEvent.keyDown(screen.getByRole("radio", { name: "4 of 5 stars" }), { key: "ArrowRight" });
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([4, 5]);
    expect(screen.getByRole("radio", { name: "5 of 5 stars" }).getAttribute("aria-checked")).toBe("true");
    rerender(<Rating label="Rate" max={3} onValueChange={onValueChange} />);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
  });
});

describe("PinInput", () => {
  it("fills from a paste, completes once, and hides the digits by default", () => {
    const onComplete = vi.fn();
    render(<PinInput label="Code" onComplete={onComplete} />);
    const boxes = screen.getAllByLabelText(/^Digit/) as HTMLInputElement[];
    fireEvent.paste(boxes[0]!, { clipboardData: { getData: () => "12 34" } });
    expect(boxes.map((box) => box.value).join("")).toBe("1234");
    expect(boxes.every((box) => box.type === "password")).toBe(true);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
  });

  it("deletes one digit and announces a wrong code", () => {
    const onValueChange = vi.fn();
    render(<PinInput label="Code" defaultValue="1234" mask={false} error="Wrong code" onValueChange={onValueChange} />);
    const boxes = screen.getAllByLabelText(/^Digit/) as HTMLInputElement[];
    expect(boxes[0]!.type).toBe("text");
    fireEvent.keyDown(boxes[3]!, { key: "Backspace" });
    expect(onValueChange).toHaveBeenCalledWith("123");
    expect(screen.getByRole("alert").textContent).toBe("Wrong code");
    expect(boxes[0]!.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("Stepper", () => {
  it("counts, keeps decimals exact, and refuses at the limit", () => {
    const onValueChange = vi.fn();
    const { container } = render(<Stepper label="Dose" defaultValue={0.1} step={0.1} min={0} max={0.3} onValueChange={onValueChange} />);
    const more = screen.getByRole("button", { name: "Increase" });
    for (let i = 0; i < 3; i++) fireEvent.click(more);
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([0.2, 0.3]);
    expect(more.getAttribute("aria-disabled")).toBe("true");
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("0.3");
  });
});

describe("PasswordField audit fixes", () => {
  it("toggles aria-pressed and aria-controls, and wires error/help states", () => {
    const view = render(
      <PasswordField id="pw" label="Password" error="Too short" help="Use 8+ characters" />,
    );
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    const reveal = screen.getByRole("button", { name: "Show password" });
    expect(input.id).toBe("pw");
    expect(input.type).toBe("password");
    expect(reveal.getAttribute("aria-pressed")).toBe("false");
    expect(reveal.getAttribute("aria-controls")).toBe("pw");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("pw-error");
    expect(view.container.querySelector("#pw-error")?.textContent).toBe("Too short");

    fireEvent.click(reveal);
    expect(input.type).toBe("text");
    expect(reveal.getAttribute("aria-pressed")).toBe("true");
    expect(reveal.getAttribute("aria-label")).toBe("Hide password");
    fireEvent.click(reveal);
    expect(input.type).toBe("password");
    expect(reveal.getAttribute("aria-pressed")).toBe("false");

    view.rerender(<PasswordField id="pw" label="Password" help="Use 8+ characters" />);
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBe("pw-help");
    expect(view.container.querySelector("#pw-help")?.textContent).toBe("Use 8+ characters");
  });
});

describe("Toaster audit fixes", () => {
  it("renders toast.success messages and dismisses with Escape", async () => {
    const { container } = render(<Toaster />);
    act(() => {
      toast.success("Saved changes");
    });
    await waitFor(() => {
      expect(container.querySelector(".tm-toast-words")?.textContent).toBe("Saved changes");
    });
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Saved changes");

    await act(async () => {
      fireEvent.keyDown(document, { key: "Escape" });
    });
    await waitFor(() => expect(container.querySelectorAll(".tm-toast")).toHaveLength(0), { timeout: 3000 });
  });

  it("applies custom labels", async () => {
    const { container } = render(<Toaster labels={{ region: "Notifications", close: "Dismiss" }} />);
    const section = container.querySelector("section.tm-toaster") as HTMLElement;
    expect(section.getAttribute("aria-label")).toBe("Notifications");
    act(() => {
      toast.info("Heads up");
    });
    await waitFor(() => {
      expect(container.querySelector(".tm-toast-close")?.getAttribute("aria-label")).toBe("Dismiss");
    });
    await act(async () => {
      fireEvent.click(container.querySelector(".tm-toast-close") as HTMLButtonElement);
    });
    await waitFor(() => expect(container.querySelectorAll(".tm-toast")).toHaveLength(0), { timeout: 3000 });
  });

  it("keeps the SSR server snapshot empty with no cross-request leakage", async () => {
    const { container } = render(<Toaster />);
    let id = 0;
    act(() => {
      id = toast.success("Request A secret");
    });
    await waitFor(() => expect(container.querySelectorAll(".tm-toast")).toHaveLength(1));

    const html = renderToStaticMarkup(<Toaster />);
    expect(html).not.toContain("Request A secret");
    expect(html).not.toContain("<li");
    expect(renderToStaticMarkup(<Toaster labels={{ region: "Server" }} />)).toContain('aria-label="Server"');

    act(() => {
      toast.dismiss(id);
    });
    await waitFor(() => expect(container.querySelectorAll(".tm-toast")).toHaveLength(0), { timeout: 3000 });
  });
});

describe("Heading and RisingText reveal fallback", () => {
  it("reveals immediately when IntersectionObserver is absent", async () => {
    delete document.documentElement.dataset.motion;
    const saved = globalThis.IntersectionObserver;
    (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = undefined;
    try {
      const { container } = render(
        <>
          <Heading>Hello world</Heading>
          <RisingText>Hi there</RisingText>
        </>,
      );
      const heading = container.querySelector(".tm-heading") as HTMLElement;
      const rising = container.querySelector(".tm-rising") as HTMLElement;
      await waitFor(() => expect(heading.getAttribute("data-seen")).toBe("true"));
      await waitFor(() => expect(rising.getAttribute("data-seen")).toBe("true"));
    } finally {
      (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = saved;
    }
  });

  it("reveals after the fallback delay when IntersectionObserver never fires", async () => {
    delete document.documentElement.dataset.motion;
    vi.useFakeTimers();
    const savedObserver = globalThis.IntersectionObserver;
    class NeverIntersects {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }
    (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = NeverIntersects;
    const rectSpy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      width: 200,
      height: 24,
      top: 5000,
      bottom: 5024,
      left: 0,
      right: 200,
      x: 0,
      y: 5000,
      toJSON: () => ({}),
    } as DOMRect);
    try {
      const { container } = render(
        <>
          <Heading>Far away heading</Heading>
          <RisingText>Far away rising text</RisingText>
        </>,
      );
      const heading = container.querySelector(".tm-heading") as HTMLElement;
      const rising = container.querySelector(".tm-rising") as HTMLElement;
      expect(heading.getAttribute("data-seen")).toBe("false");
      expect(rising.getAttribute("data-seen")).toBe("false");
      await act(async () => {
        vi.advanceTimersByTime(900);
      });
      expect(heading.getAttribute("data-seen")).toBe("true");
      expect(rising.getAttribute("data-seen")).toBe("true");
    } finally {
      rectSpy.mockRestore();
      (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = savedObserver;
      vi.useRealTimers();
    }
  });
});

describe("Tabs keyboard navigation and disabled items", () => {
  it("skips disabled tabs with arrow keys and activates enabled tabs", () => {
    const onValueChange = vi.fn();
    const items = [
      { value: "a", label: "Alpha", panel: "Panel A" },
      { value: "b", label: "Beta", panel: "Panel B", disabled: true },
      { value: "c", label: "Gamma", panel: "Panel C" },
    ];
    render(<Tabs label="Views" defaultValue="a" onValueChange={onValueChange} items={items} />);
    const tabs = screen.getAllByRole("tab") as HTMLButtonElement[];
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
    expect(tabs[1].disabled).toBe(true);
    expect(tabs[0].getAttribute("tabindex")).toBe("0");
    expect(tabs[2].getAttribute("tabindex")).toBe("-1");

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenCalledWith("c");
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[2]);
    expect(screen.getByRole("tabpanel").textContent).toContain("Panel C");

    fireEvent.keyDown(tabs[2], { key: "ArrowLeft" });
    expect(onValueChange).toHaveBeenLastCalledWith("a");
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[0]);

    fireEvent.click(tabs[1]);
    expect(tabs[1].getAttribute("aria-selected")).toBe("false");
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("blocks activation when the whole group is disabled", () => {
    const onValueChange = vi.fn();
    const items = [
      { value: "a", label: "Alpha", panel: "Panel A" },
      { value: "b", label: "Beta", panel: "Panel B" },
    ];
    render(<Tabs label="Views" defaultValue="a" disabled onValueChange={onValueChange} items={items} />);
    const tabs = screen.getAllByRole("tab") as HTMLButtonElement[];
    expect(tabs.every((tab) => tab.disabled && tab.getAttribute("aria-disabled") === "true")).toBe(true);
    fireEvent.click(tabs[1]);
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("reduced motion", () => {
  it("prefersReduced and useReducedMotion respond to document data-motion", async () => {
    delete document.documentElement.dataset.motion;
    expect(prefersReduced()).toBe(false);

    function Probe() {
      const reduced = useReducedMotion();
      return <span data-testid="probe" data-reduced={String(reduced)} />;
    }
    const { getByTestId } = render(<Probe />);
    expect(getByTestId("probe").getAttribute("data-reduced")).toBe("false");

    await act(async () => {
      document.documentElement.dataset.motion = "reduced";
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(prefersReduced()).toBe(true);
    expect(getByTestId("probe").getAttribute("data-reduced")).toBe("true");

    await act(async () => {
      delete document.documentElement.dataset.motion;
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(prefersReduced()).toBe(false);
    expect(getByTestId("probe").getAttribute("data-reduced")).toBe("false");
  });
});

describe("screen reader status attributes", () => {
  it("Progress exposes aria-valuetext", () => {
    const first = render(<Progress label="Import" value={40} />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuetext")).toBe("40%");
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    first.unmount();

    render(<Progress label="Import" value={1} max={4} valueText="1 of 4 files" />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("1 of 4 files");
  });

  it("Notice picks role alert for error/warning and role status otherwise", () => {
    const cases = [
      ["error", "alert"],
      ["warning", "alert"],
      ["info", "status"],
      ["success", "status"],
    ] as const;
    for (const [tone, role] of cases) {
      const view = render(<Notice tone={tone}>Message</Notice>);
      expect(view.container.querySelector(".tm-notice")?.getAttribute("role")).toBe(role);
      view.unmount();
    }
  });

  it("TextField sets aria-busy while checking", () => {
    const view = render(<TextField label="Email" status="checking" />);
    const input = screen.getByLabelText("Email");
    expect(input.getAttribute("aria-busy")).toBe("true");
    view.rerender(<TextField label="Email" status="idle" />);
    expect(input.getAttribute("aria-busy")).toBeNull();
  });
});

describe("React StrictMode cleanup", () => {
  it("mounts and unmounts every Ink control under StrictMode with no errors or leaked scheduler work", async () => {
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error ?? event.message);
    };
    window.addEventListener("error", onError);
    const consoleError = vi.spyOn(console, "error");
    const consoleWarn = vi.spyOn(console, "warn");
    const noop = () => {};

    const view = render(
      <React.StrictMode>
        <Switch aria-label="Switch" />
        <PlainSwitch aria-label="Plain switch" />
        <DayNightSwitch aria-label="Day or night" />
        <CopyButton value="copy">Copy</CopyButton>
        <DeleteButton>Delete</DeleteButton>
        <SearchField label="Search" />
        <TextField label="Email" />
        <StatusBadge tone="success">Ready</StatusBadge>
        <Loading label="Loading" />
        <Progress label="Progress" value={40} />
        <PasswordField label="Password" />
        <ActionButton onAction={async () => {}}>Save</ActionButton>
        <Checkbox>Accept</Checkbox>
        <LoadMoreButton loading={false} onLoad={noop} />
        <Toaster />
        <Notice tone="info">Info</Notice>
        <EmptyState title="Nothing here" />
        <Tabs label="Views" items={[{ value: "a", label: "Alpha", panel: "Panel A" }, { value: "b", label: "Beta" }]} />
        <Disclosure summary="More">Body</Disclosure>
        <DisclosureGroup><Disclosure summary="One">A</Disclosure><Disclosure summary="Two" defaultOpen>B</Disclosure></DisclosureGroup>
        <Select label="City" options={[{ value: "a", label: "Hanoi" }]} />
        <Slider label="Volume" defaultValue={100} />
        <Rating label="Rate" defaultValue={2} />
        <PinInput label="Code" defaultValue="12" />
        <Stepper label="Guests" defaultValue={2} min={0} max={5} />
        <FileUpload label="Upload" files={[]} onFiles={noop} onRemove={noop} />
        <Heading>Hello</Heading>
        <Highlight>Highlighted</Highlight>
        <RisingText>Rising</RisingText>
        <RollingText>42</RollingText>
      </React.StrictMode>,
    );

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    view.unmount();
    await waitFor(() => expect(isSchedulerRunning()).toBe(false));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(isSchedulerRunning()).toBe(false);
    expect(errors).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    window.removeEventListener("error", onError);
  });
});
