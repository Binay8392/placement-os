import { CAPGEMINI_QUESTION_PACK, getCapgeminiQuestionById } from "./capgemini";
import type { DebuggingProblem } from "../types";

export function drawMock(count: number) {
  const pool = CAPGEMINI_QUESTION_PACK.filter((q) => q.options?.length);
  if (count > pool.length) throw new Error("Insufficient mock questions");
  return Array.from({ length: count }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
}

export function technicalProblem(id: string): DebuggingProblem {
  const q = getCapgeminiQuestionById(id)!;
  return {
    id,
    title: q.title,
    description: q.question,
    language: q.language ?? "javascript",
    difficulty: q.difficulty,
    category: "algorithm",
    tags: q.tags,
    buggyCode: "",
    constraints: [],
    expectedBehavior: "",
    publicTests: [],
    hints: [],
  };
}

export function gradeChoice(id: string, answer: string) {
  const status = answer === getCapgeminiQuestionById(id)!.correctAnswer ? "ACCEPTED" : "WRONG_ANSWER";
  return { status, passedTests: Number(status === "ACCEPTED"), totalTests: 1, executionTimeMs: 0 } as const;
}
