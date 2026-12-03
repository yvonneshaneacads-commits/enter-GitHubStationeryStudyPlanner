import test from "node:test";
import assert from "node:assert/strict";
import { setAccomplishment } from "./accomplishments.ts";

const entry = {
  sourceId: "chk-1",
  source: "month" as const,
  date: "2026-12-03",
  text: "Back up planner",
  done: true,
};

test("checking a checklist item records a dated accomplishment", () => {
  const result = setAccomplishment([], entry);
  assert.equal(result.length, 1);
  assert.equal(result[0].date, "2026-12-03");
  assert.equal(result[0].text, "Back up planner");
  assert.equal(result[0].source, "month");
  assert.equal(result[0].sourceId, "chk-1");
});

test("unchecking the item removes its accomplishment", () => {
  const added = setAccomplishment([], entry);
  const removed = setAccomplishment(added, { ...entry, done: false });
  assert.equal(removed.length, 0);
});

test("editing a checked item refreshes the recorded text without duplicating it", () => {
  const added = setAccomplishment([], entry);
  const renamed = setAccomplishment(added, { ...entry, text: "Back up planner and photos" });
  assert.equal(renamed.length, 1);
  assert.equal(renamed[0].text, "Back up planner and photos");
});

test("blank checklist text is not recorded", () => {
  const result = setAccomplishment([], { ...entry, text: "   " });
  assert.equal(result.length, 0);
});

test("day checklist entries keep their own day", () => {
  const result = setAccomplishment([], { ...entry, source: "day", date: "2026-12-05" });
  assert.equal(result[0].date, "2026-12-05");
  assert.equal(result[0].source, "day");
});
