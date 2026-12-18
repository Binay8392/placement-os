export type Weights = Record<string, number>;
export type Model = {
  version: string;
  kind: string;
  topicCount: number;
  trainingExamples: number;
  datasetSha256: string;
  stopWords: string[];
  idf: Weights;
  topics: Record<string, { title: string; answer: string }>;
  vectors: Array<{ topic: string; weights: Weights }>;
};
