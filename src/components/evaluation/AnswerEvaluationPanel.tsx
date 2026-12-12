/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  QuestionBankItem,
  StudentAnswerEvaluation,
  Subject,
} from '../../types/index.ts';
import {
  CheckCircle2,
  AlertCircle,
  Scale,
  UserCheck,
  RefreshCw,
  FileCheck2,
  XCircle,
  Trash2,
} from 'lucide-react';

interface Props {
  subjects: Subject[];
  questions: QuestionBankItem[];
  onSolutionUpdated?: () => void;
}

export const AnswerEvaluationPanel: React.FC<Props> = ({
  subjects: _subjects,
  questions: _questions,
  onSolutionUpdated,
}) => {
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<StudentAnswerEvaluation | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [commentsDraft, setCommentsDraft] = useState<Record<string, string>>({});
  const [evaluations, setEvaluations] = useState<StudentAnswerEvaluation[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadEvaluations = useCallback(async () => {
    try {
      const res = await fetch('/api/evaluations', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setEvaluations(data);
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    loadEvaluations();
  }, [loadEvaluations]);

  const handleApproveMarks = async (ev: StudentAnswerEvaluation) => {
    const raw = marksDraft[ev.id] ?? String(ev.facultyApprovedMarks ?? ev.aiRecommendedMarks ?? ev.maxMarks);
    const parsed = Number(raw);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > ev.maxMarks) {
      setError(`Final marks must be between 0 and ${ev.maxMarks}.`);
      return;
    }
    setApprovingId(ev.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/evaluations/${ev.id}/approve`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          finalMarks: parsed,
          facultyComments: commentsDraft[ev.id] || '',
          updateQuestionSolution: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to approve student solution.');
      } else {
        setEvaluations((prev) =>
          prev.map((item) => (item.id === ev.id ? data.evaluation : item))
        );
        if (onSolutionUpdated) {
          onSolutionUpdated();
        }
        setNotice(
          `Approved solution from ${ev.studentName} (${ev.studentUsn}) with ${data.evaluation.facultyApprovedMarks}/${ev.maxMarks} marks${
            data.solutionUpdatedToQuestion
              ? ' — question model solution updated so this answer now appears on the question.'
              : '.'
          }`
        );
      }
    } catch (err: any) {
      setError(err.message || 'Network error approving student solution.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectAnswer = async (ev: StudentAnswerEvaluation) => {
    setRejectingId(ev.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/evaluations/${ev.id}/reject`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          facultyComments: commentsDraft[ev.id] || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to reject student submission.');
      } else {
        setEvaluations((prev) => prev.filter((item) => item.id !== ev.id));
        setNotice(
          `Rejected submission from ${ev.studentName} (${ev.studentUsn}) and removed it from the active evaluation queue. The question solution was not changed.`
        );
      }
    } catch (err: any) {
      setError(err.message || 'Network error rejecting student submission.');
    } finally {
      setRejectingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setIsDeleting(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/evaluations/${confirmDeleteItem.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to delete student submission.');
      } else {
        const deletedTarget = confirmDeleteItem;
        setEvaluations((prev) => prev.filter((item) => item.id !== deletedTarget.id));
        setConfirmDeleteItem(null);
        setNotice(
          `Deleted submission from ${deletedTarget.studentName} (${deletedTarget.studentUsn}) from the active queue.`
        );
      }
    } catch (err: any) {
      setError(err.message || 'Network error deleting student submission.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner explaining Faculty Student-Solution Review Queue */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <Scale className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-bold text-amber-900">
            Student Alternative Solution Review Queue — Faculty Verification
          </h3>
          <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
            Review alternative solutions submitted by students for your assigned course questions. If a student&apos;s answer is accurate and suitable, approve it to award marks and automatically update that question&apos;s displayed solution; otherwise, reject the submission with feedback.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Evaluation Queue & Faculty Final Approval / Rejection */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-indigo-600" />
            Student-Submitted Solutions ({evaluations.length})
          </h3>
          <button
            type="button"
            onClick={loadEvaluations}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {evaluations.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-lg">
            No student-submitted alternative solutions are waiting in your queue right now. When students submit their own solution to a question from the Student Portal, it will appear here for your approval or rejection.
          </p>
        ) : (
          <div className="space-y-4">
            {evaluations.map((ev) => {
              const isFinalized =
                ev.status === 'FACULTY_APPROVED' || ev.status === 'MARKS_ADJUSTED';
              const isRejected = ev.status === 'REJECTED';
              return (
                <div
                  key={ev.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-indigo-700 mr-2">
                        {ev.studentUsn}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{ev.studentName}</span>
                      <span className="text-xs text-slate-500 ml-2">
                        · {ev.subjectCode} · Max {ev.maxMarks}M
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ev.submittedByRole === 'STUDENT' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[11px] font-semibold">
                          Student Submission{ev.targetFacultyName ? ` · To ${ev.targetFacultyName}` : ''}
                        </span>
                      )}
                      {ev.solutionUpdatedToQuestion && (
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-semibold">
                          Question Solution Updated
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isRejected
                            ? 'bg-rose-100 text-rose-800'
                            : isFinalized
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-slate-900">{ev.questionText}</p>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                    <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                      <span className="text-[11px] font-bold text-slate-600 uppercase block">
                        Current Reference Solution:
                      </span>
                      <p className="text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {ev.modelAnswerSnapshot || 'No reference solution recorded.'}
                      </p>
                    </div>
                    <div className="bg-indigo-50/40 p-3 rounded-lg border border-indigo-200 space-y-1">
                      <span className="text-[11px] font-bold text-indigo-900 uppercase block">
                        Student&apos;s Submitted Solution:
                      </span>
                      <p className="text-slate-900 whitespace-pre-wrap leading-relaxed font-medium">
                        {ev.studentAnswer}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <div className="text-[11px] text-slate-500">Semantic Equivalence</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-indigo-700">
                        {ev.aiSemanticMatchScore}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <div className="text-[11px] text-slate-500">Advisory Score</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                        {ev.aiRecommendedMarks} / {ev.maxMarks}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <div className="text-[11px] text-slate-500">Faculty Decision</div>
                      <div
                        className={`text-lg font-bold font-mono tabular-nums ${
                          isRejected
                            ? 'text-rose-700'
                            : isFinalized
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {isRejected
                          ? 'Rejected (0)'
                          : ev.facultyApprovedMarks !== undefined
                          ? `${ev.facultyApprovedMarks} / ${ev.maxMarks}`
                          : 'Pending Review'}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700">
                    <strong>Concept Comparison:</strong> {ev.aiExplanation}
                  </p>

                  {/* Faculty Human Approval & Rejection Controls */}
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-slate-700">Marks:</label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={ev.maxMarks}
                        value={
                          marksDraft[ev.id] ??
                          String(ev.facultyApprovedMarks ?? ev.aiRecommendedMarks ?? ev.maxMarks)
                        }
                        onChange={(e) =>
                          setMarksDraft((prev) => ({ ...prev, [ev.id]: e.target.value }))
                        }
                        className="w-20 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Faculty remarks / reason for approval or rejection..."
                      value={commentsDraft[ev.id] ?? (ev.facultyComments || '')}
                      onChange={(e) =>
                        setCommentsDraft((prev) => ({ ...prev, [ev.id]: e.target.value }))
                      }
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={approvingId === ev.id || rejectingId === ev.id}
                        onClick={() => handleApproveMarks(ev)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        {approvingId === ev.id
                          ? 'Approving...'
                          : isFinalized
                          ? 'Approve & Update Solution'
                          : 'Proceed & Update Question Answer'}
                      </button>
                      <button
                        type="button"
                        disabled={rejectingId === ev.id || approvingId === ev.id || isDeleting}
                        onClick={() => handleRejectAnswer(ev)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {rejectingId === ev.id ? 'Rejecting...' : 'Reject'}
                      </button>
                      <button
                        type="button"
                        disabled={rejectingId === ev.id || approvingId === ev.id || isDeleting}
                        onClick={() => setConfirmDeleteItem(ev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 disabled:opacity-50 cursor-pointer"
                        title="Delete submission from active evaluation queue"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* In-App Delete Confirmation Modal */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-rose-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-200" />
                <h4 className="font-bold text-sm">Delete Student Submission</h4>
              </div>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to delete the submitted answer from{' '}
                <strong className="text-slate-900">{confirmDeleteItem.studentName}</strong> ({confirmDeleteItem.studentUsn}) for{' '}
                <strong className="text-indigo-700">{confirmDeleteItem.subjectCode}</strong>?
              </p>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600">
                It will be removed immediately from the active Answer Evaluation Dashboard while preserving the academic audit log entry.
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDeleteItem(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeleting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
