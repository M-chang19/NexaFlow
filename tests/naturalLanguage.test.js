import assert from "node:assert/strict";
import test from "node:test";
import { parseNaturalLanguageTask } from "../src/naturalLanguage.js";

function localDateKey(date) {
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

test("parses a project name with punctuation alongside a relative date", () => {
  const today = new Date();
  today.setDate(today.getDate() + 1);
  const parsed = parseNaturalLanguageTask(
    "Review launch plan tomorrow @Design & Research !high #Work",
    [{ id: "design-project", name: "Design & Research" }]
  );

  assert.equal(parsed.title, "Review launch plan");
  assert.equal(parsed.projectId, "design-project");
  assert.equal(parsed.priority, "high");
  assert.deepEqual(parsed.tags, ["work"]);
  assert.equal(parsed.dueDate, localDateKey(today));
});

test("does not interpret an impossible ISO date as a due date", () => {
  const parsed = parseNaturalLanguageTask("Review release 2026-02-31");

  assert.equal(parsed.dueDate, "");
  assert.equal(parsed.title, "Review release 2026-02-31");
});

test("resolves next weekday to its next occurrence", () => {
  const today = new Date();
  const nextMonday = new Date(today);
  const daysUntilMonday = (1 - today.getDay() + 7) % 7 || 7;
  nextMonday.setDate(today.getDate() + daysUntilMonday);

  const parsed = parseNaturalLanguageTask("Prepare next monday");

  assert.equal(parsed.title, "Prepare");
  assert.equal(parsed.dueDate, localDateKey(nextMonday));
});
