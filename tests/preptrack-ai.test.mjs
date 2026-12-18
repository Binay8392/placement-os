import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { predict, answerQuestion, MODEL_VERSION, TOPIC_COUNT, TRAINING_EXAMPLES, UNSUPPORTED_REPLY } from "../src/lib/preptrack-ai/inference.ts";

const corpus = JSON.parse(readFileSync(new URL("../model/preptrack-ai/dataset.json", import.meta.url)));
const heldOut = JSON.parse(readFileSync(new URL("../model/preptrack-ai/evaluation.json", import.meta.url)));

test("model metadata and training corpus agree", () => {
  assert.equal(MODEL_VERSION, "0.3.0");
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

const userPrompt = content => ({ role: "user", content });
const assistantReply = content => ({ role: "assistant", content });

test("screenshot regression: make a routine for me creates a default schedule", async () => {
  const { studyPlanReply } = await import("../src/lib/preptrack-ai/studyPlanner.ts");
  const reply = studyPlanReply([userPrompt("make a routine for me")]);
  assert.match(reply, /Your placement study routine/);
  assert.match(reply, /flexible 3-hour/);
  assert.match(reply, /DSA and coding/);
  assert.match(reply, /Aptitude and reasoning/);
  assert.match(reply, /Want me to customize it/);
});

test("planner supports budget and topic changes while retaining planning context", async () => {
  const { studyPlanReply } = await import("../src/lib/preptrack-ai/studyPlanner.ts");
  const history = [userPrompt("make a routine for me")];
  const first = studyPlanReply(history);
  history.push(assistantReply(first), userPrompt("2 hours daily, Python and SQL"));
  const second = studyPlanReply(history);
  assert.match(second, /2 hours of study time/);
  assert.match(second, /— Python:/);
  assert.match(second, /— SQL and databases:/);
  assert.doesNotMatch(second, /— DSA and coding:/);
  history.push(assistantReply(second), userPrompt("Cognizant in 7 days"));
  const third = studyPlanReply(history);
  assert.match(third, /2 hours of study time/);
  assert.match(third, /Focus: Cognizant preparation/);
  assert.match(third, /7-day approach/);
  assert.match(third, /— Python:/);
  assert.match(third, /official invitation/);
});

test("study planner handles weeks, short routines, and time budgets", async () => {
  const { studyPlanReply } = await import("../src/lib/preptrack-ai/studyPlanner.ts");
  const queries = [
    ["create an aptitude routine of 30 minutes daily", /30 min of study time/, /— Aptitude and reasoning:/],
    ["give me a Java study plan for two weeks, 1.5 hours daily", /1 hour 30 min of study time/, /14-day approach/],
    ["make a coding routine for tomorrow", /One-day plan:/, /— DSA and coding:/],
    ["make a study routine for 14 hours", /8 hours of study time/, /adjusted the requested study time/],
    ["make a Python routine for 2h 30m", /2 hours 30 min of study time/, /— Python:/],
  ];
  for (const [question, one, two] of queries) {
    const reply = studyPlanReply([userPrompt(question)]);
    assert.match(reply, one, question);
    assert.match(reply, two, question);
  }
});

test("allocated study blocks add up exactly to the requested minutes", async () => {
  const { studyPlanReply } = await import("../src/lib/preptrack-ai/studyPlanner.ts");
  for (const total of [10, 15, 30, 45, 60, 90, 120, 180, 241, 480]) {
    const reply = studyPlanReply([userPrompt(`make a routine for ${total} minutes`)]);
    const labels = [...reply.matchAll(/- \*\*(?:(\d+) hours?)?(?:\s*(\d+) min)? — /g)];
    const sum = labels.reduce((n, label) => n + (Number(label[1]) || 0) * 60 + (Number(label[2]) || 0), 0);
    assert.equal(sum, total, reply);
  }
});

test("planner does not hijack technical or unrelated queries", async () => {
  const { studyPlanReply } = await import("../src/lib/preptrack-ai/studyPlanner.ts");
  const prompts = ["What is CPU scheduling?", "explain interrupt service routine", "make a gym routine", "Tell me today's weather", "What is Java?"];
  for (const question of prompts) assert.equal(studyPlanReply([userPrompt(question)]), null, question);
  const first = userPrompt("make a routine for me");
  const answer = studyPlanReply([first]);
  const history = [first, assistantReply(answer)];
  assert.equal(studyPlanReply([...history, userPrompt("explain binary search")]), null);
  assert.equal(studyPlanReply([...history, userPrompt("Python list vs tuple")]), null);
  assert.equal(studyPlanReply([...history, userPrompt("SQL joins")]), null);
  assert.equal(studyPlanReply([...history, userPrompt("I have a fever")]), null);
  assert.equal(studyPlanReply([...history, userPrompt("write a workout routine")]), null);
});

test("local chat route plans and adjusts routine without any fetch", async () => {
  const { chatWithEngine } = await import("../src/lib/preptrack-ai/chat.ts");
  const savedFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => { fetchCalls++; throw Error("network disallowed"); };
  try {
    async function request(messages) {
      let result = "", done = false;
      await chatWithEngine({
        engine: "local", messages, firebaseUid: "test-user",
        onDelta: chunk => { result += chunk; },
        onDone: () => { done = true; },
        onError: message => assert.fail(message)
      });
      assert.ok(done);
      return result;
    }
    const first = userPrompt("make a routine for me");
    const reply = await request([first]);
    assert.match(reply, /Daily study blocks/);
    const updated = await request([first, assistantReply(reply), userPrompt("3 hours, Java")]);
    assert.match(updated, /3 hours of study time/);
    assert.match(updated, /— Java:/);
    const lesson = await request([first, assistantReply(reply), userPrompt("Explain binary search")]);
    assert.match(lesson, /Binary search/);
    const greeting = await request([userPrompt("hello")]);
    assert.match(greeting, /PrepTrack Core/);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = savedFetch;
  }
});

test("runtime classifier matches calibrated development-validation results", async () => {
  const calibration = JSON.parse(readFileSync(new URL("../model/preptrack-ai/calibration.json", import.meta.url)));
  const expanded = JSON.parse(readFileSync(new URL("../model/preptrack-ai/expanded-validation.json", import.meta.url)));
  const negatives = JSON.parse(readFileSync(new URL("../model/preptrack-ai/validation-negatives.json", import.meta.url)));
  const result = { correct: 0, wrong: 0, refused: 0, negativeAccepted: 0, negativeRefused: 0 };
  for (const row of [...heldOut, ...expanded]) {
    const predicted = predict(row.question);
    if (predicted?.topic === row.expected) result.correct++;
    else if (!predicted) result.refused++;
    else result.wrong++;
  }
  for (const question of negatives) result[predict(question) ? "negativeAccepted" : "negativeRefused"]++;
  console.log(JSON.stringify({ calibratedDevelopment: result }, null, 2));
  assert.deepEqual(result, calibration.selected);
  assert.ok(result.correct >= calibration.baselineExpanded.correct);
  assert.ok(result.wrong <= calibration.baselineExpanded.wrong);
});

test("expanded independent paraphrase holdout", () => {
  const expanded = JSON.parse(readFileSync(new URL("../model/preptrack-ai/expanded-validation.json", import.meta.url)));
  const prior = JSON.parse(readFileSync(new URL("../model/preptrack-ai/holdout.json", import.meta.url)));
  const finalSet = JSON.parse(readFileSync(new URL("../model/preptrack-ai/expanded-holdout.json", import.meta.url)));
  const seen = new Set([...corpus.flatMap(item => item.questions), ...heldOut.map(item => item.question), ...expanded.map(item => item.question), ...prior.map(item => item.question)].map(q => q.toLowerCase()));
  assert.ok(finalSet.every(item => !seen.has(item.question.toLowerCase())));
  const results = finalSet.map(item => ({ ...item, predicted: predict(item.question)?.topic ?? null }));
  const correct = results.filter(item => item.predicted === item.expected).length;
  const refused = results.filter(item => item.predicted === null).length;
  const wrong = results.filter(item => item.predicted !== null && item.predicted !== item.expected);
  console.log(JSON.stringify({ expandedFinalTest: results.length, correct, refused, wrong }, null, 2));
  assert.ok(correct / results.length >= 0.65);
  assert.ok(wrong.length <= 3);
});

test("new placement content and topic catalogue route", async () => {
  const { smallTalkReply } = await import("../src/lib/preptrack-ai/studyPlanner.ts");
  assert.match(smallTalkReply("Show topics"), new RegExp(String(TOPIC_COUNT)));
  assert.match(answerQuestion("How to sum even numbers in an array"), /x % 2 == 0/);
  assert.match(answerQuestion("SQL window functions OVER"), /DENSE_RANK/);
  assert.match(answerQuestion("Explain JavaScript closures"), /lexical environment/);
  assert.match(answerQuestion("Explain SQL injection and prevention"), /parameterized queries/);
});
