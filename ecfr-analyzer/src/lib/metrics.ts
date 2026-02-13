import { createHash } from "crypto";

export interface Metrics {
  wordCount: number;
  sectionCount: number;
  checksum: string;
  avgSentenceLength: number;
  wordsPerSection: number;
}

export function calculateMetrics(text: string, sectionCount: number): Metrics {
  const cleanText = text.replace(/\s+/g, " ").trim();
  const words = cleanText.split(/\s+/).filter((w) => w.length > 0);
  const wordCount = words.length;

  const checksum = createHash("sha256").update(cleanText).digest("hex").slice(0, 16);

  const sentences = cleanText.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const avgSentenceLength = sentences.length > 0
    ? words.length / sentences.length
    : 0;

  const wordsPerSection = sectionCount > 0 ? wordCount / sectionCount : 0;

  return {
    wordCount,
    sectionCount,
    checksum,
    avgSentenceLength: Math.round(avgSentenceLength * 10) / 10,
    wordsPerSection: Math.round(wordsPerSection * 10) / 10,
  };
}
