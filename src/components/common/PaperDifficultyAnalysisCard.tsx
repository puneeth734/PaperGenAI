/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BarChart3 } from 'lucide-react';
import { PaperDifficultyAnalysis, PaperDifficultyTier } from '../../types/index.ts';

interface Props {
  analysis: PaperDifficultyAnalysis;
  compact?: boolean;
}

const TIER_STYLES: Record<
  PaperDifficultyTier,
  { badge: string; bar: string; card: string; text: string }
> = {
  Easy: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-500',
    card: 'bg-emerald-50/60 border-emerald-200',
    text: 'text-emerald-900',
  },
  Medium: {
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    bar: 'bg-sky-500',
    card: 'bg-sky-50/60 border-sky-200',
    text: 'text-sky-900',
  },
  Hard: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    card: 'bg-amber-50/60 border-amber-200',
    text: 'text-amber-900',
  },
  'Very Hard': {
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    bar: 'bg-rose-600',
    card: 'bg-rose-50/60 border-rose-200',
    text: 'text-rose-900',
  },
};

export const PaperDifficultyAnalysisCard: React.FC<Props> = ({ analysis, compact = false }) => {
  if (!analysis || !Array.isArray(analysis.breakdown)) return null;
  const overallStyle = TIER_STYLES[analysis.overallLevel] || TIER_STYLES.Medium;

  return (
    <div className={`bg-white border border-slate-200 rounded-lg ${compact ? 'p-3.5' : 'p-4 sm:p-5'} shadow-xs space-y-3 w-full min-w-0`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Overall Paper Difficulty Analysis</span>
          </h4>
          <p className="text-[11px] text-slate-600 mt-0.5 break-words">
            {analysis.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono text-[11px] font-semibold text-slate-700">
            Index: {analysis.averageDifficultyIndex.toFixed(2)} / 4.00
          </span>
          <span className={`px-2.5 py-1 rounded-md border font-mono text-xs font-bold ${overallStyle.badge}`}>
            Overall: {analysis.overallLevel}
          </span>
        </div>
      </div>

      {/* 4-Level Breakdown Grid: Easy, Medium, Hard, Very Hard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        {analysis.breakdown.map((tier) => {
          const st = TIER_STYLES[tier.level] || TIER_STYLES.Medium;
          return (
            <div
              key={tier.level}
              className={`p-3 rounded-lg border space-y-2 min-w-0 ${st.card}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`font-bold text-xs ${st.text}`}>{tier.level}</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {tier.percentage}%
                </span>
              </div>
              <div className="w-full h-2 bg-white/90 rounded-full overflow-hidden border border-slate-200/70">
                <div
                  className={`h-full rounded-full transition-all ${st.bar}`}
                  style={{ width: `${Math.min(100, Math.max(0, tier.percentage))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                <span>{tier.questionCount} Questions</span>
                <span>{tier.marks} Marks</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
