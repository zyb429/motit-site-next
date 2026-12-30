import assert from "node:assert/strict";
import test from "node:test";
import { createSitePalette } from "../../src/lib/theme";

const keys = [
  "--brand-color",
  "--light-accent", "--light-accent-hover", "--light-accent-dim", "--light-accent-contrast",
  "--light-bg-primary", "--light-bg-secondary", "--light-bg-card", "--light-bg-card-hover",
  "--light-text-primary", "--light-text-secondary", "--light-text-muted",
  "--light-border", "--light-border-hover",
  "--dark-accent", "--dark-accent-hover", "--dark-accent-dim", "--dark-accent-contrast",
  "--dark-bg-primary", "--dark-bg-secondary", "--dark-bg-card", "--dark-bg-card-hover",
  "--dark-text-primary", "--dark-text-secondary", "--dark-text-muted",
  "--dark-border", "--dark-border-hover",
];

test("palette contains the CSS variables required by the theme", () => {
  const palette = createSitePalette("#0b8f86");
  for (const key of keys) assert.ok(palette[key], `Missing ${key}`);
});

test("palette generation is deterministic", () => {
  assert.deepEqual(createSitePalette("#0b8f86"), createSitePalette("#0b8f86"));
});

test("different accents generate different brand colors", () => {
  const teal = createSitePalette("#0b8f86");
  const purple = createSitePalette("#7040c0");
  assert.notEqual(teal["--brand-color"], purple["--brand-color"]);
  assert.notEqual(teal["--light-accent"], purple["--light-accent"]);
  assert.notEqual(teal["--dark-accent"], purple["--dark-accent"]);
});

test("missing accent uses the default", () => {
  assert.deepEqual(createSitePalette(null), createSitePalette("#0b8f86"));
  assert.deepEqual(createSitePalette(undefined), createSitePalette("#0b8f86"));
  assert.deepEqual(createSitePalette(""), createSitePalette("#0b8f86"));
});

test("invalid accent safely falls back to the default", () => {
  assert.deepEqual(createSitePalette("not-a-color"), createSitePalette("#0b8f86"));
  assert.deepEqual(createSitePalette("rgb(999, 0, 0)"), createSitePalette("#0b8f86"));
});

test("short and long hex colors are accepted", () => {
  assert.doesNotThrow(() => createSitePalette("#0af"));
  assert.doesNotThrow(() => createSitePalette("#00aaff"));
});

test("RGB and RGBA colors are accepted", () => {
  assert.doesNotThrow(() => createSitePalette("rgb(10, 120, 110)"));
  assert.doesNotThrow(() => createSitePalette("rgba(10, 120, 110, 0.5)"));
});

test("generated accent tokens are valid hex colors", () => {
  const palette = createSitePalette("#e05a32");
  for (const key of [
    "--brand-color", "--light-accent", "--light-accent-hover",
    "--light-accent-dim", "--light-accent-contrast", "--dark-accent",
    "--dark-accent-hover", "--dark-accent-dim", "--dark-accent-contrast",
  ]) assert.match(palette[key], /^#[0-9a-f]{6}$/i, key);
});
