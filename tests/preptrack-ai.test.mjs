import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { predict, answerQuestion, MODEL_VERSION, TOPIC_COUNT, TRAINING_EXAMPLES, UNSUPPORTED_REPLY } from "../src/lib/preptrack-ai/inference.ts";

const corpus = JSON.parse(readFileSync(new URL("../model/preptrack-ai/dataset.json", import.meta.url)));
const heldOut = JSON.parse(readFileSync(new URL("../model/preptrack-ai/evaluation.json", import.meta.url)));

test("model metadata and training corpus agree", () => {
  assert.equal(MODEL_VERSION, "0.1.0");
  assert.equal(TOPIC_COUNT, corpus.length);
  assert.equal(TRAINING_EXAMPLES, corpus.reduce((n, item) => n + item.questions.length, 0));
  const trainQuestions = new Set(corpus.flatMap(item => item.questions.map(q => q.toLowerCase())));
  assert.ok(heldOut.every(item => !trainQuestions.has(item.question.toLowerCase())));
});

test("classifies labeled training examples", () => {
  const errors = corpus.flatMap(item => item.questions.filter(q => predict(q)?.topic !== item.id).map(q => [item.id, q]));
  assert.deepEqual(errors, []);
});

test("withheld questions: report coverage, accuracy, and incorrect matches", () => {
  let correct = 0, refused = 0;
  const wrong = [];
  for (const item of heldOut) {
    const predicted = predict(item.question);
    if (predicted?.topic === item.expected) correct++;
    else if (!predicted) refused++;
    else wrong.push({ question: item.question, expected: item.expected, predicted: predicted.topic });
  }
  console.log(JSON.stringify({ heldOut: heldOut.length, correct, refused, wrong }, null, 2));
  assert.ok(correct / heldOut.length >= 0.65, "correct answers must cover at least 65% of withheld questions");
  assert.ok(wrong.length <= 3, "avoid confidently answering the wrong topic");
});

test("unsupported and adversarial inputs abstain", () => {
  const queries = [
    "", "   ", "What is the weather in Kolkata tomorrow?", "Tell me the stock price of Tesla",
    "Who won the world cup?", "Translate this phrase to French", "Write a love song",
    "abcde xyzzy quux", "__proto__", "constructor", "prototype", "a".repeat(1001),
    "What is the molecular formula of benzene?", "Tell me a celebrity's birthday",
    "How much does a flight to Tokyo cost?", "Please explain further",
  ];
  for (const query of queries) assert.equal(predict(query), null, query);
  assert.equal(answerQuestion("What is the weather in Kolkata tomorrow?"), UNSUPPORTED_REPLY);
});

test("local responses contain original curated content", () => {
  assert.match(answerQuestion("Explain binary search with an example"), /O\(log n\)/);
  assert.match(answerQuestion("SQL second largest distinct salary"), /MAX\(salary\)/);
  assert.match(answerQuestion("How to prepare for TCS NQT"), /official invitation/);
  assert.match(answerQuestion("What is PrepTrack AI"), /not a generative LLM/);
});

test("separate final test set of paraphrased questions", () => {
  const finalSet = JSON.parse(readFileSync(new URL("../model/preptrack-ai/holdout.json", import.meta.url)));
  const seen = new Set([...corpus.flatMap(item => item.questions), ...heldOut.map(item => item.question)].map(q => q.toLowerCase()));
  assert.ok(finalSet.every(item => !seen.has(item.question.toLowerCase())));
  const results = finalSet.map(item => ({ ...item, predicted: predict(item.question)?.topic ?? null }));
  const correct = results.filter(item => item.predicted === item.expected).length;
  const refused = results.filter(item => item.predicted === null).length;
  const wrong = results.filter(item => item.predicted !== null && item.predicted !== item.expected);
  console.log(JSON.stringify({ finalTest: finalSet.length, correct, refused, wrong }, null, 2));
  assert.ok(correct / finalSet.length >= 0.65);
  assert.ok(wrong.length <= 2);
});

test("local chat uses only the latest prompt and never calls fetch or the cloud client", async () => {
  const { chatWithEngine } = await import("../src/lib/preptrack-ai/chat.ts");
  let fetchCalls = 0;
  const savedFetch = globalThis.fetch;
  globalThis.fetch = async () => { fetchCalls++; throw Error("network disallowed"); };
  try {
    let reply = "", completed = false, error = "";
    await chatWithEngine({
      engine: "local", firebaseUid: "unit-test-only",
      messages: [
        { role: "user", content: "What is the weather?" },
        { role: "assistant", content: "Unrelated text" },
        { role: "user", content: "Explain binary search with an example" },
      ],
      onDelta: chunk => { reply += chunk; },
      onDone: () => { completed = true; },
      onError: message => { error = message; },
    });
    assert.match(reply, /Binary search/);
    assert.ok(completed);
    assert.equal(error, "");
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = savedFetch;
  }
});
