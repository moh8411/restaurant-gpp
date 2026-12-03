import assert from "node:assert/strict";
import test from "node:test";
import { canEditMeal, parseCountChanges, todayInBaghdad } from "./attendance-rules.ts";

test("Baghdad rollover permits only breakfast on the following day", () => {
  const today = todayInBaghdad(new Date("2026-12-31T20:59:00Z"));
  assert.equal(today, "2026-12-31");
  assert.equal(todayInBaghdad(new Date("2026-12-31T21:00:00Z")), "2027-01-01");
  assert.equal(canEditMeal("2027-01-01", "breakfast", today), true);
  assert.equal(canEditMeal("2027-01-01", "lunch", today), false);
  assert.equal(canEditMeal("2027-01-02", "breakfast", today), false);
});

test("invalid calendar days cannot be saved", () => {
  assert.equal(canEditMeal("2026-02-30", "dinner", "2026-12-31"), false);
  assert.equal(canEditMeal("2024-02-29", "dinner", "2026-12-31"), true);
});

test("count validation preserves zero and rejects invalid or duplicate changes", () => {
  const company = "448c593c-224f-4dfe-aea2-8cb0194bc8f7";
  assert.deepEqual(parseCountChanges([{ company, iraqi: 0 }]), [{ company, iraqi: 0, pakistani: undefined }]);
  for (const iraqi of [-1, 1.5, 1000001, "1", null, undefined]) {
    assert.equal(parseCountChanges([{ company, iraqi }]), null);
  }
  assert.equal(parseCountChanges([{ company, iraqi: 1 }, { company: company.toUpperCase(), pakistani: 2 }]), null);
});
