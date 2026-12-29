import test from "node:test";
import assert from "node:assert/strict";
import { rowSounds, EXIT_START } from "../src/lib/parade-sounds.ts";

function setup(...styles) {
  const fired = [];
  const sounds = new Proxy({}, { get: (_, name) => () => fired.push(name) });
  const members = styles.map((rejectionStyle) => ({
    decision: rejectionStyle ? "rejected" : "accepted",
    rejectionStyle,
  }));
  return { play: rowSounds(members, sounds), fired };
}

test("each parade exit plays once even with repeated frames", () => {
  for (const style of [
    "kick",
    "cage",
    "ufo",
    "ojol",
    "ambulance",
    "cannon",
    "gurubk",
    "lightning",
    "kinton",
  ]) {
    const { play, fired } = setup(style);
    play(1.06);
    assert.deepEqual(fired, []);
    for (let frame = 0; frame < 200; frame++) play(frame / 60);
    assert.deepEqual(fired, [style]);
  }
});

test("synchronized impacts and identical sounds merge within a row", () => {
  const { play, fired } = setup("cage", "kick", "kick");
  play(EXIT_START);
  assert.deepEqual(fired, []);
  play(EXIT_START + 0.49);
  assert.deepEqual(fired, ["cage"]);
  play(EXIT_START + 0.61);
  assert.deepEqual(fired, ["cage", "kick"]);
  const accepted = setup(null, null, "ambulance");
  accepted.play(0.55);
  accepted.play(1.17);
  assert.deepEqual(accepted.fired, ["transform", "ambulance"]);
});
