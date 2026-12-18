import { trainedModel } from "./model.generated.ts";

import type { Model } from "./types.ts";

const model: Model = trainedModel;
const stop = new Set(model.stopWords);
const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);

export const MODEL_VERSION = model.version;
export const TOPIC_COUNT = model.topicCount;
export const TRAINING_EXAMPLES = model.trainingExamples;
const MIN_SIMILARITY = 0.45;
const MIN_MARGIN = 0.08;
const MIN_COVERAGE = 0.5;

export type Prediction = { topic: string; title: string; answer: string; similarity: number };

function tokenize(text: string) {
  return (text.toLowerCase().match(/[a-z0-9]+(?:\+\+|#)?/g) || [])
    .filter(word => word.length > 1 && !stop.has(word));
}

/** Classify a standalone educational question. Unknown/ambiguous queries abstain. */
export function predict(question: string): Prediction | null {
  if (!question.trim() || question.length > 1000) return null;
  const tokens = tokenize(question);
  if (!tokens.length || tokens.length > 50) return null;
  const unique = [...new Set(tokens)];
  if (unique.filter(word => own(model.idf, word)).length / unique.length < MIN_COVERAGE) return null;
  const features = [...tokens, ...tokens.slice(1).map((word, i) => tokens[i] + " " + word)];
  const counts = new Map<string, number>();
  for (const term of features) counts.set(term, (counts.get(term) || 0) + 1);
  const query = new Map<string, number>();
  let sumSquares = 0;
  for (const [term, count] of counts) {
    if (!own(model.idf, term)) continue;
    const weight = (1 + Math.log(count)) * model.idf[term] * (term.includes(" ") ? 0.55 : 1);
    query.set(term, weight);
    sumSquares += weight * weight;
  }
  if (!sumSquares) return null;
  const norm = Math.sqrt(sumSquares);
  const perTopic = new Map<string, number>();
  for (const prototype of model.vectors) {
    let similarity = 0;
    for (const [term, weight] of query) {
      if (own(prototype.weights, term)) similarity += weight * prototype.weights[term] / norm;
    }
    perTopic.set(prototype.topic, Math.max(perTopic.get(prototype.topic) || 0, similarity));
  }
  const [best, next] = [...perTopic].sort((a, b) => b[1] - a[1]);
  if (!best || best[1] < MIN_SIMILARITY || best[1] - (next?.[1] || 0) < MIN_MARGIN) return null;
  const [topic, similarity] = best;
  return { topic, similarity, ...model.topics[topic] };
}

export const UNSUPPORTED_REPLY = "I don't have a reliable match for that question in my current local model. Try a standalone placement topic (for example, Python list vs tuple, SQL joins, binary search, or HR self-introduction). You can also say **make a routine for me** to build a study plan. For other custom problems or complex follow-ups, choose **Cloud AI** to start a new conversation.";

export function answerQuestion(question: string): string {
  const prediction = predict(question);
  return prediction ? `**${prediction.title}**\n\n${prediction.answer}` : UNSUPPORTED_REPLY;
}
