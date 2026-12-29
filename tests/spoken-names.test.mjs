import test from "node:test";
import assert from "node:assert/strict";
import { callName, spokenNames } from "../src/lib/spoken-names.ts";

test("call names skip account decoration, honorifics and initials", () => {
  assert.equal(callName("🌟 Kak Nadia Putri 009"), "Nadia");
  assert.equal(callName("@M.Rizky_12"), "Rizky");
  assert.equal(callName("Dwi-Ayu 123"), "Dwi-Ayu");
  assert.equal(callName("يسرى"), "يسرى");
});

test("read each person including repeated names and the fourth follower", () => {
  assert.equal(spokenNames(["Adi 01", "Adi 02", "Dewi", "Rani"]), "Adi, Adi, Dewi dan Rani");
  assert.equal(spokenNames(["Ana", "Bima"]), "Ana dan Bima");
  assert.equal(spokenNames(["Budi Pratama"]), "Budi");
});
