export type Weights = Record<string, number>;
export type WeightedTopic = { topic: string; weights: Weights };
export type Calibration = {
  neighborBlend: number;
  minSimilarity: number;
  minMargin: number;
  minCoverage: number;
};
export type Model = {
  version: string;
  kind: string;
  topicCount: number;
  trainingExamples: number;
  datasetSha256: string;
  stopWords: string[];
  aliases: Record<string, string>;
  idf: Weights;
  topics: Record<string, { title: string; answer: string }>;
  vectors: WeightedTopic[];
  centroids: WeightedTopic[];
  settings: Calibration;
};
