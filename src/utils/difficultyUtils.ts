/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  OrQuestionPair,
  PaperDifficultyAnalysis,
  PaperDifficultyTier,
  PaperDifficultyTierStats,
  PaperSubQuestion,
} from '../types/index.ts';

const TIER_ORDER: PaperDifficultyTier[] = ['Easy', 'Medium', 'Hard', 'Very Hard'];

const TIER_WEIGHT: Record<PaperDifficultyTier, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
  'Very Hard': 4,
};

/**
 * Maps a sub-question's difficulty, Bloom level, and marks into 4 exam difficulty tiers:
 * Easy, Medium, Hard, Very Hard.
 */
export function classifySubQuestionDifficulty(sub: Partial<PaperSubQuestion> & { difficulty?: string }): PaperDifficultyTier {
  const rawDiff = String(sub.difficulty || 'Medium').trim().toLowerCase();
  const bloom = String(sub.bloomsLevel || '').trim().toUpperCase();
  const marks = Number(sub.marks || 0);

  if (rawDiff === 'very hard' || rawDiff === 'very_hard') {
    return 'Very Hard';
  }

  const isHighOrderEvalOrCreate = bloom.startsWith('L5') || bloom.startsWith('L6');
  const isAnalyze = bloom.startsWith('L4');

  if (rawDiff === 'hard') {
    if (isHighOrderEvalOrCreate || (isAnalyze && marks >= 10)) {
      return 'Very Hard';
    }
    return 'Hard';
  }

  if (rawDiff === 'easy') {
    if (isAnalyze || isHighOrderEvalOrCreate) {
      return 'Medium';
    }
    return 'Easy';
  }

  // Medium baseline
  if (isHighOrderEvalOrCreate) {
    return 'Hard';
  }
  return 'Medium';
}

/**
 * Computes a complete 4-level paper difficulty distribution (Easy, Medium, Hard, Very Hard)
 * weighted by marks and accompanied by question counts and overall rating.
 */
export function computePaperDifficultyAnalysis(orPairs: OrQuestionPair[] = []): PaperDifficultyAnalysis {
  const counts: Record<PaperDifficultyTier, number> = {
    Easy: 0,
    Medium: 0,
    Hard: 0,
    'Very Hard': 0,
  };
  const marksMap: Record<PaperDifficultyTier, number> = {
    Easy: 0,
    Medium: 0,
    Hard: 0,
    'Very Hard': 0,
  };

  let totalQuestions = 0;
  let totalMarks = 0;
  let weightedSum = 0;

  for (const pair of orPairs || []) {
    const subs = [
      ...(pair.questionA?.subQuestions || []),
      ...(pair.questionB?.subQuestions || []),
    ];
    for (const sub of subs) {
      const tier = classifySubQuestionDifficulty(sub);
      const qMarks = Math.max(1, Number(sub.marks || 0));
      counts[tier] += 1;
      marksMap[tier] += qMarks;
      totalQuestions += 1;
      totalMarks += qMarks;
      weightedSum += TIER_WEIGHT[tier] * qMarks;
    }
  }

  const averageDifficultyIndex =
    totalMarks > 0 ? Number((weightedSum / totalMarks).toFixed(2)) : 2.0;

  let overallLevel: PaperDifficultyTier = 'Medium';
  if (averageDifficultyIndex >= 3.25) {
    overallLevel = 'Very Hard';
  } else if (averageDifficultyIndex >= 2.5) {
    overallLevel = 'Hard';
  } else if (averageDifficultyIndex >= 1.75) {
    overallLevel = 'Medium';
  } else {
    overallLevel = 'Easy';
  }

  const rawPercentages = TIER_ORDER.map((tier) =>
    totalMarks > 0 ? (marksMap[tier] / totalMarks) * 100 : 0
  );
  const rounded = rawPercentages.map((p) => Math.round(p));
  if (totalMarks > 0) {
    const diff = 100 - rounded.reduce((a, b) => a + b, 0);
    if (diff !== 0) {
      // Adjust the largest tier so percentages sum cleanly to 100%
      let maxIdx = 0;
      for (let i = 1; i < TIER_ORDER.length; i++) {
        if (marksMap[TIER_ORDER[i]] > marksMap[TIER_ORDER[maxIdx]]) {
          maxIdx = i;
        }
      }
      rounded[maxIdx] = Math.max(0, rounded[maxIdx] + diff);
    }
  }

  const breakdown: PaperDifficultyTierStats[] = TIER_ORDER.map((level, idx) => ({
    level,
    questionCount: counts[level],
    marks: marksMap[level],
    percentage: rounded[idx],
  }));

  const activeTiers = breakdown
    .filter((b) => b.questionCount > 0)
    .map((b) => `${b.level}: ${b.percentage}% (${b.questionCount} Q)`)
    .join(' · ');

  const summary =
    totalQuestions === 0
      ? 'No questions present to analyze difficulty.'
      : `Overall paper difficulty is rated ${overallLevel} (Index ${averageDifficultyIndex}/4.00 across ${totalQuestions} sub-questions, ${totalMarks} total pool marks). Distribution — ${activeTiers}.`;

  return {
    overallLevel,
    averageDifficultyIndex,
    totalQuestions,
    totalMarksEvaluated: totalMarks,
    breakdown,
    summary,
  };
}
