import "./switch2";
import assert from "node:assert/strict";
import { validateCapgeminiPack } from "../src/features/coding-lab/data/capgeminiValidator";
import { validateDsaMediumPack } from "../src/features/coding-lab/data/dsaMediumValidator";
import {
  CAPGEMINI_CATEGORIES as categories,
  CAPGEMINI_QUESTION_PACK as questions,
} from "../src/features/coding-lab/data/capgemini";
import { PROBLEM_BANK } from "../src/features/coding-lab/data/problemBank";
import { drawMock, gradeChoice, technicalProblem } from "../src/features/coding-lab/data/technicalMock";

assert.deepEqual(validateCapgeminiPack().errors, []);
assert.deepEqual(validateDsaMediumPack().errors, []);
assert.equal(
  new Set(questions.map((q) => (q.question + (q.codeSnippet ?? "")).toLowerCase().replace(/\s+/g, " "))).size,
  questions.length,
);
assert.equal(new Set(PROBLEM_BANK.map((p) => p.id)).size, PROBLEM_BANK.length);
for (const p of PROBLEM_BANK) assert.ok(!p.publicTests.some((t) => t.isHidden), p.id);
for (const q of questions) {
  assert.ok(q.id && q.question.trim() && q.tags.length && q.topic && q.estimatedTimeMinutes > 0, q.id);
  assert.ok(
    categories.some((c) => c.id === q.category),
    q.id,
  );
  assert.ok(["Easy", "Medium", "Hard"].includes(q.difficulty), q.id);
  if (q.type === "coding") {
    const p = PROBLEM_BANK.find((p) => p.id === q.id);
    assert.ok(p?.buggyCode && p.timeComplexity && p.spaceComplexity && q.codingDetails?.expectedApproach, q.id);
    assert.deepEqual(p.publicTests, q.codingDetails.publicTests);
  } else if (q.type !== "sql") {
    assert.ok(q.options?.length && q.options.every((o) => o.id && o.text.trim()), q.id);
    assert.equal(new Set(q.options.map((o) => o.id)).size, q.options.length, q.id);
    assert.equal(new Set(q.options.map((o) => o.text.trim())).size, q.options.length, q.id);
    assert.equal(q.options.filter((o) => o.id === q.correctAnswer).length, 1, q.id);
    assert.equal(gradeChoice(q.id, q.correctAnswer).status, "ACCEPTED");
    assert.equal(gradeChoice(q.id, "").status, "WRONG_ANSWER");
  }
}
for (let i = 0; i < 100; i++) {
  const ids = drawMock(20);
  assert.equal(new Set(ids).size, 20);
  for (const id of ids) assert.ok(questions.find((q) => q.id === technicalProblem(id).id)?.options);
}
console.log(
  validateCapgeminiPack().stats,
  categories.map((c) => [c.id, c.count]),
  PROBLEM_BANK.length,
);
