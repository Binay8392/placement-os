import { trainedModel } from "./model.generated.ts";

import type { Model, Weights } from "./types.ts";

const model: Model = trainedModel;
const stop = new Set(model.stopWords);
const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);

export const MODEL_VERSION = model.version;
export const TOPIC_COUNT = model.topicCount;
export const TRAINING_EXAMPLES = model.trainingExamples;

export type Prediction = { topic: string; title: string; answer: string; similarity: number };

function tokenize(text: string) {
  return (text.toLowerCase().replace(/===/g, " strictequality ").replace(/==/g, " equality ").replace(/!=/g, " inequality ")
    .match(/[a-z0-9]+(?:\+\+|#)?/g) || [])
    .map(word => own(model.aliases, word) ? model.aliases[word] : word)
    .filter(word => word.length > 1 && !stop.has(word));
}

function dot(query: Map<string, number>, weights: Weights): number {
  let similarity = 0;
  for (const [term, weight] of query) {
    if (own(weights, term)) similarity += weight * weights[term];
  }
  return similarity;
}

/** Calibrated hybrid of example similarity and supervised class centroids.
 * This score is not a probability. Unknown or ambiguous questions abstain. */
export function predict(question: string): Prediction | null {
  const clean = question.trim();
  if (!clean || clean.length > 1000 || /^(?:__proto__|constructor|prototype)$/i.test(clean)) return null;
  const tokens = tokenize(clean);
  if (!tokens.length || tokens.length > 50) return null;
  const unique = [...new Set(tokens)];
  if (unique.filter(word => own(model.idf, word)).length / unique.length < model.settings.minCoverage) return null;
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
  for (const [term, weight] of query) query.set(term, Math.round(weight / norm * 1e7) / 1e7);
  const perTopic = new Map<string, number>();
  for (const prototype of model.vectors) {
    const similarity = dot(query, prototype.weights);
    perTopic.set(prototype.topic, Math.max(perTopic.get(prototype.topic) || 0, similarity));
  }
  const centroidBlend = 1 - model.settings.neighborBlend;
  for (const centroid of model.centroids) {
    const score = model.settings.neighborBlend * (perTopic.get(centroid.topic) || 0) + centroidBlend * dot(query, centroid.weights);
    perTopic.set(centroid.topic, score);
  }
  const [best, next] = [...perTopic].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!best || best[1] < model.settings.minSimilarity || best[1] - (next?.[1] || 0) < model.settings.minMargin) return null;
  const [topic, similarity] = best;
  return { topic, similarity, ...model.topics[topic] };
}

export const UNSUPPORTED_REPLY = "I don't have a reliable match for that question in my current local model. Try a more specific placement topic (for example, Python list comprehension, SQL window functions, binary search, or HR self-introduction), or ask **show topics** to see what I cover. You can also say **make a routine for me** to build a study plan. For other custom problems or complex follow-ups, choose **Cloud AI** to start a new conversation.";

export function answerQuestion(question: string): string {
  const prediction = predict(question);
  return prediction ? `**${prediction.title}**\n\n${prediction.answer}` : UNSUPPORTED_REPLY;
}
