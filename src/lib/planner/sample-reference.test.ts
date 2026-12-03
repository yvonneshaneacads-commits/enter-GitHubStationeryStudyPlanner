import test from "node:test";
import assert from "node:assert/strict";
import { seedData } from "./seed.ts";
import { clearSampleReference, loadSampleReference, saveSampleReference } from "./storage.ts";

test("sample reference survives starting a new workspace", () => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    },
  });

  const sample = seedData();
  const saved = saveSampleReference(sample);
  assert.equal(saved.ok, true);

  const loaded = loadSampleReference();
  assert.ok(loaded);
  assert.equal(loaded.data.courses.length, sample.courses.length);
  assert.equal(loaded.data.cards.length, sample.cards.length);
  assert.equal(loaded.data.settings.sample, true);

  clearSampleReference();
  assert.equal(loadSampleReference(), null);
});
