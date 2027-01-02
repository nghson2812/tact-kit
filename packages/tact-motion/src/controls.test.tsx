import * as React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import * as controls from "./controls/index.ts";

const { ActionButton, Checkbox, CopyButton, DayNightSwitch, DeleteButton, Disclosure, DisclosureGroup, EmptyState, FileUpload, Heading, Highlight, LoadMoreButton, Loading, Notice, PasswordField, PinInput, PlainSwitch, Progress, Rating, RisingText, RollingText, SearchField, Select, Slider, StatusBadge, Stepper, Switch, Tabs, TextField, Toaster } = controls;
void React;
const none = () => {};

const samples = {
  ActionButton: [<ActionButton onAction={async () => {}}>Save</ActionButton>, /<button[^>]*>.*Save/s],
  Checkbox: [<Checkbox checked onCheckedChange={none}>Water the plants</Checkbox>, /type="checkbox"[^>]*checked/],
  CopyButton: [<CopyButton value="a">Copy link</CopyButton>, /<button[^>]*>.*Copy link/s],
  DeleteButton: [<DeleteButton>Hold to delete</DeleteButton>, /<button/],
  Disclosure: [<Disclosure summary="Why?">Because.</Disclosure>, /aria-expanded="false"/],
  DisclosureGroup: [<DisclosureGroup><Disclosure summary="Why?" defaultOpen>Because.</Disclosure></DisclosureGroup>, /tm-fold-group.*aria-expanded="true"/s],
  Select: [<Select label="Region" options={[{ value: "us", label: "US East" }, { value: "eu", label: "EU West" }]} defaultValue="us" />, /aria-haspopup="listbox"/],
  Slider: [<Slider label="Volume" defaultValue={50} />, /role="slider"/],
  Rating: [<Rating label="Score" defaultValue={4} />, /role="radiogroup"/],
  PinInput: [<PinInput label="Code" defaultValue="12" />, /tm-pin-box/],
  Stepper: [<Stepper label="Seats" defaultValue={2} min={1} max={10} />, /tm-stepper-shell/],
  EmptyState: [<EmptyState title="No notes yet" text="Your notes show here." />, /No notes yet/],
  FileUpload: [<FileUpload label="Choose files" files={[]} onFiles={none} onRemove={none} onRetry={none} />, /type="file"/],
  LoadMoreButton: [<LoadMoreButton loading={false} onLoad={none} />, /<button/],
  Loading: [<Loading label="Loading notes" />, /Loading notes/],
  Notice: [<Notice tone="warning">Almost full.</Notice>, /data-tone="warning"/],
  PasswordField: [<PasswordField label="Password" value="x" onValueChange={none} />, /type="password"/],
  Progress: [<Progress label="Import" value={40} />, /role="progressbar"[^>]*aria-valuenow="40"|aria-valuenow="40"[^>]*role="progressbar"/],
  SearchField: [<SearchField label="Search notes" value="" onValueChange={none} />, /Search notes/],
  PlainSwitch: [<PlainSwitch checked aria-label="Daily summary" />, /role="switch"/],
  TextField: [<TextField label="Email" value="a" onValueChange={none} error="Add an @ sign." />, /aria-invalid="true"[^>]*aria-describedby="[^"]+-error"/],
  StatusBadge: [<StatusBadge tone="success">Done</StatusBadge>, /data-tone="success".*Done/s],
  Heading: [<Heading dot>Good morning</Heading>, /<h1>.*Good.*morning/s],
  RisingText: [<RisingText dot>Home</RisingText>, /tm-rising.*Home.*tm-heading-dot/s],
  RollingText: [<RollingText>{128}</RollingText>, /<span class="tm-sr">128<\/span>/],
  Highlight: [<Highlight>late</Highlight>, /<mark[^>]*>late/],
  DayNightSwitch: [<DayNightSwitch checked aria-label="Dark mode" />, /role="switch"[^>]*aria-checked="true"/],
  Switch: [<Switch checked aria-label="Daily summary" />, /role="switch"/],
  Tabs: [<Tabs label="Tasks" value="a" onValueChange={none} items={[{ value: "a", label: "A", panel: "One" }]} />, /role="tablist"/],
  Toaster: [<Toaster />, /aria-label="Messages"/],
} as const;

for (const [name, [element, expected]] of Object.entries(samples)) {
  test(`${name} renders its accessible markup without a browser`, () => assert.match(renderToStaticMarkup(element), expected));
}

test("every exported control has a sample", () => {
  const names = Object.keys(controls).filter((name) => /^[A-Z]/.test(name)).sort();
  assert.deepEqual(names, Object.keys(samples).sort());
});

test("tabs can have the main color of the site", () => {
  const html = renderToStaticMarkup(<Tabs label="Tasks" tone="primary" value="a" onValueChange={none} items={[{ value: "a", label: "Today" }]} />);
  assert.match(html, /data-tone="primary"/);
});

test("underline tabs show a count and keep a link address", () => {
  const html = renderToStaticMarkup(<Tabs label="Tasks" variant="underline" value="a" onValueChange={none} items={[{ value: "a", label: "Today", count: 3, href: "/tasks" }, { value: "b", label: "All" }]} />);
  assert.match(html, /data-variant="underline"/);
  assert.match(html, /data-tone="ink"/);
  assert.match(html, /<a role="tab"[^>]*href="\/tasks"[^>]*aria-current="page"/);
  assert.match(html, /Today <span class="tm-tab-count">3<\/span>/);
});
