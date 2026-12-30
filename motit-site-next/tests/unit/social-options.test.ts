import assert from "node:assert/strict";
import test from "node:test";
import {
  CUSTOM_SOCIAL_VALUE,
  DEFAULT_SOCIAL_OPTIONS,
  mergeSocialOptions,
} from "../../src/lib/social-options";

test("non-array custom input returns defaults", () => {
  assert.deepEqual(mergeSocialOptions(null), DEFAULT_SOCIAL_OPTIONS);
  assert.deepEqual(mergeSocialOptions({ value: "telegram" }), DEFAULT_SOCIAL_OPTIONS);
});

test("custom options are appended without removing defaults", () => {
  const result = mergeSocialOptions([{ label: "Mastodon", value: "mastodon" }]);
  assert.ok(result.some((x) => x.value === "telegram"));
  assert.ok(result.some((x) => x.value === "mastodon"));
});

test("custom option overrides a default with the same value", () => {
  const result = mergeSocialOptions([
    { label: "Telegram Channel", value: "telegram", icon: "send" },
  ]);
  const matches = result.filter((x) => x.value === "telegram");
  assert.equal(matches.length, 1);
  assert.deepEqual(matches[0], {
    label: "Telegram Channel", value: "telegram", icon: "send",
  });
});

test("malformed entries and reserved custom value are ignored", () => {
  assert.deepEqual(mergeSocialOptions([
    null, 42, "invalid", {}, { label: "No value" },
    { label: "Wrong type", value: 10 },
    { label: "Reserved", value: CUSTOM_SOCIAL_VALUE },
  ]), DEFAULT_SOCIAL_OPTIONS);
});

test("missing label falls back to value", () => {
  const item = mergeSocialOptions([{ value: "mastodon" }])
    .find((x) => x.value === "mastodon");
  assert.equal(item?.label, "mastodon");
});

test("blank or non-string icons are discarded; valid icons are trimmed", () => {
  const result = mergeSocialOptions([
    { label: "A", value: "a", icon: "   " },
    { label: "B", value: "b", icon: 123 },
    { label: "C", value: "c", icon: "  mastodon  " },
  ]);
  assert.equal(result.find((x) => x.value === "a")?.icon, undefined);
  assert.equal(result.find((x) => x.value === "b")?.icon, undefined);
  assert.equal(result.find((x) => x.value === "c")?.icon, "mastodon");
});

test("duplicate custom values keep the last valid entry", () => {
  const result = mergeSocialOptions([
    { label: "First", value: "custom-network" },
    { label: "Second", value: "custom-network" },
  ]);
  const matches = result.filter((x) => x.value === "custom-network");
  assert.equal(matches.length, 1);
  assert.equal(matches[0].label, "Second");
});
