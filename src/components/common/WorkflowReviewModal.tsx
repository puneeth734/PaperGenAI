/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  BloomsLevel,
  Difficulty,
  QuestionBankItem,
  UserRole,
  WorkflowComment,
} from '../../types/index.ts';
import {
  X,
  Sparkles,
  History,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Send,
  Edit3,
} from 'lucide-react';

interface Props {
  question: QuestionBankItem;
  userRole: UserRole;
  onClose: () => void;
  onUpdated: (updated: QuestionBankItem) => void;
}

const ALL_BLOOM_LEVELS: BloomsLevel[] = [
  'L1 - Remember',
  'L2 - Understand',
  'L3 - Apply',
  'L4 - Analyze',
  'L5 - Evaluate',
  'L6 - Create',
];

export const WorkflowReviewModal: React.FC<Props> = ({
  question,
  userRole,
  onClose,
  onUpdated,
}) => {
  const [currentQ, setCurrentQ] = useState<QuestionBankItem>(question);
  const [comments, setComments] = useState<WorkflowComment[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(question.questionText);
  const [editTopic, setEditTopic] = useState(question.topic);
  const [editMarks, setEditMarks] = useState(question.marks);
  const [editBloom, setEditBloom] = useState<BloomsLevel>(question.bloomsLevel);
  const [editDiff, setEditDiff] = useState<Difficulty>(question.difficulty);
  const [editSolution, setEditSolution] = useState(question.solution);
  const [changeNote, setChangeNote] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadComments = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/workflow/comments?entityType=QUESTION&entityId=${encodeURIComponent(currentQ.id)}`,
        { credentials: 'include' }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setComments(data);
      }
    } catch {
      // Ignore
    }
  }, [currentQ.id]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleRunAiValidation = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/questions/${currentQ.id}/validate`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ useGemini: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'AI validation failed.');
      } else {
        setCurrentQ(data.question);
        onUpdated(data.question);
      }
    } catch (err: any) {
      setError(err.message || 'Network error running AI validation.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRevision = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/questions/${currentQ.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: editText,
          topic: editTopic,
          marks: editMarks,
          bloomsLevel: editBloom,
          difficulty: editDiff,
          solution: editSolution,
          changeNote: changeNote.trim() || 'Revised question content & solution',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save revision.');
      } else {
        setCurrentQ(data.question);
        onUpdated(data.question);
        setIsEditing(false);
        setChangeNote('');
      }
    } catch (err: any) {
      setError(err.message || 'Network error saving revision.');
    } finally {
      setBusy(false);
    }
  };

  const handleWorkflowTransition = async (
    action: 'SUBMIT' | 'RESUBMIT' | 'APPROVE' | 'REQUEST_CORRECTION' | 'REJECT'
  ) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/questions/${currentQ.id}/workflow`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, feedback: feedbackInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Workflow update failed.');
      } else {
        setCurrentQ(data.question);
        onUpdated(data.question);
        setFeedbackInput('');
        loadComments();
      }
    } catch (err: any) {
      setError(err.message || 'Network error executing workflow action.');
    } finally {
      setBusy(false);
    }
  };

  const handlePostComment = async () => {
    if (!newMessage.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/workflow/comments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: 'QUESTION',
          entityId: currentQ.id,
          subjectId: currentQ.subjectId,
          message: newMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not post comment.');
      } else {
        setNewMessage('');
        loadComments();
      }
    } catch (err: any) {
      setError(err.message || 'Network error posting comment.');
    } finally {
      setBusy(false);
    }
  };

  const isApprover = userRole === 'HOD' || userRole === 'ADMIN';
  const val = currentQ.aiValidation;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="font-bold text-indigo-700">{currentQ.subjectCode}</span>
              <span>· Mod {currentQ.moduleId}</span>
              <span>· {currentQ.courseOutcome}</span>
              <span>· v{currentQ.version || 1}</span>
              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
                {currentQ.reviewStatus || 'APPROVED'}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              Question Validation, Versioning &amp; Faculty–HOD Review
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Question View / Edit Form */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Current Question (Version {currentQ.version || 1})
              </span>
              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {isEditing ? 'Cancel Edit' : 'Correct / Create New Version'}
              </button>
            </div>

            {isEditing ? (
              <div className="space-y-3 pt-1">
                <textarea
                  rows={3}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={editTopic}
                    onChange={(e) => setEditTopic(e.target.value)}
                    placeholder="Topic"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={editMarks}
                    onChange={(e) => setEditMarks(Number(e.target.value) || 10)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                  />
                  <select
                    value={editBloom}
                    onChange={(e) => setEditBloom(e.target.value as BloomsLevel)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {ALL_BLOOM_LEVELS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <select
                    value={editDiff}
                    onChange={(e) => setEditDiff(e.target.value as Difficulty)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={editSolution}
                  onChange={(e) => setEditSolution(e.target.value)}
                  placeholder="Mandatory model solution..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={changeNote}
                    onChange={(e) => setChangeNote(e.target.value)}
                    placeholder="Version change summary (e.g. Added complexity derivation per HOD feedback)"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveRevision}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    Save as v{(currentQ.version || 1) + 1}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-slate-900">{currentQ.questionText}</p>
                <div className="text-xs text-slate-600">
                  <strong>Topic:</strong> {currentQ.topic} · <strong>Marks:</strong>{' '}
                  {currentQ.marks} · <strong>Bloom:</strong> {currentQ.bloomsLevel} ·{' '}
                  <strong>Difficulty:</strong> {currentQ.difficulty}
                </div>
                <p className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200">
                  <strong>Model Solution:</strong> {currentQ.solution}
                </p>
                {currentQ.revisionFeedback && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
                    <strong>HOD Feedback:</strong> {currentQ.revisionFeedback}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Hybrid AI Quality Scorecard */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                Hybrid AI Academic Quality Scorecard
              </h4>
              <button
                type="button"
                disabled={busy}
                onClick={handleRunAiValidation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                Re-Run Hybrid AI Validation
              </button>
            </div>

            {val ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500">Overall Score</div>
                    <div className="text-lg font-bold font-mono text-indigo-700">
                      {val.overallScore}/100
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500">PG Suitability</div>
                    <div className="text-lg font-bold font-mono text-slate-900">
                      {val.pgSuitabilityScore}/100
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500">Syllabus Relevance</div>
                    <div className="text-lg font-bold font-mono text-slate-900">
                      {val.syllabusRelevanceScore}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500">Duplicate Risk</div>
                    <div className="text-sm font-bold text-slate-900 uppercase mt-1">
                      {val.duplicateRisk} ({val.similarityScore}%)
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-700">
                  <strong>Conceptual Depth:</strong> {val.conceptualDepth} ·{' '}
                  <strong>Marks Check:</strong> {val.marksSuitability} ·{' '}
                  <strong>Suggested Bloom:</strong> {val.suggestedBloomsLevel}
                </div>
                <p className="text-xs text-slate-600 italic">{val.explainableReasoning}</p>

                {val.issuesDetected.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {val.issuesDetected.map((issue, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-medium"
                      >
                        {issue.code}: {issue.message}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No AI audit attached yet. Click &quot;Re-Run Hybrid AI Validation&quot; to inspect syllabus alignment, PG rigor, and duplicate similarity.
              </p>
            )}
          </div>

          {/* Workflow Decision Controls */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Workflow Actions ({userRole})
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={feedbackInput}
                onChange={(e) => setFeedbackInput(e.target.value)}
                placeholder="Optional review note or mandatory correction instructions..."
                className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              {!isApprover ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleWorkflowTransition(
                      currentQ.reviewStatus === 'REVISION_REQUESTED' ? 'RESUBMIT' : 'SUBMIT'
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                >
                  {currentQ.reviewStatus === 'REVISION_REQUESTED'
                    ? 'Resubmit to HOD'
                    : 'Submit for HOD Review'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleWorkflowTransition('APPROVE')}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleWorkflowTransition('REQUEST_CORRECTION')}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                  >
                    Request Correction
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleWorkflowTransition('REJECT')}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Reject
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Version History & Collaborative Comment Thread */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <History className="w-4 h-4 text-slate-600" />
                Version History ({currentQ.versionHistory?.length || 0} prior versions)
              </h4>
              {!currentQ.versionHistory || currentQ.versionHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Original version (v1) — no prior edits.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {[...currentQ.versionHistory].reverse().map((v) => (
                    <div
                      key={v.version}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex justify-between font-mono text-[11px] text-slate-500">
                        <span>v{v.version} · {v.editedBy}</span>
                        <span>{v.editedAt}</span>
                      </div>
                      <p className="text-slate-800 mt-1 line-clamp-2">{v.questionText}</p>
                      <p className="text-[11px] text-indigo-700 mt-0.5">{v.changeNote}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 flex flex-col">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                Faculty ↔ HOD Discussion ({comments.length})
              </h4>
              <div className="flex-1 space-y-2 max-h-40 overflow-y-auto">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-500">No comments posted yet.</p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex justify-between text-[11px]">
                        <span className="font-bold text-slate-800">
                          {c.senderName} ({c.senderRole})
                        </span>
                        <span className="font-mono text-indigo-700">{c.actionType}</span>
                      </div>
                      <p className="text-slate-700 mt-1">{c.message}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Write note..."
                  className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={busy || !newMessage.trim()}
                  onClick={handlePostComment}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
