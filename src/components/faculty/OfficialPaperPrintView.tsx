/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { GeneratedQuestionPaper, UserRole } from '../../types/index.ts';
import {
  Printer,
  Download,
  ArrowLeft,
  CheckCircle,
  Copy,
  Check,
  FileText,
  ListChecks,
  BookOpen,
  Award,
  Lock,
  KeyRound,
  AlertTriangle,
  X,
} from 'lucide-react';
import { generateMarkingScheme } from '../../utils/schemeUtils.ts';
import { computePaperDifficultyAnalysis } from '../../utils/difficultyUtils.ts';
import { getPaperCieInfo } from '../../utils/cieUtils.ts';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { PaperDifficultyAnalysisCard } from '../common/PaperDifficultyAnalysisCard.tsx';
import {
  exportQuestionPaperPdf,
  exportSchemeAndSolutionsPdf,
  exportCompleteDossierPdf,
} from '../../utils/pdfExportUtils.ts';

interface Props {
  paper: GeneratedQuestionPaper;
  onBack: () => void;
  onApprove?: (paper: GeneratedQuestionPaper) => void;
  initialMode?: 'paper' | 'scheme' | 'combined';
  autoPrintMode?: 'paper' | 'scheme' | 'combined' | null;
  onAutoPrintConsumed?: () => void;
  currentUserRole?: UserRole;
  onPaperUnlocked?: (paper: GeneratedQuestionPaper) => void;
  collectionMode?: boolean;
}

export const OfficialPaperPrintView: React.FC<Props> = ({
  paper: initialPaper,
  onBack,
  onApprove,
  initialMode = 'paper',
  autoPrintMode = null,
  onAutoPrintConsumed,
  currentUserRole,
  onPaperUnlocked,
  collectionMode = false,
}) => {
  const [paper, setPaper] = useState<GeneratedQuestionPaper>(initialPaper);
  const [viewMode, setViewMode] = useState<'paper' | 'scheme' | 'combined'>(initialMode);
  const [isApproved, setIsApproved] = useState(initialPaper.approved || false);
  const [copied, setCopied] = useState(false);

  // SEE Main Security Code Verification & Paper Collection Save State
  const [securityCodeInput, setSecurityCodeInput] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    'print' | 'pdf_paper' | 'pdf_scheme' | 'pdf_combined' | 'download_scheme' | null
  >(null);
  const [showDownloadCodeModal, setShowDownloadCodeModal] = useState(false);

  const [showSaveCollectionModal, setShowSaveCollectionModal] = useState(false);
  const [collectionPasscodeInput, setCollectionPasscodeInput] = useState('');
  const [collectionSaveError, setCollectionSaveError] = useState('');
  const [isSavingCollection, setIsSavingCollection] = useState(false);

  useEffect(() => {
    setPaper(initialPaper);
    setIsApproved(initialPaper.approved || false);
  }, [initialPaper]);

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  const isSeeMain = paper.paperCategory === 'SEE_MAIN';
  const paperCieInfo = paper.examType === 'CIE' ? getPaperCieInfo(paper) : null;
  const isSeeModel = paper.paperCategory === 'SEE_MODEL';
  const isSavedInCollection = Boolean(paper.savedToCollection);
  const isPdfCollectionView = collectionMode || isSavedInCollection;
  const isConfidentialProtected =
    isSavedInCollection || Boolean(paper.passcodeConfigured);
  const isAdminOrDefault = !currentUserRole || currentUserRole === 'ADMIN';

  const handleVerifyAndUnlockSeeMain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!securityCodeInput.trim()) {
      setSecurityError('Please enter the confidential security passcode.');
      return;
    }
    setIsVerifyingCode(true);
    setSecurityError('');
    try {
      const res = await fetch(`/api/paper/${paper.id}/unlock`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: securityCodeInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSecurityError(data.error || 'Invalid security passcode.');
      } else if (data.paper) {
        setPaper(data.paper);
        setSecurityCodeInput('');
        if (onPaperUnlocked) onPaperUnlocked(data.paper);
      }
    } catch {
      setSecurityError('Network error verifying security passcode.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const runPostAuthorizedAction = (
    action: 'print' | 'pdf_paper' | 'pdf_scheme' | 'pdf_combined' | 'download_scheme',
    targetPaper: GeneratedQuestionPaper,
    modeChanged: boolean
  ) => {
    if (action === 'pdf_paper') {
      exportQuestionPaperPdf(targetPaper);
    } else if (action === 'pdf_scheme') {
      exportSchemeAndSolutionsPdf(targetPaper);
    } else if (action === 'pdf_combined') {
      exportCompleteDossierPdf(targetPaper);
    } else if (action === 'download_scheme') {
      executeDownloadScheme(targetPaper);
    } else {
      if (modeChanged) {
        setTimeout(() => window.print(), 120);
      } else {
        window.print();
      }
    }
  };

  const authorizeSeeMainDownloadOrPrint = async (
    action: 'print' | 'pdf_paper' | 'pdf_scheme' | 'pdf_combined' | 'download_scheme',
    submittedCode?: string,
    targetViewMode?: 'paper' | 'scheme' | 'combined'
  ) => {
    const modeChanged = Boolean(targetViewMode && targetViewMode !== viewMode);
    if (targetViewMode && targetViewMode !== viewMode) {
      setViewMode(targetViewMode);
    }

    if (!isConfidentialProtected) {
      runPostAuthorizedAction(action, paper, modeChanged);
      return;
    }

    setIsVerifyingCode(true);
    setSecurityError('');
    try {
      const res = await fetch(`/api/paper/${paper.id}/see-main-download`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submittedCode ? { code: submittedCode.trim() } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.requiresSecurityCode || res.status === 403) {
          setPendingAction(action);
          setShowDownloadCodeModal(true);
          if (submittedCode) {
            setSecurityError(data.error || 'Invalid security passcode.');
          }
        } else {
          setSecurityError(data.error || 'Failed to authorize confidential paper access.');
        }
        return;
      }

      const unlocked: GeneratedQuestionPaper = data.paper || paper;
      setPaper(unlocked);
      if (onPaperUnlocked) onPaperUnlocked(unlocked);
      setShowDownloadCodeModal(false);
      setSecurityCodeInput('');
      setPendingAction(null);

      runPostAuthorizedAction(action, unlocked, modeChanged);
    } catch {
      setSecurityError('Network error authorizing confidential paper access.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handlePrint = (targetMode?: 'paper' | 'scheme' | 'combined') => {
    if (isPdfCollectionView) {
      const pdfAction =
        targetMode === 'scheme'
          ? 'pdf_scheme'
          : targetMode === 'combined'
          ? 'pdf_combined'
          : 'pdf_paper';
      authorizeSeeMainDownloadOrPrint(pdfAction, undefined, targetMode);
      return;
    }
    authorizeSeeMainDownloadOrPrint('print', undefined, targetMode);
  };

  useEffect(() => {
    if (!autoPrintMode || paper.confidentialLocked) return;
    setViewMode(autoPrintMode);
    const timer = setTimeout(() => {
      authorizeSeeMainDownloadOrPrint('print', undefined, autoPrintMode);
      onAutoPrintConsumed?.();
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrintMode, paper.confidentialLocked]);

  const buildCompletePaperWithScheme = (source: GeneratedQuestionPaper): GeneratedQuestionPaper => {
    if (Array.isArray(source.schemeOfValuation) && source.schemeOfValuation.length > 0) {
      return source;
    }
    const builtScheme = (source.orPairs || []).flatMap((pair) => [
      ...(pair.questionA?.subQuestions || []).map((sub) => ({
        pairIndex: pair.pairIndex,
        moduleId: pair.moduleId,
        questionNumber: pair.questionA.questionNumber,
        subNumber: sub.subNumber,
        marks: sub.marks,
        topic: sub.topic,
        courseOutcome: sub.courseOutcome,
        bloomsLevel: sub.bloomsLevel,
        markingScheme: generateMarkingScheme(sub.marks, sub.text, sub.topic).map((st) => ({
          criterion: `${st.component}: ${st.criteria}`,
          marks: st.marks,
        })),
        modelSolution: sub.solution,
      })),
      ...(pair.questionB?.subQuestions || []).map((sub) => ({
        pairIndex: pair.pairIndex,
        moduleId: pair.moduleId,
        questionNumber: pair.questionB.questionNumber,
        subNumber: sub.subNumber,
        marks: sub.marks,
        topic: sub.topic,
        courseOutcome: sub.courseOutcome,
        bloomsLevel: sub.bloomsLevel,
        markingScheme: generateMarkingScheme(sub.marks, sub.text, sub.topic).map((st) => ({
          criterion: `${st.component}: ${st.criteria}`,
          marks: st.marks,
        })),
        modelSolution: sub.solution,
      })),
    ]);
    return { ...source, schemeOfValuation: builtScheme };
  };

  const submitSaveToPaperCollection = async (passcodeToUse?: string) => {
    setIsSavingCollection(true);
    setCollectionSaveError('');
    try {
      const completePaperPayload = buildCompletePaperWithScheme(paper);
      const res = await fetch('/api/paper/save', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paper: completePaperPayload,
          saveToCollection: true,
          passcode: passcodeToUse?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.requiresPasscode) {
          setShowSaveCollectionModal(true);
        }
        setCollectionSaveError(data.error || 'Failed to save paper to Paper Collection.');
        return;
      }
      const savedPaper: GeneratedQuestionPaper = data.paper || {
        ...completePaperPayload,
        savedToCollection: true,
        approved: true,
      };
      setPaper(savedPaper);
      setIsApproved(true);
      setShowSaveCollectionModal(false);
      setCollectionPasscodeInput('');
      if (onApprove) onApprove(savedPaper);
    } catch {
      setCollectionSaveError('Network error saving paper to Paper Collection.');
    } finally {
      setIsSavingCollection(false);
    }
  };

  const handleApprove = () => {
    if (isAdminOrDefault) {
      if (paper.passcodeConfigured) {
        submitSaveToPaperCollection();
      } else {
        setCollectionSaveError('');
        setShowSaveCollectionModal(true);
      }
      return;
    }
    setIsApproved(true);
    if (onApprove) onApprove(paper);
  };

  // Generate downloadable plain text/markdown scheme & solution document
  const executeDownloadScheme = (targetPaper: GeneratedQuestionPaper) => {
    let content = `================================================================================\n`;
    content += `SJB INSTITUTE OF TECHNOLOGY (AUTONOMOUS INSTITUTE)\n`;
    content += `DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)\n`;
    content += `SCHEME OF VALUATION & MODEL SOLUTIONS\n`;
    content += `================================================================================\n\n`;
    const targetCie = targetPaper.examType === 'CIE' ? getPaperCieInfo(targetPaper) : null;
    content += `Course: ${targetPaper.subjectCode} - ${targetPaper.subjectName}\n`;
    content += `Examination: ${targetPaper.examType === 'CIE' ? `Continuous Internal Evaluation (${targetCie?.displayLabel || 'CIE'}${targetCie?.moduleRangeLabel ? ` · ${targetCie.moduleRangeLabel}` : ''})` : targetPaper.paperCategory === 'SEE_MAIN' ? 'Semester End Examination (SEE Main - Confidential)' : 'Semester End Examination (SEE Model)'}${targetPaper.paperSet ? ` · ${targetPaper.paperSet}` : ''}\n`;
    content += `Academic Year: ${targetPaper.academicYear} | Semester: ${targetPaper.semester}\n`;
    content += `Max Marks: ${targetPaper.maximumMarks} Marks | Duration: ${targetPaper.durationMinutes} Minutes\n`;
    content += `Paper Setter / Authority: ${targetPaper.generatedByName || 'Department Authority'}\n\n`;
    content += `GENERAL EVALUATION GUIDELINES:\n`;
    content += `1. Award full credit for alternative mathematically and technically sound solutions.\n`;
    content += `2. Adhere strictly to the step-wise marks distribution provided below.\n`;
    content += `3. Partial credit must be awarded for correct intermediate algorithmic steps, flowcharts, or equations.\n\n`;
    content += `================================================================================\n`;
    content += `DETAILED STEP-WISE SCHEME OF VALUATION & MODEL ANSWERS\n`;
    content += `================================================================================\n\n`;

    targetPaper.orPairs.forEach((pair) => {
      content += `--------------------------------------------------------------------------------\n`;
      content += `MODULE ${pair.moduleId}: ${pair.moduleTitle.toUpperCase()}\n`;
      content += `--------------------------------------------------------------------------------\n\n`;

      // Question A
      content += `QUESTION ${pair.questionA.questionNumber} (Total: ${pair.questionA.totalMarks} Marks):\n`;
      pair.questionA.subQuestions.forEach((s) => {
        content += `\n(${s.subNumber}) ${s.text} [${s.marks} Marks] | CO: ${s.courseOutcome} | Bloom: ${s.bloomsLevel}\n`;
        content += `Step-wise Marking Scheme:\n`;
        const steps = generateMarkingScheme(s.marks, s.text, s.topic);
        steps.forEach((st) => {
          content += `  • [${st.marks}M] ${st.component}: ${st.criteria}\n`;
        });
        content += `\nModel Solution / Answer Key:\n${s.solution}\n`;
      });

      // Question B (OR Alternative)
      content += `\n--- OR ALTERNATIVE ---\n\n`;
      content += `QUESTION ${pair.questionB.questionNumber} (Total: ${pair.questionB.totalMarks} Marks):\n`;
      pair.questionB.subQuestions.forEach((s) => {
        content += `\n(${s.subNumber}) ${s.text} [${s.marks} Marks] | CO: ${s.courseOutcome} | Bloom: ${s.bloomsLevel}\n`;
        content += `Step-wise Marking Scheme:\n`;
        const steps = generateMarkingScheme(s.marks, s.text, s.topic);
        steps.forEach((st) => {
          content += `  • [${st.marks}M] ${st.component}: ${st.criteria}\n`;
        });
        content += `\nModel Solution / Answer Key:\n${s.solution}\n`;
      });
      content += `\n\n`;
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${targetPaper.subjectCode}_${targetPaper.paperCategory || targetPaper.examType}_Scheme_and_Solutions.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadScheme = () => {
    authorizeSeeMainDownloadOrPrint('download_scheme');
  };

  // Copy Scheme and Solutions to clipboard
  const handleCopyScheme = () => {
    let content = `SCHEME OF VALUATION & MODEL SOLUTIONS - SJBIT MCA\nCourse: ${paper.subjectCode} - ${paper.subjectName}\n\n`;
    paper.orPairs.forEach((pair) => {
      content += `MODULE ${pair.moduleId}: ${pair.moduleTitle}\n`;
      content += `Q${pair.questionA.questionNumber}:\n`;
      pair.questionA.subQuestions.forEach((s) => {
        content += `(${s.subNumber}) ${s.text} [${s.marks} Marks]\nSolution:\n${s.solution}\n\n`;
      });
      content += `Q${pair.questionB.questionNumber} (OR Alternative):\n`;
      pair.questionB.subQuestions.forEach((s) => {
        content += `(${s.subNumber}) ${s.text} [${s.marks} Marks]\nSolution:\n${s.solution}\n\n`;
      });
    });
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  if (paper.confidentialLocked) {
    const canUnlockHere = isAdminOrDefault;

    return (
      <div className="space-y-4 w-full min-w-0 max-w-4xl mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 border border-slate-300 text-xs font-medium text-slate-700 rounded-md hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer bg-white"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back</span>
        </button>

        {canUnlockHere ? (
          <div className="bg-white border-2 border-rose-300 rounded-xl p-6 shadow-md space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-rose-100 text-rose-700 rounded-lg shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                  Admin Paper Collection · Passcode Required
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Enter Your Confidential Passcode to Open Paper
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  <strong>{paper.paperCode}</strong> ({paper.subjectCode} – {paper.subjectName}{paper.paperSet ? ` · ${paper.paperSet}` : ''}) is locked in your Paper Collection. Enter the passcode you set for this paper to inspect or print copies.
                </p>
              </div>
            </div>

            {securityError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{securityError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyAndUnlockSeeMain} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={securityCodeInput}
                  onChange={(e) => setSecurityCodeInput(e.target.value)}
                  placeholder="Enter the passcode you set for this paper..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg font-mono text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <button
                type="submit"
                disabled={isVerifyingCode}
                className="px-5 py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isVerifyingCode ? 'Verifying...' : 'Verify & Open Paper'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-6 text-xs text-amber-950 space-y-2">
            <div className="font-bold text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Confidential Examination Paper Sealed</span>
            </div>
            <p className="leading-relaxed">
              <strong>{paper.paperCode}</strong> ({paper.subjectCode} – {paper.subjectName}{paper.paperSet ? ` · ${paper.paperSet}` : ''}) is strictly restricted to Admin Paper Collection.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      {/* Save to Paper Collection Passcode Modal (Official Print Section) */}
      {showSaveCollectionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                <h4 className="font-bold text-sm">Set Passcode &amp; Save to Paper Collection</h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowSaveCollectionModal(false);
                  setCollectionSaveError('');
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = collectionPasscodeInput.trim();
                if (trimmed.length < 6 || trimmed.length > 64) {
                  setCollectionSaveError('Confidential passcode must be between 6 and 64 characters.');
                  return;
                }
                submitSaveToPaperCollection(trimmed);
              }}
              className="p-5 space-y-4 text-xs"
            >
              <p className="text-slate-600 leading-relaxed">
                Set a confidential passcode for <strong>{paper.paperCode}</strong> ({paper.subjectCode} – {paper.subjectName}). Both the <strong>Question Paper</strong> and its <strong>Scheme of Valuation &amp; Model Solutions</strong> will be saved securely in your <strong>Admin Paper Collection</strong> and will require this passcode every time you open or export them.
              </p>
              {collectionSaveError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{collectionSaveError}</span>
                </div>
              )}
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={collectionPasscodeInput}
                  onChange={(e) => setCollectionPasscodeInput(e.target.value)}
                  placeholder="Create passcode (min 6 characters)..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  autoComplete="new-password"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowSaveCollectionModal(false);
                    setCollectionSaveError('');
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCollection}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isSavingCollection ? 'Saving...' : 'Set Passcode & Save to Collection'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Download/Print Security Code Verification Modal for Confidential Papers */}
      {showDownloadCodeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <h4 className="font-bold text-sm">Verify Confidential Security Passcode</h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowDownloadCodeModal(false);
                  setPendingAction(null);
                  setSecurityError('');
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pendingAction) {
                  authorizeSeeMainDownloadOrPrint(pendingAction, securityCodeInput);
                }
              }}
              className="p-5 space-y-4 text-xs"
            >
              <p className="text-slate-600 leading-relaxed">
                Enter the confidential security passcode to authorize downloading or printing <strong>{paper.paperCode}</strong>.
              </p>
              {securityError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{securityError}</span>
                </div>
              )}
              <input
                type="password"
                value={securityCodeInput}
                onChange={(e) => setSecurityCodeInput(e.target.value)}
                placeholder="Enter Security Passcode..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDownloadCodeModal(false);
                    setPendingAction(null);
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingCode}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white rounded-lg font-bold cursor-pointer"
                >
                  {isVerifyingCode ? 'Verifying...' : 'Verify & Proceed'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Action Toolbar (Hidden in Print) */}
      <div className="no-print bg-white p-3 sm:p-4 border border-slate-200 rounded-lg shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto min-w-0">
          <button
            onClick={onBack}
            className="w-full sm:w-auto px-3 py-1.5 border border-slate-300 text-xs font-medium text-slate-700 rounded-md hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Review</span>
          </button>

          {/* Mode Selector Tabs */}
          <HorizontalScrollNav
            activeKey={viewMode}
            ariaLabel="Official print document mode"
            className="bg-slate-100 p-1 rounded-lg border border-slate-200 w-full sm:w-auto max-w-full"
            trackClassName="gap-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('paper')}
              data-nav-active={viewMode === 'paper' ? 'true' : undefined}
              aria-selected={viewMode === 'paper'}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                viewMode === 'paper'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Question Paper</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('scheme')}
              data-nav-active={viewMode === 'scheme' ? 'true' : undefined}
              aria-selected={viewMode === 'scheme'}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                viewMode === 'scheme'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-indigo-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Scheme of Valuation & Solutions</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('combined')}
              data-nav-active={viewMode === 'combined' ? 'true' : undefined}
              aria-selected={viewMode === 'combined'}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                viewMode === 'combined'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Complete Dossier (Both)</span>
            </button>
          </HorizontalScrollNav>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {isSeeMain && (
            <span className="px-2.5 py-1 bg-rose-50 text-rose-800 border border-rose-200 text-xs font-mono font-bold rounded-md flex items-center gap-1">
              <Lock className="w-3 h-3" /> SEE MAIN · CONFIDENTIAL
            </span>
          )}
          {isSeeModel && (
            <span className="px-2.5 py-1 bg-sky-50 text-sky-800 border border-sky-200 text-xs font-mono font-bold rounded-md">
              SEE MODEL PAPER
            </span>
          )}
          <button
            type="button"
            onClick={handleCopyScheme}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            title="Copy full scheme and answer key to clipboard"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
            <span>{copied ? 'Copied!' : 'Copy Key'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadScheme}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 text-indigo-700 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            title="Download Scheme of Valuation as text document"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export Scheme (.txt)</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint('paper')}
            disabled={isVerifyingCode}
            className="w-full sm:w-auto px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            title={isPdfCollectionView ? 'Export Question Paper as PDF' : 'Print Question Paper'}
          >
            {isPdfCollectionView ? (
              <Download className="w-4 h-4 shrink-0" />
            ) : (
              <Printer className="w-4 h-4 shrink-0" />
            )}
            <span>{isPdfCollectionView ? 'Download Question Paper (PDF)' : 'Print Question Paper'}</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint('scheme')}
            disabled={isVerifyingCode}
            className="w-full sm:w-auto px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            title={isPdfCollectionView ? 'Export Scheme & Solutions as PDF' : 'Print Scheme & Solutions'}
          >
            {isPdfCollectionView ? (
              <Download className="w-4 h-4 shrink-0" />
            ) : (
              <Printer className="w-4 h-4 shrink-0" />
            )}
            <span>{isPdfCollectionView ? 'Download Scheme & Solutions (PDF)' : 'Print Scheme & Solutions'}</span>
          </button>

          {viewMode === 'combined' && (
            <button
              type="button"
              onClick={() => handlePrint('combined')}
              disabled={isVerifyingCode}
              className="w-full sm:w-auto px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isPdfCollectionView ? (
                <Download className="w-4 h-4 shrink-0" />
              ) : (
                <Printer className="w-4 h-4 shrink-0" />
              )}
              <span>{isPdfCollectionView ? 'Download Complete Dossier (PDF)' : 'Print Complete Dossier'}</span>
            </button>
          )}

          {paper.paperSet && (
            <span className="px-2.5 py-1 bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-mono font-bold rounded-md">
              {paper.paperSet}
            </span>
          )}

          {isAdminOrDefault ? (
            !isSavedInCollection ? (
              <button
                type="button"
                onClick={handleApprove}
                disabled={isSavingCollection}
                className="w-full sm:w-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{isSavingCollection ? 'Saving...' : 'Save to Paper Collection'}</span>
              </button>
            ) : (
              <span className="w-full sm:w-auto px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium rounded-md flex items-center justify-center gap-1">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" /> Saved in Paper Collection · Passcode Protected
              </span>
            )
          ) : !isApproved ? (
            <button
              type="button"
              onClick={handleApprove}
              className="w-full sm:w-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>Save CIE Paper</span>
            </button>
          ) : (
            <span className="w-full sm:w-auto px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium rounded-md flex items-center justify-center gap-1">
              <CheckCircle className="w-3.5 h-3.5 shrink-0" /> Saved to CIE Repository
            </span>
          )}
        </div>
      </div>

      {/* Post-Generation 4-Level Paper Difficulty Analysis (Screen Preview Only) */}
      <div className="no-print max-w-4xl mx-auto">
        <PaperDifficultyAnalysisCard
          analysis={paper.difficultyAnalysis || computePaperDifficultyAnalysis(paper.orPairs)}
          compact
        />
      </div>

      {/* =========================================================================
          SECTION 1: OFFICIAL QUESTION PAPER (Rendered in 'paper' and 'combined')
      ========================================================================= */}
      {(viewMode === 'paper' || viewMode === 'combined') && (
        <div className="bg-white p-3 sm:p-8 md:p-12 border border-slate-300 shadow-md w-full min-w-0 max-w-4xl mx-auto font-serif text-slate-900 overflow-hidden print:overflow-visible print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:max-w-none">
          {/* Institutional Header */}
          <div className="text-center pb-4 border-b-2 border-slate-900 space-y-1">
            <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-2.5 sm:gap-3.5 mb-2">
              <img
                src="/assets/aistudio/image_57b78a07.png"
                alt="SJBIT Official Institutional Logo"
                className="h-14 sm:h-16 w-auto object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="text-center sm:text-left print:text-left leading-tight min-w-0">
                <div className="text-[10px] font-serif text-slate-500 font-medium tracking-wide">
                  || JAI SRI GURUDEV ||
                </div>
                <div className="text-xs text-slate-700 font-serif">
                  Sri Adichunchanagiri Shikshana Trust ®
                </div>
                <h2 className="text-base font-bold tracking-tight text-[#D9531E] uppercase font-sans break-words">
                  SJB INSTITUTE OF TECHNOLOGY
                </h2>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 font-sans break-words">
                  AN AUTONOMOUS INSTITUTE · AFFILIATED TO VTU, BELAGAVI
                </div>
              </div>
            </div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-900 font-sans break-words">
              DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)
            </p>
            <div className="pt-1">
              <h3 className="text-sm font-bold uppercase tracking-wide underline decoration-1 underline-offset-4 text-slate-950 font-sans break-words">
                {paper.examType === 'CIE'
                  ? paperCieInfo?.officialTitle || 'CONTINUOUS INTERNAL EVALUATION (CIE) EXAMINATION'
                  : 'SEMESTER END EXAMINATION (SEE)'}
                {paper.paperSet ? ` — ${paper.paperSet.toUpperCase()}` : ''}
              </h3>
              <p className="text-xs font-sans text-slate-600 mt-0.5 break-words">
                Academic Year: <strong>{paper.academicYear}</strong> · Semester: <strong>{paper.semester}</strong>
                {paper.examType === 'CIE' && paperCieInfo ? (
                  <> · Exam: <strong className="font-mono">{paperCieInfo.displayLabel} ({paperCieInfo.moduleRangeLabel})</strong></>
                ) : null}
                {paper.paperSet ? (
                  <> · Question Set: <strong className="font-mono">{paper.paperSet}</strong></>
                ) : null}
              </p>
            </div>
          </div>

          {/* USN Roll Number Box */}
          <div className="my-3 flex flex-wrap items-center justify-end font-sans text-xs">
            <div className="flex items-center gap-1.5 sm:gap-2 max-w-full">
              <span className="font-bold text-slate-800 shrink-0">USN:</span>
              <div className="flex border border-slate-900">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="w-4 h-5 sm:w-6 sm:h-6 print:w-6 print:h-6 border-r border-slate-900 last:border-r-0"></div>
                ))}
              </div>
            </div>
          </div>

          {/* Examination Meta Table */}
          <div className="my-3 border border-slate-900 text-xs font-sans">
            <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-slate-900 border-b border-slate-900">
              <div className="p-2">
                <span className="font-semibold text-slate-700">Course Title:</span>{' '}
                <strong className="text-slate-950">{paper.subjectName}</strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-700">Course Code:</span>{' '}
                <strong className="font-mono text-slate-950">{paper.subjectCode}</strong>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-slate-900">
              <div className="p-2">
                <span className="font-semibold text-slate-700">Duration:</span>{' '}
                <strong className="font-mono">{paper.durationMinutes} Minutes</strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-700">Max Marks:</span>{' '}
                <strong className="font-mono">{paper.maximumMarks} Marks</strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-700">Exam Type:</span>{' '}
                <strong className="font-mono">
                  {paper.examType === 'CIE' && paperCieInfo ? paperCieInfo.displayLabel : paper.examType}
                </strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-700">Paper Code:</span>{' '}
                <strong className="font-mono text-[10px]">{paper.paperCode}</strong>
              </div>
            </div>
          </div>

          {/* Mandatory Instructions */}
          <div className="my-3 p-3 bg-slate-50 border border-slate-300 text-xs font-sans space-y-1">
            <span className="font-bold text-slate-900 uppercase tracking-wide text-[11px]">
              Instructions to Candidates:
            </span>
            <ul className="list-disc pl-5 space-y-0.5 text-slate-800 text-[11px]">
              {paper.instructions.map((ins, i) => (
                <li key={i}>{ins}</li>
              ))}
            </ul>
          </div>

          {/* Question Grid: Mobile Responsive Frame + Official Desktop/Print A4 Table */}
          <div className="mt-4 border border-slate-900 font-sans text-xs min-w-0">
            {/* Mobile-only Responsive Question Cards (< sm, hidden in print) */}
            <div className="block sm:hidden print:hidden divide-y divide-slate-300">
              {paper.orPairs.map((pair, pIdx) => (
                <div key={`m-pair-${pIdx}`} className="divide-y divide-slate-300">
                  <div className="bg-slate-200/90 py-1.5 px-3 text-center text-[11px] font-bold tracking-wider uppercase font-mono text-slate-950 break-words">
                    MODULE {pair.moduleId} — {pair.moduleTitle}
                  </div>

                  {/* Question A */}
                  <div className="divide-y divide-slate-200">
                    {pair.questionA.subQuestions.map((sub, sIdx) => (
                      <div key={`m-qa-${sIdx}`} className="p-3 space-y-2 bg-white min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold font-mono text-slate-900">
                            Q{pair.questionA.questionNumber} ({sub.subNumber})
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                            <span className="px-1.5 py-0.5 bg-slate-100 rounded font-semibold text-slate-700">{sub.courseOutcome}</span>
                            <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-700">{sub.bloomsLevel.split('-')[0].trim()}</span>
                            <span className="px-1.5 py-0.5 bg-slate-900 text-white rounded font-bold tabular-nums">[{sub.marks}M]</span>
                          </div>
                        </div>
                        <p className="leading-relaxed text-slate-900 break-words">
                          {sub.text}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* OR Divider */}
                  <div className="bg-slate-100 py-1.5 text-center tracking-widest text-xs font-bold font-mono uppercase text-slate-900 border-y border-dashed border-slate-600">
                    — OR —
                  </div>

                  {/* Question B */}
                  <div className="divide-y divide-slate-200">
                    {pair.questionB.subQuestions.map((sub, sIdx) => (
                      <div key={`m-qb-${sIdx}`} className="p-3 space-y-2 bg-white min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold font-mono text-slate-900">
                            Q{pair.questionB.questionNumber} ({sub.subNumber})
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                            <span className="px-1.5 py-0.5 bg-slate-100 rounded font-semibold text-slate-700">{sub.courseOutcome}</span>
                            <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-700">{sub.bloomsLevel.split('-')[0].trim()}</span>
                            <span className="px-1.5 py-0.5 bg-slate-900 text-white rounded font-bold tabular-nums">[{sub.marks}M]</span>
                          </div>
                        </div>
                        <p className="leading-relaxed text-slate-900 break-words">
                          {sub.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Official A4 Examination Table (sm+ and ALWAYS in print) */}
            <div className="hidden sm:block print:block overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b-2 border-slate-900 text-slate-900">
                    <th className="py-2 px-2 text-center font-bold border-r border-slate-900 w-12">Q.No</th>
                    <th className="py-2 px-4 text-left font-bold border-r border-slate-900">Examination Questions</th>
                    <th className="py-2 px-2 text-center font-bold border-r border-slate-900 w-16">CO</th>
                    <th className="py-2 px-2 text-center font-bold border-r border-slate-900 w-16">RBT</th>
                    <th className="py-2 px-2 text-center font-bold w-16">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {paper.orPairs.map((pair, pIdx) => (
                    <React.Fragment key={`pair-${pIdx}`}>
                      {/* Module Heading */}
                      <tr className="bg-slate-200/90 border-t-2 border-b border-slate-900 font-bold">
                        <td colSpan={5} className="py-1 px-3 text-center text-xs tracking-wider uppercase font-mono text-slate-950">
                          MODULE {pair.moduleId} — {pair.moduleTitle}
                        </td>
                      </tr>

                      {/* Question A Sub-questions */}
                      {pair.questionA.subQuestions.map((sub, sIdx) => (
                        <tr key={`qa-${sIdx}`} className="border-b border-slate-300">
                          <td className="py-2 px-2 text-center font-bold font-mono border-r border-slate-300 align-top">
                            {sIdx === 0 ? pair.questionA.questionNumber : ''}
                          </td>
                          <td className="py-2 px-4 border-r border-slate-300 leading-relaxed align-top break-words">
                            <span className="font-bold mr-1.5 font-mono">({sub.subNumber})</span>
                            <span>{sub.text}</span>
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-semibold text-slate-700 border-r border-slate-300 align-top">
                            {sub.courseOutcome}
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-700 border-r border-slate-300 align-top">
                            {sub.bloomsLevel.split('-')[0].trim()}
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-bold tabular-nums text-slate-950 align-top">
                            [{sub.marks}]
                          </td>
                        </tr>
                      ))}

                      {/* OR Divider Line */}
                      <tr className="bg-slate-100 border-y-2 border-dashed border-slate-600 font-bold">
                        <td colSpan={5} className="py-1 text-center tracking-widest text-xs font-mono uppercase text-slate-900">
                          — OR —
                        </td>
                      </tr>

                      {/* Question B Sub-questions */}
                      {pair.questionB.subQuestions.map((sub, sIdx) => (
                        <tr key={`qb-${sIdx}`} className="border-b border-slate-300">
                          <td className="py-2 px-2 text-center font-bold font-mono border-r border-slate-300 align-top">
                            {sIdx === 0 ? pair.questionB.questionNumber : ''}
                          </td>
                          <td className="py-2 px-4 border-r border-slate-300 leading-relaxed align-top break-words">
                            <span className="font-bold mr-1.5 font-mono">({sub.subNumber})</span>
                            <span>{sub.text}</span>
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-semibold text-slate-700 border-r border-slate-300 align-top">
                            {sub.courseOutcome}
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-700 border-r border-slate-300 align-top">
                            {sub.bloomsLevel.split('-')[0].trim()}
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-bold tabular-nums text-slate-950 align-top">
                            [{sub.marks}]
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Signatures & Seal */}
          <div className="mt-10 pt-6 border-t border-slate-400 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 sm:gap-4 print:gap-4 text-center text-xs font-sans text-slate-700">
            <div>
              <div className="h-8"></div>
              <p className="font-semibold text-slate-900">{paper.generatedByName}</p>
              <p className="text-[11px] text-slate-500">Course Faculty / Setter</p>
            </div>
            <div>
              <div className="h-8"></div>
              <p className="font-semibold text-slate-900">
                {paper.examType === 'SEE'
                  ? paper.approvedByHodName || 'Dr. Puttaraju'
                  : paper.approvedByHodName || 'Dr. Nagamani S'}
              </p>
              <p className="text-[11px] text-slate-500">
                {paper.examType === 'SEE' ? 'Controller of Examinations / Admin' : 'Head of Department (MCA)'}
              </p>
              {paper.approvedAt && (
                <p className="text-[10px] font-mono text-emerald-700">Approved: {paper.approvedAt}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Page break when printing both combined */}
      {viewMode === 'combined' && <div className="page-break" style={{ pageBreakBefore: 'always' }}></div>}

      {/* =========================================================================
          SECTION 2: DEDICATED SCHEME OF VALUATION & MODEL SOLUTIONS
          (Rendered in 'scheme' and 'combined')
      ========================================================================= */}
      {(viewMode === 'scheme' || viewMode === 'combined') && (
        <div className="bg-white p-3 sm:p-8 md:p-12 border border-slate-300 shadow-md w-full min-w-0 max-w-4xl mx-auto font-sans text-slate-900 overflow-hidden print:overflow-visible print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:max-w-none space-y-6">
          {/* Official Scheme Header */}
          <div className="text-center pb-4 border-b-2 border-slate-900 space-y-1">
            <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-2.5 sm:gap-3.5 mb-2">
              <img
                src="/assets/aistudio/image_57b78a07.png"
                alt="SJBIT Institutional Logo"
                className="h-14 sm:h-16 w-auto object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="text-center sm:text-left print:text-left leading-tight min-w-0">
                <div className="text-[10px] font-serif text-slate-500 font-medium tracking-wide">
                  || JAI SRI GURUDEV ||
                </div>
                <div className="text-xs text-slate-700 font-serif">
                  Sri Adichunchanagiri Shikshana Trust ®
                </div>
                <h2 className="text-base font-bold tracking-tight text-[#D9531E] uppercase break-words">
                  SJB INSTITUTE OF TECHNOLOGY
                </h2>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 break-words">
                  AN AUTONOMOUS INSTITUTE · AFFILIATED TO VTU, BELAGAVI
                </div>
              </div>
            </div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-900 break-words">
              DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)
            </p>
            <div className="pt-2">
              <span className="inline-block px-3 py-1 bg-amber-500 text-slate-950 font-mono font-bold text-xs uppercase tracking-wider rounded">
                Official Valuation Document
              </span>
              <h3 className="text-base font-extrabold uppercase tracking-wide text-slate-950 mt-1">
                SCHEME OF VALUATION & MODEL SOLUTIONS
              </h3>
              <p className="text-xs text-slate-600">
                Examination:{' '}
                <strong>
                  {paper.examType === 'CIE' && paperCieInfo
                    ? `${paperCieInfo.displayLabel} (${paperCieInfo.moduleRangeLabel})`
                    : paper.examType}
                </strong>{' '}
                ({paper.maximumMarks} Marks) · Academic Year: <strong>{paper.academicYear}</strong>
              </p>
            </div>
          </div>

          {/* Scheme Meta Info Box */}
          <div className="border border-slate-900 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-slate-900 border-b border-slate-900">
              <div className="p-2">
                <span className="font-semibold text-slate-600">Course Name:</span>{' '}
                <strong className="text-slate-900">{paper.subjectName}</strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-600">Course Code:</span>{' '}
                <strong className="font-mono text-slate-900">{paper.subjectCode}</strong>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-slate-900">
              <div className="p-2">
                <span className="font-semibold text-slate-600">Max Marks:</span>{' '}
                <strong className="font-mono">{paper.maximumMarks} Marks</strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-600">Duration:</span>{' '}
                <strong className="font-mono">{paper.durationMinutes} Mins</strong>
              </div>
              <div className="p-2">
                <span className="font-semibold text-slate-600">Paper Setter:</span>{' '}
                <strong className="text-slate-900">{paper.generatedByName}</strong>
              </div>
            </div>
          </div>

          {/* General Valuation Norms */}
          <div className="p-3 bg-slate-50 border border-slate-300 rounded text-xs space-y-1">
            <span className="font-bold text-slate-900 uppercase tracking-wide text-[11px] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              General Guidelines for Evaluators:
            </span>
            <ul className="list-disc pl-5 space-y-0.5 text-slate-700 text-[11px] leading-relaxed">
              <li>
                <strong>Step-Wise Marking:</strong> Marks must be awarded strictly as indicated in the step-by-step
                breakdown table for each question sub-division.
              </li>
              <li>
                <strong>Alternate Valid Approaches:</strong> If a candidate adopts an alternative mathematically or
                algorithmically valid solution carrying equivalent academic rigor, full credit must be awarded.
              </li>
              <li>
                <strong>Partial Marks:</strong> Credit appropriate partial marks for correct intermediate formulations,
                equations, or labeled schematic diagrams even if the final numerical result is incomplete.
              </li>
            </ul>
          </div>

          {/* Master Evaluation Matrix Summary */}
          <div className="space-y-2 min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>Marking Scheme Allocation Matrix</span>
            </h4>
            <div className="border border-slate-900 text-xs min-w-0">
              {/* Mobile Card Matrix (< sm, hidden in print) */}
              <div className="block sm:hidden print:hidden divide-y divide-slate-200">
                {paper.orPairs.flatMap((pair) => [
                  ...pair.questionA.subQuestions.map((s, idx) => {
                    const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                    return (
                      <div key={`m-sum-qa-${pair.pairIndex}-${idx}`} className="p-2.5 space-y-1.5 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[11px]">
                          <span className="font-bold text-slate-900">
                            Q{pair.questionA.questionNumber}({s.subNumber}) · Mod {pair.moduleId}
                          </span>
                          <span className="font-bold text-indigo-700">
                            {s.courseOutcome} · {s.bloomsLevel.split('-')[0].trim()} · [{s.marks}M]
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-700 space-y-0.5">
                          {steps.map((st, i) => (
                            <div key={i}>• {st.component} ({st.marks}M)</div>
                          ))}
                        </div>
                      </div>
                    );
                  }),
                  ...pair.questionB.subQuestions.map((s, idx) => {
                    const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                    return (
                      <div key={`m-sum-qb-${pair.pairIndex}-${idx}`} className="p-2.5 space-y-1.5 bg-amber-50/30">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[11px]">
                          <span className="font-bold text-slate-900">
                            Q{pair.questionB.questionNumber}(OR) ({s.subNumber}) · Mod {pair.moduleId}
                          </span>
                          <span className="font-bold text-indigo-700">
                            {s.courseOutcome} · {s.bloomsLevel.split('-')[0].trim()} · [{s.marks}M]
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-700 space-y-0.5">
                          {steps.map((st, i) => (
                            <div key={i}>• {st.component} ({st.marks}M)</div>
                          ))}
                        </div>
                      </div>
                    );
                  }),
                ])}
              </div>

              {/* Official Matrix Table (sm+ and ALWAYS in print) */}
              <div className="hidden sm:block print:block overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-900 text-slate-900 text-[11px]">
                      <th className="py-1.5 px-2 text-center border-r border-slate-900 w-12">Q.No</th>
                      <th className="py-1.5 px-2 text-center border-r border-slate-900 w-12">Sub</th>
                      <th className="py-1.5 px-2 text-center border-r border-slate-900 w-16">Module</th>
                      <th className="py-1.5 px-2 text-center border-r border-slate-900 w-14">CO</th>
                      <th className="py-1.5 px-2 text-center border-r border-slate-900 w-16">RBT</th>
                      <th className="py-1.5 px-3 text-left border-r border-slate-900">Step-by-Step Marking Breakdown Criteria</th>
                      <th className="py-1.5 px-2 text-center w-14 font-mono font-bold">Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paper.orPairs.flatMap((pair) => [
                      ...pair.questionA.subQuestions.map((s, idx) => {
                        const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                        return (
                          <tr key={`sum-qa-${pair.pairIndex}-${idx}`} className="border-b border-slate-200">
                            <td className="py-1 px-2 text-center font-bold border-r border-slate-300">
                              {idx === 0 ? pair.questionA.questionNumber : ''}
                            </td>
                            <td className="py-1 px-2 text-center font-mono font-bold border-r border-slate-300">
                              ({s.subNumber})
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-300 text-[11px]">
                              Mod {pair.moduleId}
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-300 font-mono font-semibold">
                              {s.courseOutcome}
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-300 text-[10px]">
                              {s.bloomsLevel.split('-')[0].trim()}
                            </td>
                            <td className="py-1 px-3 border-r border-slate-300 text-[11px] text-slate-700">
                              {steps.map((st, i) => (
                                <span key={i} className="mr-2">
                                  • {st.component} ({st.marks}M)
                                </span>
                              ))}
                            </td>
                            <td className="py-1 px-2 text-center font-mono font-bold text-slate-950">
                              {s.marks}
                            </td>
                          </tr>
                        );
                      }),
                      ...pair.questionB.subQuestions.map((s, idx) => {
                        const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                        return (
                          <tr key={`sum-qb-${pair.pairIndex}-${idx}`} className="border-b border-slate-200 bg-amber-50/20">
                            <td className="py-1 px-2 text-center font-bold border-r border-slate-300">
                              {idx === 0 ? `${pair.questionB.questionNumber} (OR)` : ''}
                            </td>
                            <td className="py-1 px-2 text-center font-mono font-bold border-r border-slate-300">
                              ({s.subNumber})
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-300 text-[11px]">
                              Mod {pair.moduleId}
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-300 font-mono font-semibold">
                              {s.courseOutcome}
                            </td>
                            <td className="py-1 px-2 text-center border-r border-slate-300 text-[10px]">
                              {s.bloomsLevel.split('-')[0].trim()}
                            </td>
                            <td className="py-1 px-3 border-r border-slate-300 text-[11px] text-slate-700">
                              {steps.map((st, i) => (
                                <span key={i} className="mr-2">
                                  • {st.component} ({st.marks}M)
                                </span>
                              ))}
                            </td>
                            <td className="py-1 px-2 text-center font-mono font-bold text-slate-950">
                              {s.marks}
                            </td>
                          </tr>
                        );
                      }),
                    ])}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Detailed Question-by-Question Solution Dossier */}
          <div className="space-y-6 pt-4 border-t-2 border-slate-900">
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900 font-mono flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-700" />
              <span>Comprehensive Model Solutions & Valuation Breakdown</span>
            </h4>

            {paper.orPairs.map((pair) => (
              <div key={`sol-pair-${pair.pairIndex}`} className="space-y-5 p-3 sm:p-4 border border-slate-300 rounded-lg bg-slate-50/50 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2">
                  <span className="font-mono font-bold text-xs uppercase tracking-wider text-indigo-900 break-words min-w-0">
                    MODULE {pair.moduleId}: {pair.moduleTitle}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    Answer Question {pair.questionA.questionNumber} OR Question {pair.questionB.questionNumber}
                  </span>
                </div>

                {/* Question A Solutions */}
                <div className="space-y-4 min-w-0">
                  <div className="font-bold text-xs text-slate-900 bg-white px-3 py-1.5 border border-slate-200 rounded">
                    QUESTION {pair.questionA.questionNumber} ({pair.questionA.totalMarks} MARKS):
                  </div>

                  {pair.questionA.subQuestions.map((s, idx) => {
                    const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                    return (
                      <div
                        key={`qa-sol-${idx}`}
                        className="bg-white p-3 sm:p-4 border border-slate-300 rounded-md space-y-3 shadow-xs min-w-0"
                      >
                        {/* Question Header */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3 border-b border-slate-100 pb-2 min-w-0">
                          <div className="text-xs font-semibold text-slate-900 leading-relaxed flex-1 min-w-0 break-words">
                            <strong className="font-mono text-indigo-800 mr-1.5">
                              ({s.subNumber})
                            </strong>
                            <span>{s.text}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0 font-mono text-[11px]">
                            <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-bold text-slate-800">
                              {s.marks} Marks
                            </span>
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded">
                              {s.courseOutcome}
                            </span>
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                              {s.bloomsLevel.split('-')[0].trim()}
                            </span>
                          </div>
                        </div>

                        {/* Step-by-Step Marking Scheme Table */}
                        <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded text-xs space-y-1.5 min-w-0">
                          <div className="font-bold text-[11px] text-amber-900 uppercase tracking-wide flex flex-wrap items-center justify-between gap-1">
                            <span>Step-by-Step Valuation Scheme:</span>
                            <span className="font-mono font-semibold">Total: {s.marks} Marks</span>
                          </div>
                          <div className="space-y-1">
                            {steps.map((st) => (
                              <div
                                key={st.stepNumber}
                                className="flex items-start justify-between text-[11px] gap-2 pt-0.5 border-t border-amber-200/60 first:border-t-0 min-w-0"
                              >
                                <div className="text-slate-800 min-w-0 break-words">
                                  <strong className="text-amber-950 mr-1">
                                    Step {st.stepNumber} ({st.component}):
                                  </strong>
                                  <span className="text-slate-700">{st.criteria}</span>
                                </div>
                                <span className="font-mono font-bold text-amber-900 shrink-0">
                                  [{st.marks} M]
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Complete Model Solution */}
                        <div className="space-y-1 text-xs min-w-0">
                          <span className="font-bold text-slate-900 text-[11px] uppercase tracking-wide text-indigo-900">
                            Model Answer & Technical Solution:
                          </span>
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded font-sans text-slate-800 whitespace-pre-line break-words leading-relaxed text-[11.5px] overflow-x-auto print:overflow-visible">
                            {s.solution}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* OR Divider Line */}
                <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-500 font-mono py-1">
                  — OR (ALTERNATIVE QUESTION) —
                </div>

                {/* Question B Solutions */}
                <div className="space-y-4 min-w-0">
                  <div className="font-bold text-xs text-slate-900 bg-white px-3 py-1.5 border border-slate-200 rounded">
                    QUESTION {pair.questionB.questionNumber} ({pair.questionB.totalMarks} MARKS):
                  </div>

                  {pair.questionB.subQuestions.map((s, idx) => {
                    const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                    return (
                      <div
                        key={`qb-sol-${idx}`}
                        className="bg-white p-3 sm:p-4 border border-slate-300 rounded-md space-y-3 shadow-xs min-w-0"
                      >
                        {/* Question Header */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3 border-b border-slate-100 pb-2 min-w-0">
                          <div className="text-xs font-semibold text-slate-900 leading-relaxed flex-1 min-w-0 break-words">
                            <strong className="font-mono text-indigo-800 mr-1.5">
                              ({s.subNumber})
                            </strong>
                            <span>{s.text}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0 font-mono text-[11px]">
                            <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-bold text-slate-800">
                              {s.marks} Marks
                            </span>
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded">
                              {s.courseOutcome}
                            </span>
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                              {s.bloomsLevel.split('-')[0].trim()}
                            </span>
                          </div>
                        </div>

                        {/* Step-by-Step Marking Scheme Table */}
                        <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded text-xs space-y-1.5 min-w-0">
                          <div className="font-bold text-[11px] text-amber-900 uppercase tracking-wide flex flex-wrap items-center justify-between gap-1">
                            <span>Step-by-Step Valuation Scheme:</span>
                            <span className="font-mono font-semibold">Total: {s.marks} Marks</span>
                          </div>
                          <div className="space-y-1">
                            {steps.map((st) => (
                              <div
                                key={st.stepNumber}
                                className="flex items-start justify-between text-[11px] gap-2 pt-0.5 border-t border-amber-200/60 first:border-t-0 min-w-0"
                              >
                                <div className="text-slate-800 min-w-0 break-words">
                                  <strong className="text-amber-950 mr-1">
                                    Step {st.stepNumber} ({st.component}):
                                  </strong>
                                  <span className="text-slate-700">{st.criteria}</span>
                                </div>
                                <span className="font-mono font-bold text-amber-900 shrink-0">
                                  [{st.marks} M]
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Complete Model Solution */}
                        <div className="space-y-1 text-xs min-w-0">
                          <span className="font-bold text-slate-900 text-[11px] uppercase tracking-wide text-indigo-900">
                            Model Answer & Technical Solution:
                          </span>
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded font-sans text-slate-800 whitespace-pre-line break-words leading-relaxed text-[11.5px] overflow-x-auto print:overflow-visible">
                            {s.solution}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Scheme Signatures */}
          <div className="mt-12 pt-8 border-t border-slate-400 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 sm:gap-4 print:gap-4 text-center text-xs font-sans text-slate-700">
            <div>
              <div className="h-10"></div>
              <p className="font-semibold text-slate-900">{paper.generatedByName}</p>
              <p className="text-[11px] text-slate-500">Course Faculty / Setter</p>
            </div>
            <div>
              <div className="h-10"></div>
              <p className="font-semibold text-slate-900">
                {paper.examType === 'SEE'
                  ? paper.approvedByHodName || 'Dr. Puttaraju'
                  : paper.approvedByHodName || 'Dr. Nagamani S'}
              </p>
              <p className="text-[11px] text-slate-500">
                {paper.examType === 'SEE' ? 'Controller of Examinations / Admin' : 'Head of Department (MCA)'}
              </p>
              {paper.approvedAt && (
                <p className="text-[10px] font-mono text-emerald-700">Approved: {paper.approvedAt}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
