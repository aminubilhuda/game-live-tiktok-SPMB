import test from "node:test";
import assert from "node:assert/strict";
import { enqueueApplicant, finishWave, newLineup, planWave } from "../src/lib/lineup.ts";

function add(line, id, giftTier) {
  enqueueApplicant(line, {
    id, uniqueId: id, nickname: id, type: giftTier ? "gift" : "comment", giftTier,
  });
}

function crowd() {
  const line = newLineup();
  for (let i = 0; i < 165; i++) add(line, String(i));
  return line;
}

function complete(line) {
  const ids = planWave(line).members.map(e => e.id);
  finishWave(line, ids);
  return ids;
}

for (const tier of ["small", "medium", "whale"]) {
  test(tier + " gift gets a solo turn after the current row", () => {
    const line = crowd();
    const wave = planWave(line);
    add(line, "vip", tier);
    assert.equal(planWave(line).id, wave.id);
    assert.equal(wave.nextGift, "vip");
    finishWave(line, ["0", "1", "2"]);
    assert.equal(planWave(line).action, "solo");
    assert.deepEqual(complete(line), ["vip"]);
    assert.equal(planWave(line).members[0].id, "3");
    while (line.waiting.length) complete(line);
    assert.equal(line.seen.length, 166);
    assert.equal(new Set(line.seen.map(e => e.id)).size, 166);
  });
}

test("higher tiers go first, same tier stays FIFO, and regular rows keep moving", () => {
  const line = crowd();
  add(line, "a", "small");
  add(line, "b", "medium");
  add(line, "c", "whale");
  add(line, "d", "medium");
  assert.deepEqual(complete(line), ["c"]);
  assert.deepEqual(complete(line), ["b"]);
  assert.deepEqual(complete(line), ["0", "1", "2"]);
  assert.deepEqual(complete(line), ["d"]);
  assert.deepEqual(complete(line), ["a"]);
});
