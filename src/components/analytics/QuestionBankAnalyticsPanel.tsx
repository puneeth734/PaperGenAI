/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Subject, QuestionBankItem } from '../../types/index.ts';
import {
  BarChart3,
  Download,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Copy,
  CheckCircle2,
  Sparkles,
  FileSpreadsheet,
  FileJson,
  Layers,
} from 'lucide-react';

interface AnalyticsPayload {
  generatedAt: string;
  totalSubjects: number;
  totalQuestions: number;
  validatedQuestions: number;
  averageQualityScore: number | null;
  averagePgSuitabilityScore: number | null;
  flaggedQuestionsCount: number;
  duplicatePairsCount: number;
  duplicatePairs: Array<{
    subjectCode: string;
    questionIdA: string;
    questionIdB: string;
    similarityScore: number;
    textA: string;
    textB: string;
  }>;
  bloomDistribution: Record<string, number>;
  difficultyDistribution: Record<string, number>;
  coDistribution: Record<string, number>;
  reviewStatusDistribution: Record<string, number>;
  subjectCoverage: Array<{
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    semester: number;
    totalQuestions: number;
    syllabusCoveragePercentage: number;
    modules: Array<{
      moduleNumber: number;
      title: string;
      questionCount: number;
      totalTopics: number;
      coveredTopicsCount: number;
      uncoveredTopics: string[];
      coveragePercentage: number;
    }>;
  }>;
}

interface Props {
  subjects: Subject[];
  questions?: QuestionBankItem[];
  defaultSubjectId?: string;
  onQuestionsUpdated?: () => void;
}

export const QuestionBankAnalyticsPanel: React.FC<Props> = ({
  subjects,
  questions = [],
  defaultSubjectId,
  onQuestionsUpdated,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    defaultSubjectId || (subjects[0]?.id ?? 'all')
  );
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (defaultSubjectId && subjects.some((s) => s.id === defaultSubjectId)) {
      setSelectedSubjectId(defaultSubjectId);
    }
  }, [defaultSubjectId, subjects]);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = selectedSubjectId && selectedSubjectId !== 'all'
        ? `?subjectId=${encodeURIComponent(selectedSubjectId)}`
        : '';
      const res = await fetch(`/api/analytics/question-bank${qs}`, {
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to load question bank analytics.');
      } else {
        setAnalytics(data);
      }
    } catch (err: any) {
      setError(err.message || 'Network error fetching analytics.');
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectId]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleRunSubjectAudit = async () => {
    const targetId =
      selectedSubjectId === 'all' ? subjects[0]?.id : selectedSubjectId;
    if (!targetId) {
      setError('Select a specific subject to run Hybrid AI validation.');
      return;
    }
    setAuditing(true);
    setError('');
    setStatusMessage('');
    try {
      const res = await fetch('/api/questions/validate-subject', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId: targetId, useGemini: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Hybrid AI audit failed.');
      } else {
        setAnalytics(data.analytics);
        setStatusMessage(
          `Audited ${data.auditedCount} questions for ${data.subjectCode} (${data.geminiEnhancedCount} Gemini + deterministic, ${data.auditedCount - data.geminiEnhancedCount} deterministic rule engine). Official syllabus remained unmodified.${data.quotaNotice ? ` Note: ${data.quotaNotice}` : ''}`
        );
        onQuestionsUpdated?.();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to execute hybrid AI audit.');
    } finally {
      setAuditing(false);
    }
  };

  const handleDownloadReport = (format: 'csv' | 'json') => {
    const qs = new URLSearchParams({ format });
    if (selectedSubjectId && selectedSubjectId !== 'all') {
      qs.set('subjectId', selectedSubjectId);
    }
    window.location.href = `/api/analytics/question-bank/report?${qs.toString()}`;
  };

  const scopedQuestions =
    selectedSubjectId === 'all'
      ? questions
      : questions.filter((q) => q.subjectId === selectedSubjectId);
  const flaggedQuestions = scopedQuestions.filter(
    (q) => q.aiValidation && q.aiValidation.issuesDetected.length > 0
  );

  const maxBloomVal = analytics
    ? Math.max(1, ...Object.values(analytics.bloomDistribution))
    : 1;
  const maxCoVal = analytics
    ? Math.max(1, ...Object.values(analytics.coDistribution))
    : 1;

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 font-semibold text-xs uppercase tracking-wider mb-1">
              <BarChart3 className="w-4 h-4" />
              Hybrid AI Question Bank Validation &amp; Syllabus Analytics
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              PG Suitability, Duplicate Detection &amp; Coverage Audit
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Validates questions strictly against the approved curriculum without modifying it. AI recommends; faculty &amp; HOD approve.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Subjects ({subjects.length})</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRunSubjectAudit}
              disabled={auditing || subjects.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {auditing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {auditing ? 'Auditing Question Bank...' : 'Run Hybrid AI Audit'}
            </button>

            <button
              type="button"
              onClick={() => handleDownloadReport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              CSV Report
            </button>

            <button
              type="button"
              onClick={() => handleDownloadReport('json')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-indigo-600" />
              JSON
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {statusMessage && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      {analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Scoped Questions
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {analytics.totalQuestions}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {analytics.validatedQuestions} audited
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Avg Academic Quality
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-indigo-700 font-mono tabular-nums">
                {analytics.averageQualityScore !== null ? `${analytics.averageQualityScore}%` : '—'}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                PG Depth:{' '}
                {analytics.averagePgSuitabilityScore !== null
                  ? `${analytics.averagePgSuitabilityScore}%`
                  : 'Run Audit'}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Duplicate / Repeated Pairs
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span
                className={`text-2xl font-bold font-mono tabular-nums ${
                  analytics.duplicatePairsCount > 0 ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                {analytics.duplicatePairsCount}
              </span>
              <span className="text-xs text-slate-500">Similarity &ge; 50%</span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Flagged Quality Issues
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span
                className={`text-2xl font-bold font-mono tabular-nums ${
                  analytics.flaggedQuestionsCount > 0 ? 'text-rose-600' : 'text-emerald-600'
                }`}
              >
                {analytics.flaggedQuestionsCount}
              </span>
              <span className="text-xs text-slate-500">Approved &amp; Pending</span>
            </div>
          </div>
        </div>
      )}

      {/* Bloom L1-L6 & CO1-CO4 Distribution Charts */}
      {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Revised Bloom&apos;s Taxonomy Distribution (L1–L6)
            </h3>
            <div className="space-y-3">
              {Object.entries(analytics.bloomDistribution).map(([level, count]) => {
                const pct = Math.round((count / maxBloomVal) * 100);
                return (
                  <div key={level} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{level}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {count}
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Course Outcome Mapping (CO1–CO4)
              </h3>
              <div className="grid grid-cols-4 gap-3">
                {Object.entries(analytics.coDistribution).map(([co, count]) => {
                  const pct = Math.round((count / maxCoVal) * 100);
                  return (
                    <div
                      key={co}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-center"
                    >
                      <div className="text-xs font-bold text-indigo-700">{co}</div>
                      <div className="text-xl font-bold text-slate-900 font-mono tabular-nums my-1">
                        {count}
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                Difficulty &amp; Review Workflow Breakdown
              </h4>
              <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                {Object.entries(analytics.difficultyDistribution).map(([diff, count]) => (
                  <div
                    key={diff}
                    className="px-3 py-2 rounded-lg border border-slate-200 flex items-center justify-between"
                  >
                    <span className="font-medium text-slate-700">{diff}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {Object.entries(analytics.reviewStatusDistribution).map(([status, count]) => (
                  <span
                    key={status}
                    className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono"
                  >
                    {status}: <strong>{count}</strong>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Module Syllabus Coverage & Gap Analysis */}
      {analytics && analytics.subjectCoverage.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Module-Wise Syllabus Coverage &amp; Topic Gap Analysis
              </h3>
              <p className="text-xs text-slate-500">
                Cross-references approved syllabus topics against question bank items to expose uncovered syllabus areas.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {analytics.subjectCoverage.map((subj) => (
              <div
                key={subj.subjectId}
                className="border border-slate-200 rounded-lg p-4 bg-slate-50/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="text-xs font-mono font-bold text-indigo-700 mr-2">
                      {subj.subjectCode}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{subj.subjectName}</span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700">
                    Overall Coverage:{' '}
                    <strong className="text-indigo-700">{subj.syllabusCoveragePercentage}%</strong> ·{' '}
                    {subj.totalQuestions} Questions
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {subj.modules.map((mod) => (
                    <div
                      key={mod.moduleNumber}
                      className="bg-white border border-slate-200 rounded-lg p-3"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-900 mb-1">
                        <span>Module {mod.moduleNumber}</span>
                        <span className="font-mono tabular-nums text-indigo-700">
                          {mod.coveragePercentage}% ({mod.questionCount} Qs)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-1 mb-2">{mod.title}</p>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-2">
                        <div
                          className={`h-full ${
                            mod.coveragePercentage >= 70
                              ? 'bg-emerald-600'
                              : mod.coveragePercentage >= 40
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${mod.coveragePercentage}%` }}
                        />
                      </div>
                      {mod.uncoveredTopics.length > 0 ? (
                        <p className="text-[11px] text-rose-700">
                          Gaps: {mod.uncoveredTopics.slice(0, 3).join(', ')}
                          {mod.uncoveredTopics.length > 3
                            ? ` +${mod.uncoveredTopics.length - 3} more`
                            : ''}
                        </p>
                      ) : (
                        <p className="text-[11px] text-emerald-700">All syllabus topics covered.</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Duplicate Detection Table */}
      {analytics && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Copy className="w-4 h-4 text-amber-600" />
            Duplicate &amp; Near-Repeated Question Pairs ({analytics.duplicatePairs.length})
          </h3>
          {analytics.duplicatePairs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
              No duplicate or highly repetitive question pairs detected in the current scope.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3">Similarity</th>
                    <th className="py-2 pr-3">Question A</th>
                    <th className="py-2">Question B</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.duplicatePairs.slice(0, 15).map((pair, i) => (
                    <tr key={`${pair.questionIdA}-${pair.questionIdB}-${i}`}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-indigo-700">
                        {pair.subjectCode}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums font-bold text-amber-700">
                        {pair.similarityScore}%
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 max-w-xs">{pair.textA}</td>
                      <td className="py-2.5 text-slate-700 max-w-xs">{pair.textB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Audited Issues with Explainable AI Reasoning */}
      {flaggedQuestions.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Flagged Question Quality &amp; Explainable AI Notes ({flaggedQuestions.length})
          </h3>
          <div className="space-y-3">
            {flaggedQuestions.slice(0, 12).map((q) => (
              <div
                key={q.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900">
                    {q.subjectCode} · Mod {q.moduleId} · {q.marks}M · {q.bloomsLevel}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    Overall {q.aiValidation?.overallScore}% · PG {q.aiValidation?.pgSuitabilityScore}% ·{' '}
                    {q.aiValidation?.validationMode === 'hybrid_gemini_deterministic'
                      ? 'Hybrid Gemini + Rules'
                      : 'Deterministic Engine'}
                  </span>
                </div>
                <p className="text-xs text-slate-800">{q.questionText}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {q.aiValidation?.issuesDetected.map((issue, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                        issue.severity === 'error'
                          ? 'bg-rose-100 text-rose-800'
                          : issue.severity === 'warning'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {issue.code}: {issue.message}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-600 italic">
                  {q.aiValidation?.explainableReasoning}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && !analytics && (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Loading question bank analytics...
        </div>
      )}
    </div>
  );
};
