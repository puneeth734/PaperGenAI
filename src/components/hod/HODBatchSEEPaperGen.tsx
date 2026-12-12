/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Subject,
  User,
  GeneratedQuestionPaper,
  QuestionBankItem,
} from '../../types/index.ts';
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Printer,
  ChevronRight,
  Download,
  Copy,
  Check,
  Search,
  Filter,
  CheckSquare,
  Square,
  FileText,
  ListChecks,
  Award,
  Layers,
  GraduationCap,
  Calendar,
  Clock,
  Building,
  UserCheck,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Lock,
  KeyRound,
  X,
} from 'lucide-react';
import { generateMarkingScheme } from '../../utils/schemeUtils.ts';
import { computePaperDifficultyAnalysis } from '../../utils/difficultyUtils.ts';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { PaperDifficultyAnalysisCard } from '../common/PaperDifficultyAnalysisCard.tsx';

interface Props {
  currentUser: User;
  subjects: Subject[];
  onPaperApproved: () => void;
}

interface SubjectBatchResult {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  status: 'pending' | 'generating' | 'success' | 'error';
  paper?: GeneratedQuestionPaper;
  error?: string;
  insufficientQuestions?: boolean;
  assignedFacultyName?: string;
  missingSlots?: Array<{
    slotNumber: string;
    moduleId: number;
    moduleTitle: string;
    marks: number;
    requestedDescription?: string;
  }>;
  moduleSummary?: Array<{
    moduleId: number;
    moduleTitle: string;
    availableCount: number;
    requiredCount: number;
    shortfall: number;
  }>;
}

export const HODBatchSEEPaperGen: React.FC<Props> = ({
  currentUser,
  subjects,
  onPaperApproved,
}) => {
  // Selection & Filter State
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    subjects.map((s) => s.id) // Default: all MCA subjects pre-selected for convenience
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSemester, setFilterSemester] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Configuration State (Admin Batch SEE only)
  const examType = 'SEE' as const;
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [maxMarks, setMaxMarks] = useState<number>(100);
  const [durationMinutes, setDurationMinutes] = useState<number>(180);

  // Batch Execution State
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [batchResults, setBatchResults] = useState<SubjectBatchResult[]>([]);
  const [activeTabSubjectId, setActiveTabSubjectId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'paper' | 'scheme' | 'solutions' | 'scheme_solutions' | 'blueprint' | 'dossier'>('paper');
  const [expandedSolutions, setExpandedSolutions] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isApprovingAll, setIsApprovingAll] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [batchPasscodeInput, setBatchPasscodeInput] = useState('');
  const [isSealingBatch, setIsSealingBatch] = useState(false);
  const [batchUnlockInput, setBatchUnlockInput] = useState('');
  const [isUnlockingBatchPaper, setIsUnlockingBatchPaper] = useState(false);
  const [batchInsufficientAlert, setBatchInsufficientAlert] = useState<Array<{
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    assignedFacultyName: string;
    error: string;
    moduleSummary?: Array<{
      moduleId: number;
      moduleTitle: string;
      availableCount: number;
      requiredCount: number;
      shortfall: number;
    }>;
  }> | null>(null);

  // Filtered Subjects List
  const filteredSubjects = subjects.filter((s) => {
    const matchesSearch =
      s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSem =
      filterSemester === 'all' || s.semester.toString() === filterSemester;
    const matchesCat =
      filterCategory === 'all' ||
      (filterCategory === 'common' && (s.subjectType === 'COMMON' || s.category.includes('Common'))) ||
      (filterCategory === 'specialization' && (s.subjectType === 'SPECIALIZATION' || s.category.includes('Specialization')));
    return matchesSearch && matchesSem && matchesCat;
  });

  const allFilteredSelected =
    filteredSubjects.length > 0 &&
    filteredSubjects.every((s) => selectedSubjectIds.includes(s.id));

  // Toggle selection
  const handleToggleSubject = (subjectId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  };

  const handleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredIds = new Set(filteredSubjects.map((s) => s.id));
      setSelectedSubjectIds((prev) => prev.filter((id) => !filteredIds.has(id)));
    } else {
      const newSelected = new Set([...selectedSubjectIds, ...filteredSubjects.map((s) => s.id)]);
      setSelectedSubjectIds(Array.from(newSelected));
    }
  };

  const handleSelectAll = () => {
    setSelectedSubjectIds(subjects.map((s) => s.id));
  };

  const handleDeselectAll = () => {
    setSelectedSubjectIds([]);
  };

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Run Multi-Subject Batch SEE Generation
  const handleStartBatchGeneration = async () => {
    if (selectedSubjectIds.length === 0) {
      showToast('Please select at least one subject to generate question papers.', 'error');
      return;
    }

    setIsBatchGenerating(true);
    setToastMessage(null);

    // Initialize progress tracker
    const initialProgress: SubjectBatchResult[] = selectedSubjectIds.map((id) => {
      const subj = subjects.find((s) => s.id === id);
      return {
        subjectId: id,
        subjectCode: subj?.code || '',
        subjectName: subj?.name || '',
        semester: subj?.semester || 3,
        status: 'generating',
      };
    });
    setBatchResults(initialProgress);

    try {
      const response = await fetch('/api/paper/batch-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectIds: selectedSubjectIds,
          examType,
          maximumMarks: maxMarks,
          durationMinutes,
          academicYear,
          lecturerId: currentUser.id || currentUser.lecturerId,
          lecturerName: currentUser.name,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        showToast(data.error || 'Batch generation encountered an error.', 'error');
        setBatchResults((prev) =>
          prev.map((r) => ({ ...r, status: 'error', error: data.error || 'Server error' }))
        );
      } else {
        setBatchId(data.batchId);
        const resultsList: SubjectBatchResult[] = data.results || [];
        setBatchResults(resultsList);
        const firstSuccess = resultsList.find((r) => r.status === 'success');
        if (firstSuccess) {
          setActiveTabSubjectId(firstSuccess.subjectId);
        }
        const insufficientList =
          Array.isArray(data.insufficientSubjects) && data.insufficientSubjects.length > 0
            ? data.insufficientSubjects
            : resultsList
                .filter((r) => r.insufficientQuestions)
                .map((r) => ({
                  subjectId: r.subjectId,
                  subjectCode: r.subjectCode,
                  subjectName: r.subjectName,
                  assignedFacultyName: r.assignedFacultyName || 'Subject Teacher',
                  error: r.error || 'Insufficient questions in Question Bank.',
                  moduleSummary: r.moduleSummary || [],
                }));
        if (insufficientList.length > 0) {
          setBatchInsufficientAlert(insufficientList);
        }
        showToast(
          `Successfully generated ${data.successfulCount} SEE question paper packages (${data.failedCount} errors).`,
          data.failedCount > 0 ? 'error' : 'success'
        );
      }
    } catch (err: any) {
      showToast(err.message || 'Network error during batch generation.', 'error');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  // Currently viewed paper
  const activeResult = batchResults.find((r) => r.subjectId === activeTabSubjectId);
  const activePaper = activeResult?.paper;

  // Toggle question solution preview
  const toggleSolution = (key: string) => {
    setExpandedSolutions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // In-place question regeneration from bank
  const handleRegenerateQuestion = async (
    pairIndex: number,
    whichQuestion: 'questionA' | 'questionB',
    subIndex: number
  ) => {
    if (!activePaper) return;

    const targetModule = activePaper.orPairs[pairIndex - 1].moduleId;
    try {
      const res = await fetch(`/api/questions?subjectId=${activePaper.subjectId}&moduleId=${targetModule}`, {
        credentials: 'include',
      });
      const rawBank = res.ok ? await res.json() : [];
      const bankItems: QuestionBankItem[] = Array.isArray(rawBank) ? rawBank : [];

      const currentUsed = new Set(
        activePaper.orPairs.flatMap((p) => [
          ...p.questionA.subQuestions.map((s) => s.questionId),
          ...p.questionB.subQuestions.map((s) => s.questionId),
        ])
      );

      const alternative = bankItems.find((q) => !currentUsed.has(q.id));
      if (!alternative) {
        const subj = subjects.find((s) => s.id === activePaper.subjectId);
        const teacher = subj?.assignedFacultyName || 'Subject Teacher';
        setBatchInsufficientAlert([
          {
            subjectId: activePaper.subjectId,
            subjectCode: activePaper.subjectCode,
            subjectName: activePaper.subjectName,
            assignedFacultyName: teacher,
            error: `No additional unused questions exist in Module ${targetModule} for ${activePaper.subjectCode}. Please inform the subject teacher (${teacher}) to add more questions.`,
            moduleSummary: [
              {
                moduleId: targetModule,
                moduleTitle: `Module ${targetModule}`,
                availableCount: bankItems.length,
                requiredCount: bankItems.length + 1,
                shortfall: 1,
              },
            ],
          },
        ]);
        return;
      }

      const updatedPaper = { ...activePaper };
      const sub = updatedPaper.orPairs[pairIndex - 1][whichQuestion].subQuestions[subIndex];
      sub.questionId = alternative.id;
      sub.text = alternative.questionText;
      sub.topic = alternative.topic;
      sub.courseOutcome = alternative.courseOutcome;
      sub.bloomsLevel = alternative.bloomsLevel;
      sub.difficulty = alternative.difficulty;
      sub.solution = alternative.solution;

      // Validate
      const valRes = await fetch('/api/paper/validate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paper: updatedPaper }),
      });
      const valReport = await valRes.json();
      updatedPaper.validationReport = valReport;
      updatedPaper.difficultyAnalysis =
        valReport.difficultyAnalysis || computePaperDifficultyAnalysis(updatedPaper.orPairs);

      // Update in batchResults
      setBatchResults((prev) =>
        prev.map((r) => (r.subjectId === activePaper.subjectId ? { ...r, paper: updatedPaper } : r))
      );
      showToast(`Replaced question with "${alternative.topic}" from question bank.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to replace question.', 'error');
    }
  };

  // Approve single paper (with passcode or prompt)
  const handleApproveSingle = async (paper: GeneratedQuestionPaper) => {
    const trimmedPasscode = batchPasscodeInput.trim();
    if (!paper.passcodeConfigured && (trimmedPasscode.length < 6 || trimmedPasscode.length > 64)) {
      showToast('Enter a confidential passcode (min 6 chars) in the Passcode & Save box above to save to Paper Collection.', 'error');
      return;
    }
    try {
      const res = await fetch('/api/paper/save', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paper,
          saveToCollection: true,
          passcode: trimmedPasscode || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Failed to save paper to Paper Collection.', 'error');
        return;
      }
      const saved = data.paper || { ...paper, approved: true, savedToCollection: true };
      setBatchResults((prev) =>
        prev.map((r) =>
          r.subjectId === paper.subjectId && r.paper
            ? { ...r, paper: saved }
            : r
        )
      );
      showToast(`Saved ${paper.subjectCode} SEE paper to Paper Collection (locked with passcode).`);
      onPaperApproved();
    } catch (err: any) {
      showToast('Failed to save paper to Paper Collection.', 'error');
    }
  };

  // Seal all generated batch papers with an Admin confidential passcode & save to Paper Collection
  const handleSealBatchWithPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    const successPapers = batchResults.filter((r) => r.status === 'success' && r.paper);
    if (successPapers.length === 0) return;
    const trimmed = batchPasscodeInput.trim();
    if (trimmed.length < 6 || trimmed.length > 64) {
      showToast('Confidential security passcode must be between 6 and 64 characters.', 'error');
      return;
    }
    setIsSealingBatch(true);
    try {
      const firstPaperId = successPapers[0].paper!.id;
      const paperIds = successPapers.map((r) => r.paper!.id);
      const res = await fetch(`/api/admin/paper/${firstPaperId}/passcode`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed, paperIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Failed to save batch papers to Paper Collection.', 'error');
        return;
      }
      const updatedMap = new Map<string, GeneratedQuestionPaper>();
      if (Array.isArray(data.papers)) {
        data.papers.forEach((p: GeneratedQuestionPaper) => updatedMap.set(p.id, p));
      }
      setBatchResults((prev) =>
        prev.map((r) =>
          r.paper && updatedMap.has(r.paper.id) ? { ...r, paper: updatedMap.get(r.paper.id)! } : r
        )
      );
      setBatchPasscodeInput('');
      showToast(data.message || `Saved ${updatedMap.size} batch SEE papers to Paper Collection (passcode locked).`);
      onPaperApproved();
    } catch (err: any) {
      showToast(err.message || 'Network error saving batch papers.', 'error');
    } finally {
      setIsSealingBatch(false);
    }
  };

  const handleUnlockActiveBatchPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaper) return;
    const trimmed = batchUnlockInput.trim();
    if (!trimmed) {
      showToast('Enter the confidential paper passcode to view.', 'error');
      return;
    }
    setIsUnlockingBatchPaper(true);
    try {
      const res = await fetch(`/api/paper/${activePaper.id}/unlock`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Invalid confidential passcode.', 'error');
        return;
      }
      if (data.paper) {
        setBatchResults((prev) =>
          prev.map((r) => (r.paper?.id === data.paper.id ? { ...r, paper: data.paper } : r))
        );
        setBatchUnlockInput('');
        showToast(`Unlocked ${data.paper.paperCode} for Admin inspection.`);
      }
    } catch {
      showToast('Network error verifying passcode.', 'error');
    } finally {
      setIsUnlockingBatchPaper(false);
    }
  };

  // Batch save all papers to Paper Collection
  const handleApproveAll = async () => {
    const successPapers = batchResults.filter((r) => r.status === 'success' && r.paper);
    if (successPapers.length === 0) return;

    const trimmedCode = batchPasscodeInput.trim();
    const anyMissingPasscode = successPapers.some((r) => !r.paper?.passcodeConfigured);
    if (anyMissingPasscode && (trimmedCode.length < 6 || trimmedCode.length > 64)) {
      showToast('Please enter a confidential passcode (min 6 chars) in the Passcode box before saving to Paper Collection.', 'error');
      return;
    }

    setIsApprovingAll(true);
    try {
      const paperIds = successPapers.map((r) => r.paper!.id);
      const res = await fetch('/api/paper/batch-approve', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paperIds, passcode: trimmedCode || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        setBatchResults((prev) =>
          prev.map((r) =>
            r.paper
              ? {
                  ...r,
                  paper: {
                    ...r.paper,
                    approved: true,
                    savedToCollection: true,
                    passcodeConfigured: true,
                    confidentialLocked: true,
                  },
                }
              : r
          )
        );
        setBatchPasscodeInput('');
        showToast(data.message || `Saved ${data.approvedCount} papers to Paper Collection!`);
        onPaperApproved();
      } else {
        showToast(data.error || 'Failed to save batch papers.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Network error saving papers.', 'error');
    } finally {
      setIsApprovingAll(false);
    }
  };

  // Download complete batch archive text
  const handleDownloadBatchArchive = () => {
    const successPapers = batchResults.filter((r) => r.status === 'success' && r.paper);
    if (successPapers.length === 0) return;

    let fullArchive = `================================================================================\n`;
    fullArchive += `SJB INSTITUTE OF TECHNOLOGY (AUTONOMOUS INSTITUTE)\n`;
    fullArchive += `DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)\n`;
    fullArchive += `BATCH EXAMINATION DOSSIER: SEMESTER END EXAMINATION (SEE 100 MARKS)\n`;
    fullArchive += `Batch ID: ${batchId || 'BATCH-' + Date.now()}\n`;
    fullArchive += `Generated By Authority: ${currentUser.name} (${currentUser.employeeId || currentUser.lecturerId})\n`;
    fullArchive += `Academic Year: ${academicYear} | Examination Duration: ${durationMinutes} Mins\n`;
    fullArchive += `Total Subjects in Batch: ${successPapers.length}\n`;
    fullArchive += `================================================================================\n\n`;

    successPapers.forEach((r, idx) => {
      const p = r.paper!;
      fullArchive += `\n################################################################################\n`;
      fullArchive += `SUBJECT ${idx + 1} OF ${successPapers.length}: ${p.subjectCode} - ${p.subjectName}\n`;
      fullArchive += `Paper Code: ${p.paperCode} | Max Marks: ${p.maximumMarks} | Semester: ${p.semester}\n`;
      fullArchive += `################################################################################\n\n`;

      fullArchive += `--- INSTRUCTIONS TO CANDIDATES ---\n`;
      p.instructions.forEach((ins, i) => {
        fullArchive += `${i + 1}. ${ins}\n`;
      });
      fullArchive += `\n`;

      p.orPairs.forEach((pair) => {
        fullArchive += `--------------------------------------------------------------------------------\n`;
        fullArchive += `MODULE ${pair.moduleId}: ${pair.moduleTitle.toUpperCase()}\n`;
        fullArchive += `--------------------------------------------------------------------------------\n`;

        // Question A
        fullArchive += `Q${pair.questionA.questionNumber} (${pair.questionA.totalMarks} Marks):\n`;
        pair.questionA.subQuestions.forEach((s) => {
          fullArchive += `(${s.subNumber}) ${s.text} [${s.marks}M] [CO: ${s.courseOutcome} | Bloom: ${s.bloomsLevel}]\n`;
          fullArchive += `  Valuation Rubric:\n`;
          const steps = generateMarkingScheme(s.marks, s.text, s.topic);
          steps.forEach((st) => {
            fullArchive += `    • [${st.marks}M] ${st.component}: ${st.criteria}\n`;
          });
          fullArchive += `  Model Solution:\n  ${s.solution}\n\n`;
        });

        // Question B (OR)
        fullArchive += `-- OR ALTERNATIVE --\n`;
        fullArchive += `Q${pair.questionB.questionNumber} (${pair.questionB.totalMarks} Marks):\n`;
        pair.questionB.subQuestions.forEach((s) => {
          fullArchive += `(${s.subNumber}) ${s.text} [${s.marks}M] [CO: ${s.courseOutcome} | Bloom: ${s.bloomsLevel}]\n`;
          fullArchive += `  Valuation Rubric:\n`;
          const steps = generateMarkingScheme(s.marks, s.text, s.topic);
          steps.forEach((st) => {
            fullArchive += `    • [${st.marks}M] ${st.component}: ${st.criteria}\n`;
          });
          fullArchive += `  Model Solution:\n  ${s.solution}\n\n`;
        });
      });
    });

    const blob = new Blob([fullArchive], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SJBIT_MCA_Batch_SEE_Examination_Dossier_${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Batch examination archive downloaded.');
  };

  // Download active subject scheme
  const handleDownloadActiveScheme = () => {
    if (!activePaper) return;
    let content = `================================================================================\n`;
    content += `SJB INSTITUTE OF TECHNOLOGY (AUTONOMOUS INSTITUTE)\n`;
    content += `DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)\n`;
    content += `SCHEME OF VALUATION & MODEL SOLUTIONS\n`;
    content += `================================================================================\n\n`;
    content += `Course: ${activePaper.subjectCode} - ${activePaper.subjectName}\n`;
    content += `Paper Code: ${activePaper.paperCode} | Max Marks: ${activePaper.maximumMarks}\n`;
    content += `Academic Year: ${activePaper.academicYear} | Semester: ${activePaper.semester}\n\n`;

    activePaper.orPairs.forEach((pair) => {
      content += `MODULE ${pair.moduleId}: ${pair.moduleTitle}\n`;
      pair.questionA.subQuestions.forEach((s) => {
        content += `\nQ${pair.questionA.questionNumber}.${s.subNumber}) ${s.text} [${s.marks}M] [CO: ${s.courseOutcome}]\n`;
        content += `Step-wise Marking Scheme:\n`;
        generateMarkingScheme(s.marks, s.text, s.topic).forEach((st) => {
          content += `  • [${st.marks}M] ${st.component}: ${st.criteria}\n`;
        });
        content += `\nModel Solution:\n${s.solution}\n`;
      });
      pair.questionB.subQuestions.forEach((s) => {
        content += `\nQ${pair.questionB.questionNumber}.${s.subNumber} (OR Alternative)) ${s.text} [${s.marks}M] [CO: ${s.courseOutcome}]\n`;
        content += `Step-wise Marking Scheme:\n`;
        generateMarkingScheme(s.marks, s.text, s.topic).forEach((st) => {
          content += `  • [${st.marks}M] ${st.component}: ${st.criteria}\n`;
        });
        content += `\nModel Solution:\n${s.solution}\n`;
      });
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activePaper.subjectCode}_Scheme_and_Solutions.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Copy active answer key
  const handleCopyActiveKey = () => {
    if (!activePaper) return;
    let content = `SCHEME & ANSWER KEY: ${activePaper.subjectCode} - ${activePaper.subjectName}\n\n`;
    activePaper.orPairs.forEach((pair) => {
      content += `MODULE ${pair.moduleId}: ${pair.moduleTitle}\n`;
      content += `Q${pair.questionA.questionNumber}:\n`;
      pair.questionA.subQuestions.forEach((s) => {
        content += `(${s.subNumber}) ${s.text} [${s.marks}M]\nSolution:\n${s.solution}\n\n`;
      });
      content += `Q${pair.questionB.questionNumber} (OR Alternative):\n`;
      pair.questionB.subQuestions.forEach((s) => {
        content += `(${s.subNumber}) ${s.text} [${s.marks}M]\nSolution:\n${s.solution}\n\n`;
      });
    });
    navigator.clipboard.writeText(content).then(() => {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2500);
      showToast('Model answers copied to clipboard.');
    });
  };

  const handlePrintActive = () => {
    window.print();
  };

  const handlePrintSchemeAndSolutions = () => {
    if (viewMode !== 'scheme_solutions') {
      setViewMode('scheme_solutions');
      setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  };

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-50 px-4 py-3 rounded-lg shadow-xl text-xs font-semibold flex items-center gap-2 border animate-in fade-in slide-in-from-top-2 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
              : 'bg-rose-50 text-rose-900 border-rose-300'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="break-words">{toastMessage.text}</span>
        </div>
      )}

      {/* Top Academic Banner */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs space-y-4 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
            <div className="p-2.5 sm:p-3 bg-gradient-to-br from-indigo-500 to-indigo-700 text-white rounded-xl shadow-xs shrink-0">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  Admin Controller · Batch SEE Feature
                </span>
                <span className="text-slate-300 hidden sm:inline">·</span>
                <span className="text-xs text-slate-500 font-medium">Batch PaperGen Engine</span>
              </div>
              <h2 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight mt-0.5 break-words">
                Multi-Subject SEE Question Paper & Valuation Scheme Generator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 max-w-3xl break-words">
                Select multiple department courses simultaneously to build full 100-mark Semester End Examination (SEE) question papers, valuation schemes, and model solutions in a single batch operation strictly from verified Question Bank entries stored in the database.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full">
            <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold rounded-md flex items-center gap-1.5 max-w-full">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="break-words">Strict Question Bank Mode</span>
            </span>
          </div>
        </div>

        {/* Operational Intelligence Note */}
        <div className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-lg flex items-start gap-3 text-xs text-indigo-950 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5 min-w-0 flex-1">
            <p className="font-bold text-indigo-950">
              Admin SEE Batch Question Bank Protocol:
            </p>
            <p className="text-[11px] text-slate-600 leading-relaxed break-words">
              Admin generates official institutional <strong>Semester End Examination (SEE)</strong> papers strictly using each course&apos;s stored Question Bank across Modules 1 to 5 (no AI/hybrid question synthesis). If any module lacks questions, you will be alerted to inform the subject teacher. Once generated, set your passcode to save them directly into Admin Paper Collection.
            </p>
          </div>
        </div>
      </div>

      {/* =========================================================================
          STAGE 1: SUBJECT SELECTION & BATCH CONFIGURATION
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-w-0">
        {/* Left 2 Cols: Subject Selection Cards */}
        <div className="lg:col-span-2 space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>Step 1: Select Subjects for Batch SEE Generation</span>
                  <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-xs font-mono font-bold rounded-md shrink-0">
                    {selectedSubjectIds.length} of {subjects.length} Selected
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Check all courses to include in this examination synthesis run.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-md border border-slate-200 transition-colors cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-md border border-slate-200 transition-colors cursor-pointer"
                >
                  Deselect All
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100 min-w-0">
              <div className="relative min-w-0">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search code or subject name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-w-0 pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value)}
                className="w-full max-w-full min-w-0 px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Semesters</option>
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3">Semester 3</option>
                <option value="4">Semester 4</option>
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full max-w-full min-w-0 px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Categories</option>
                <option value="common">Essential / Common</option>
                <option value="specialization">Specialization-Specific</option>
              </select>
            </div>

            {/* Subjects Selection Grid */}
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {filteredSubjects.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed rounded-lg">
                  No courses found matching the search and filter criteria.
                </div>
              ) : (
                filteredSubjects.map((s) => {
                  const isSelected = selectedSubjectIds.includes(s.id);
                  const modulesCount = s.modules?.length || 5;
                  const cosCount = s.courseOutcomes?.length || modulesCount;
                  const qCount = s.questionBankCount || 6;

                  return (
                    <div
                      key={s.id}
                      onClick={() => handleToggleSubject(s.id)}
                      className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-start gap-3.5 ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSubject(s.id);
                        }}
                        className="mt-0.5 text-indigo-600 cursor-pointer shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5 text-indigo-600" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-300 hover:text-slate-400" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-indigo-700">
                              {s.code}
                            </span>
                            <span className="font-bold text-sm text-slate-900 line-clamp-1">
                              {s.name}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold font-mono shrink-0 ${
                              s.category.includes('Common') || s.subjectType === 'COMMON'
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-purple-100 text-purple-900 border border-purple-200'
                            }`}
                          >
                            {s.specialization || (s.category.includes('Common') ? 'Common' : 'Specialization')}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                          <span>Semester {s.semester}</span>
                          <span className="text-slate-300">·</span>
                          <span>{s.credits} Credits</span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono text-emerald-800 font-medium">
                            {modulesCount} Modules
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono text-indigo-800 font-medium">
                            {cosCount} Course Outcomes
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono text-slate-700 font-medium">
                            {qCount} Questions in Bank
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-0.5">
                          <span className="text-emerald-700 font-medium">
                            ✓ Syllabus Persistent in Database
                          </span>
                          {s.assignedFacultyName && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span>Assigned Faculty: {s.assignedFacultyName}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Col: Batch Configuration & Generate Trigger */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                Step 2: Configuration
              </span>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                SEE Examination Parameters
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Applied uniformly to each selected course.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Examination Type
                </label>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-indigo-950 flex flex-wrap items-center justify-between gap-2">
                  <span>Semester End Examination (SEE)</span>
                  <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded font-mono text-[10px]">
                    Autonomous Pattern
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Maximum Marks
                  </label>
                  <input
                    type="number"
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Duration (Mins)
                  </label>
                  <input
                    type="number"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Academic Year
                </label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-mono text-xs"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <span className="font-bold text-slate-800 block text-[11px]">
                  Autonomous Question Structure:
                </span>
                <ul className="text-[11px] text-slate-600 space-y-1 list-disc pl-4">
                  <li>Total 10 Full Questions (5 Pairs of OR choices)</li>
                  <li>Module 1: Q1 OR Q2 (10M + 10M)</li>
                  <li>Module 2: Q3 OR Q4 (10M + 10M)</li>
                  <li>Module 3: Q5 OR Q6 (10M + 10M)</li>
                  <li>Module 4: Q7 OR Q8 (10M + 10M)</li>
                  <li>Module 5: Q9 OR Q10 (10M + 10M)</li>
                  <li>Candidates answer 1 full question per module (5 × 20 = 100M)</li>
                </ul>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-950 text-[11px] space-y-1">
                <span className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Automated Scheme & Model Answer Generation:</span>
                </span>
                <p className="text-emerald-800">
                  Step-wise valuation schemes and detailed answer keys are automatically generated for every sub-question in each paper.
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartBatchGeneration}
                disabled={isBatchGenerating || selectedSubjectIds.length === 0}
                className="w-full py-3 px-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-lg shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 whitespace-normal text-center"
              >
                {isBatchGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                    <span>Building {selectedSubjectIds.length} SEE Packages from Bank...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Generate SEE Papers for {selectedSubjectIds.length} Subjects</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          STAGE 2: BATCH GENERATION PROGRESS & LIVE STATUS TRACKER
      ========================================================================= */}
      {batchResults.length > 0 && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Batch Examination Generation Results</span>
                {batchId && (
                  <span className="font-mono text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {batchId}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Individual examination packages generated strictly from Question Bank with verification.
              </p>
            </div>

            {batchResults.some((r) => r.status === 'success') && (
              <div className="flex flex-wrap items-center gap-2">
                {!batchResults.some((r) => r.paper?.confidentialLocked) && (
                  <button
                    type="button"
                    onClick={handleDownloadBatchArchive}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-md shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Complete Batch Archive</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleApproveAll}
                  disabled={isApprovingAll}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-md shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isApprovingAll ? 'Saving All...' : 'Save All to Paper Collection'}</span>
                </button>
              </div>
            )}
          </div>

          {currentUser.role === 'ADMIN' && examType === 'SEE' && batchResults.some((r) => r.status === 'success') && (
            <form
              onSubmit={handleSealBatchWithPasscode}
              className="p-3 bg-rose-50/70 border border-rose-200 rounded-lg flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <KeyRound className="w-4 h-4 text-rose-700 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-rose-950">
                    Set Confidential Passcode &amp; Save All Batch SEE Papers to Paper Collection
                  </div>
                  <div className="text-[11px] text-rose-800">
                    Hashes your passcode and saves all generated SEE papers in Paper Collection. Passcode is required every time you open or print them.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="password"
                  value={batchPasscodeInput}
                  onChange={(e) => setBatchPasscodeInput(e.target.value)}
                  placeholder="Min 6-char passcode..."
                  className="px-3 py-1.5 bg-white border border-rose-300 rounded-md font-mono text-xs w-44 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  autoComplete="new-password"
                />
                <button
                  type="submit"
                  disabled={isSealingBatch}
                  className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded-md flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isSealingBatch ? 'Saving...' : 'Set Passcode & Save to Collection'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Subject Result Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {batchResults.map((r) => {
              const isActive = r.subjectId === activeTabSubjectId;
              return (
                <div
                  key={r.subjectId}
                  onClick={() => r.status === 'success' && setActiveTabSubjectId(r.subjectId)}
                  className={`p-3 rounded-lg border transition-all text-xs space-y-2 ${
                    r.status === 'success' ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isActive
                      ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500/20'
                      : r.status === 'success'
                      ? 'border-emerald-200 bg-emerald-50/20 hover:border-emerald-300'
                      : r.status === 'error'
                      ? 'border-rose-200 bg-rose-50/30'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-indigo-700">{r.subjectCode}</span>
                      <h4 className="font-bold text-slate-900 line-clamp-1">{r.subjectName}</h4>
                    </div>
                    {r.status === 'generating' && (
                      <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
                    )}
                    {r.status === 'success' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    {r.status === 'error' && (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        r.status === 'success'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.status === 'error'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {r.status === 'success'
                        ? 'Ready for Review'
                        : r.status === 'error'
                        ? 'Failed'
                        : 'Generating...'}
                    </span>

                    {r.paper?.validationReport && (
                      <span className="text-emerald-700 font-bold">
                        {r.paper.validationReport.score}% Score
                      </span>
                    )}
                  </div>

                  {r.error && (
                    <p className="text-[10px] text-rose-700 bg-white p-1 rounded border border-rose-100">
                      {r.error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          STAGE 3: ACTIVE SUBJECT DOSSIER INSPECTOR & REVIEW
      ========================================================================= */}
      {activePaper && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs space-y-6 min-w-0 overflow-hidden print:border-none print:shadow-none print:p-0 print:overflow-visible">
          {/* Active Subject Navigation Tabs */}
          <div className="no-print border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                Batch Inspector & Review
              </span>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex flex-wrap items-center gap-2 break-words">
                <span>{activePaper.subjectCode}: {activePaper.subjectName}</span>
                <span className="font-mono text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                  {activePaper.paperCode}
                </span>
                {activePaper.approved && (
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-xs font-bold rounded">
                    Approved
                  </span>
                )}
              </h3>
            </div>

            {/* Subject Selector Tabs */}
            <HorizontalScrollNav
              activeKey={activeTabSubjectId}
              ariaLabel="Batch subject papers"
              className="w-full lg:w-auto max-w-full"
              trackClassName="gap-1.5 py-0.5"
            >
              {batchResults
                .filter((r) => r.status === 'success')
                .map((r) => (
                  <button
                    key={r.subjectId}
                    type="button"
                    onClick={() => setActiveTabSubjectId(r.subjectId)}
                    data-nav-active={r.subjectId === activeTabSubjectId ? 'true' : undefined}
                    aria-selected={r.subjectId === activeTabSubjectId}
                    className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-md text-xs font-bold font-mono transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      r.subjectId === activeTabSubjectId
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {r.subjectCode}
                  </button>
                ))}
            </HorizontalScrollNav>
          </div>

          {activePaper.confidentialLocked ? (
            <div className="p-6 bg-rose-50 border-2 border-rose-300 rounded-xl space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-lg shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-rose-950">
                    {activePaper.paperCode} ({activePaper.subjectCode}) Sealed in Admin Vault
                  </h4>
                  <p className="text-rose-800 mt-0.5">
                    This SEE paper is confidentially protected by your Admin passcode. Enter the passcode to view, print, or export questions.
                  </p>
                </div>
              </div>
              <form onSubmit={handleUnlockActiveBatchPaper} className="flex flex-col sm:flex-row gap-2 max-w-lg">
                <input
                  type="password"
                  value={batchUnlockInput}
                  onChange={(e) => setBatchUnlockInput(e.target.value)}
                  placeholder="Enter confidential paper passcode..."
                  className="flex-1 px-3 py-2 bg-white border border-rose-300 rounded-md font-mono text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <button
                  type="submit"
                  disabled={isUnlockingBatchPaper}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded-md cursor-pointer shrink-0"
                >
                  {isUnlockingBatchPaper ? 'Verifying...' : 'Verify Passcode & View'}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* View Mode Selector Toolbar */}
              <div className="no-print flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs min-w-0">
                <HorizontalScrollNav
                  activeKey={viewMode}
                  ariaLabel="Batch dossier view modes"
                  className="w-full xl:w-auto max-w-full"
                  trackClassName="gap-1.5 py-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('paper')}
                    data-nav-active={viewMode === 'paper' ? 'true' : undefined}
                    aria-selected={viewMode === 'paper'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      viewMode === 'paper'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Question Paper</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('scheme')}
                    data-nav-active={viewMode === 'scheme' ? 'true' : undefined}
                    aria-selected={viewMode === 'scheme'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      viewMode === 'scheme'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5 shrink-0" />
                    <span>Scheme of Valuation</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('solutions')}
                    data-nav-active={viewMode === 'solutions' ? 'true' : undefined}
                    aria-selected={viewMode === 'solutions'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      viewMode === 'solutions'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>Model Answers & Solutions</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('blueprint')}
                    data-nav-active={viewMode === 'blueprint' ? 'true' : undefined}
                    aria-selected={viewMode === 'blueprint'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      viewMode === 'blueprint'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>Blueprint & Coverage Report</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('dossier')}
                    data-nav-active={viewMode === 'dossier' ? 'true' : undefined}
                    aria-selected={viewMode === 'dossier'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      viewMode === 'dossier'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Complete Examination Dossier</span>
                  </button>
                </HorizontalScrollNav>

                {/* Document Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
                  <button
                    type="button"
                    onClick={handleCopyActiveKey}
                    className="flex-1 sm:flex-initial justify-center px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded font-medium flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                    <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadActiveScheme}
                    className="flex-1 sm:flex-initial justify-center px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded font-medium flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Export Scheme (.txt)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintActive}
                    className="flex-1 sm:flex-initial justify-center px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded font-medium flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print / Save PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintSchemeAndSolutions}
                    className="flex-1 sm:flex-initial justify-center px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print Scheme &amp; Solutions</span>
                  </button>

                  {!activePaper.savedToCollection && (
                    <button
                      type="button"
                      onClick={() => handleApproveSingle(activePaper)}
                      className="w-full sm:w-auto justify-center px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Save to Paper Collection</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="no-print">
                <PaperDifficultyAnalysisCard
                  analysis={
                    activePaper.difficultyAnalysis ||
                    computePaperDifficultyAnalysis(activePaper.orPairs)
                  }
                  compact
                />
              </div>

              {/* VIEW 1 & DOSSIER: OFFICIAL QUESTION PAPER FORMAT */}
              {(viewMode === 'paper' || viewMode === 'dossier') && (
                <div className="border border-slate-300 rounded-lg p-3.5 sm:p-8 bg-white text-slate-900 space-y-6 shadow-sm min-w-0 overflow-hidden">
              {/* Exam Header */}
              <div className="text-center space-y-2 border-b-2 border-slate-900 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                  <span className="font-mono text-xs font-bold text-slate-700">
                    USN: [ &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; ]
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-700">
                    {activePaper.paperCode}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-2.5 sm:gap-4">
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
                    <h3 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-[#D9531E] break-words">
                      SJB INSTITUTE OF TECHNOLOGY
                    </h3>
                    <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-slate-700 break-words">
                      (An Autonomous Institute Under VTU, Belagavi · Approved by AICTE, New Delhi)
                    </p>
                  </div>
                </div>
                <h4 className="text-xs sm:text-sm font-bold uppercase text-slate-900 pt-1">
                  Department of Master of Computer Applications (MCA)
                </h4>
                <div className="pt-1.5 text-xs font-bold text-slate-800 flex flex-wrap justify-center gap-x-6 gap-y-1">
                  <span>Semester End Examination (SEE) · {activePaper.academicYear}</span>
                  <span>Semester: {activePaper.semester}</span>
                  <span>Time: {Math.floor(activePaper.durationMinutes / 60)} Hours</span>
                  <span>Max. Marks: {activePaper.maximumMarks}</span>
                </div>
                <h2 className="text-base font-extrabold uppercase tracking-tight text-indigo-950 pt-1 break-words">
                  Course: {activePaper.subjectCode} - {activePaper.subjectName}
                </h2>
              </div>

              {/* Instructions */}
              <div className="text-xs font-medium space-y-1 bg-slate-50 p-3 rounded border border-slate-200">
                <span className="font-bold block text-slate-800">Note / Instructions to Candidates:</span>
                <ol className="list-decimal pl-5 space-y-0.5 text-slate-700 text-[11px]">
                  {activePaper.instructions.map((ins, i) => (
                    <li key={i}>{ins}</li>
                  ))}
                </ol>
              </div>

              {/* Questions - Mobile Cards (<= sm, screen only) + Official Table (sm+ and print) */}
              <div className="block sm:hidden print:hidden space-y-4 text-xs">
                {activePaper.orPairs.map((pair) => (
                  <div key={`mob-${pair.pairIndex}`} className="border border-slate-300 rounded-lg overflow-hidden">
                    <div className="bg-slate-100 p-2 text-center text-[11px] font-bold text-indigo-950 uppercase font-mono border-b border-slate-300">
                      — MODULE {pair.moduleId}: {pair.moduleTitle} —
                    </div>
                    <div className="divide-y divide-slate-200">
                      {pair.questionA.subQuestions.map((s, sIdx) => (
                        <div key={`mob-QA-${sIdx}`} className="p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">Q.{pair.questionA.questionNumber}.{s.subNumber}</span>
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                              <span className="px-1.5 py-0.5 bg-slate-100 rounded font-bold">{s.marks}M</span>
                              <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-800 rounded font-bold">{s.courseOutcome}</span>
                              <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">{s.bloomsLevel.split('-')[0].trim()}</span>
                              <button
                                type="button"
                                onClick={() => handleRegenerateQuestion(pair.pairIndex, 'questionA', sIdx)}
                                className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border cursor-pointer"
                              >
                                Swap
                              </button>
                            </div>
                          </div>
                          <p className="text-slate-900 leading-relaxed break-words">{s.text}</p>
                        </div>
                      ))}
                      <div className="bg-amber-50/60 p-1.5 text-center text-xs font-bold font-mono text-amber-950">
                        — OR —
                      </div>
                      {pair.questionB.subQuestions.map((s, sIdx) => (
                        <div key={`mob-QB-${sIdx}`} className="p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">Q.{pair.questionB.questionNumber}.{s.subNumber}</span>
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                              <span className="px-1.5 py-0.5 bg-slate-100 rounded font-bold">{s.marks}M</span>
                              <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-800 rounded font-bold">{s.courseOutcome}</span>
                              <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">{s.bloomsLevel.split('-')[0].trim()}</span>
                              <button
                                type="button"
                                onClick={() => handleRegenerateQuestion(pair.pairIndex, 'questionB', sIdx)}
                                className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border cursor-pointer"
                              >
                                Swap
                              </button>
                            </div>
                          </div>
                          <p className="text-slate-900 leading-relaxed break-words">{s.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden sm:block print:block overflow-x-auto print:overflow-visible max-w-full">
                <table className="w-full text-xs border-collapse border border-slate-400">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-400">
                      <th className="border border-slate-400 p-2 text-center w-16">Q. No.</th>
                      <th className="border border-slate-400 p-2 text-left">Question Text</th>
                      <th className="border border-slate-400 p-2 text-center w-20">Marks</th>
                      <th className="border border-slate-400 p-2 text-center w-16">CO</th>
                      <th className="border border-slate-400 p-2 text-center w-20">RBT</th>
                      <th className="border border-slate-400 p-2 text-center w-24 no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePaper.orPairs.map((pair, pIdx) => (
                      <React.Fragment key={pair.pairIndex}>
                        {/* Module Separator Banner */}
                        <tr className="bg-slate-50 font-bold text-indigo-950 border-t-2 border-slate-400">
                          <td colSpan={6} className="p-2 text-center text-xs tracking-wider uppercase font-mono">
                            — MODULE {pair.moduleId}: {pair.moduleTitle} —
                          </td>
                        </tr>

                        {/* Question A Sub-questions */}
                        {pair.questionA.subQuestions.map((s, sIdx) => (
                          <tr key={`QA-${sIdx}`} className="border-b border-slate-200 hover:bg-slate-50/50">
                            <td className="border border-slate-300 p-2 text-center font-bold font-mono">
                              {pair.questionA.questionNumber}.{s.subNumber}
                            </td>
                            <td className="border border-slate-300 p-2 text-slate-900 leading-relaxed break-words">
                              {s.text}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono font-bold">
                              {s.marks}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono text-indigo-800 font-semibold">
                              {s.courseOutcome}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono text-slate-600 text-[11px]">
                              {s.bloomsLevel.split('-')[0].trim()}
                            </td>
                            <td className="border border-slate-300 p-1.5 text-center no-print">
                              <button
                                type="button"
                                onClick={() => handleRegenerateQuestion(pair.pairIndex, 'questionA', sIdx)}
                                className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-medium rounded border transition-colors cursor-pointer"
                                title="Swap with alternative from Question Bank"
                              >
                                Swap
                              </button>
                            </td>
                          </tr>
                        ))}

                        {/* OR Choice Divider */}
                        <tr className="bg-amber-50/60 font-bold text-amber-950 border-y border-amber-300">
                          <td colSpan={6} className="p-1.5 text-center text-xs tracking-widest font-mono">
                            — OR —
                          </td>
                        </tr>

                        {/* Question B Sub-questions */}
                        {pair.questionB.subQuestions.map((s, sIdx) => (
                          <tr key={`QB-${sIdx}`} className="border-b border-slate-200 hover:bg-slate-50/50">
                            <td className="border border-slate-300 p-2 text-center font-bold font-mono">
                              {pair.questionB.questionNumber}.{s.subNumber}
                            </td>
                            <td className="border border-slate-300 p-2 text-slate-900 leading-relaxed break-words">
                              {s.text}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono font-bold">
                              {s.marks}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono text-indigo-800 font-semibold">
                              {s.courseOutcome}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono text-slate-600 text-[11px]">
                              {s.bloomsLevel.split('-')[0].trim()}
                            </td>
                            <td className="border border-slate-300 p-1.5 text-center no-print">
                              <button
                                type="button"
                                onClick={() => handleRegenerateQuestion(pair.pairIndex, 'questionB', sIdx)}
                                className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-medium rounded border transition-colors cursor-pointer"
                                title="Swap with alternative from Question Bank"
                              >
                                Swap
                              </button>
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="pt-8 border-t border-slate-300 flex flex-col sm:flex-row justify-between items-center sm:items-end gap-6 sm:gap-4 text-xs font-bold text-slate-800">
                <div>
                  <p className="border-t border-slate-800 pt-1 w-44 text-center">
                    Course Faculty / Paper Setter
                  </p>
                  <p className="text-[10px] text-slate-500 text-center font-normal">
                    {activePaper.generatedByName}
                  </p>
                </div>
                <div>
                  <p className="border-t border-slate-800 pt-1 w-44 text-center">
                    Head of Department (MCA)
                  </p>
                  <p className="text-[10px] text-slate-500 text-center font-normal">
                    Dr. Nagamani S
                  </p>
                </div>
                <div>
                  <p className="border-t border-slate-800 pt-1 w-44 text-center">
                    Dean Academics / Controller
                  </p>
                  <p className="text-[10px] text-slate-500 text-center font-normal">
                    SJBIT Examination Division
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2 & DOSSIER: SCHEME OF VALUATION */}
          {(viewMode === 'scheme' || viewMode === 'scheme_solutions' || viewMode === 'dossier') && (
            <div className="border border-slate-300 rounded-lg p-3.5 sm:p-8 bg-white text-slate-900 space-y-6 shadow-sm min-w-0 overflow-hidden print:border-none print:shadow-none print:p-0 print:overflow-visible">
              {viewMode === 'dossier' && <div className="page-break pt-8" />}
              <div className="text-center space-y-1.5 border-b-2 border-slate-900 pb-4">
                <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-2.5 sm:gap-3.5 mb-1">
                  <img
                    src="/assets/aistudio/image_57b78a07.png"
                    alt="SJBIT Official Institutional Logo"
                    className="h-12 sm:h-14 w-auto object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-center sm:text-left print:text-left leading-tight min-w-0">
                    <div className="text-[10px] font-serif text-slate-500">|| JAI SRI GURUDEV ||</div>
                    <h3 className="text-base font-extrabold uppercase tracking-wide text-[#D9531E]">
                      SJB INSTITUTE OF TECHNOLOGY · DEPARTMENT OF MCA
                    </h3>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                      (AN AUTONOMOUS INSTITUTE · AFFILIATED TO VTU, BELAGAVI)
                    </div>
                  </div>
                </div>
                <h4 className="text-sm font-bold uppercase text-emerald-900">
                  OFFICIAL SCHEME OF VALUATION (SEE 100 MARKS)
                </h4>
                <p className="text-xs text-slate-600 font-mono break-words">
                  {activePaper.subjectCode} - {activePaper.subjectName} · Max Marks: {activePaper.maximumMarks}
                </p>
              </div>

              {/* General Evaluation Guidelines */}
              <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs space-y-1">
                <span className="font-bold text-slate-800 block">General Valuation Guidelines:</span>
                <ul className="list-disc pl-5 text-[11px] text-slate-700 space-y-0.5">
                  <li>Award step marks strictly as per the designated step-wise marking allocation below.</li>
                  <li>Alternative mathematically, logically, or architecturally correct representations must receive proportional credit.</li>
                  <li>Partial credit must be awarded for intermediate formulas, procedural diagrams, and boundary condition explanations.</li>
                </ul>
              </div>

              {/* Module-wise Scheme of Valuation */}
              <div className="space-y-6">
                {activePaper.orPairs.map((pair) => (
                  <div key={`scheme-${pair.pairIndex}`} className="space-y-3 min-w-0">
                    <div className="bg-slate-100 p-2 rounded text-xs font-bold text-slate-900 uppercase font-mono border border-slate-200 break-words">
                      Module {pair.moduleId}: {pair.moduleTitle}
                    </div>

                    {/* Question A Scheme */}
                    <div className="space-y-3 pl-0 sm:pl-2">
                      <span className="font-bold text-xs text-indigo-900">
                        Question {pair.questionA.questionNumber} ({pair.questionA.totalMarks} Marks):
                      </span>
                      {pair.questionA.subQuestions.map((s, sIdx) => {
                        const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                        return (
                          <div key={sIdx} className="p-3 bg-slate-50/70 rounded border border-slate-200 text-xs space-y-2 min-w-0 overflow-hidden">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <span className="font-bold text-slate-900 break-words min-w-0 flex-1">
                                ({s.subNumber}) {s.text}
                              </span>
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 font-bold font-mono rounded shrink-0">
                                {s.marks} Marks
                              </span>
                            </div>

                            <div className="overflow-x-auto max-w-full">
                            <table className="w-full min-w-[460px] border-collapse border border-slate-300 text-[11px]">
                              <thead>
                                <tr className="bg-slate-200/80 font-bold text-slate-800">
                                  <th className="border border-slate-300 p-1.5 text-center w-12">Step</th>
                                  <th className="border border-slate-300 p-1.5 text-left">Evaluation Component</th>
                                  <th className="border border-slate-300 p-1.5 text-left">Accreditation Valuation Criteria</th>
                                  <th className="border border-slate-300 p-1.5 text-center w-16">Marks</th>
                                </tr>
                              </thead>
                              <tbody>
                                {steps.map((st) => (
                                  <tr key={st.stepNumber} className="border-b border-slate-200">
                                    <td className="border border-slate-300 p-1.5 text-center font-mono font-bold">
                                      {st.stepNumber}
                                    </td>
                                    <td className="border border-slate-300 p-1.5 font-semibold text-slate-800">
                                      {st.component}
                                    </td>
                                    <td className="border border-slate-300 p-1.5 text-slate-600">
                                      {st.criteria}
                                    </td>
                                    <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-emerald-800">
                                      {st.marks}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Question B (OR Alternative) Scheme */}
                    <div className="space-y-3 pl-0 sm:pl-2 pt-2">
                      <span className="font-bold text-xs text-amber-900">
                        Question {pair.questionB.questionNumber} (OR Alternative - {pair.questionB.totalMarks} Marks):
                      </span>
                      {pair.questionB.subQuestions.map((s, sIdx) => {
                        const steps = generateMarkingScheme(s.marks, s.text, s.topic);
                        return (
                          <div key={sIdx} className="p-3 bg-slate-50/70 rounded border border-slate-200 text-xs space-y-2 min-w-0 overflow-hidden">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <span className="font-bold text-slate-900 break-words min-w-0 flex-1">
                                ({s.subNumber}) {s.text}
                              </span>
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 font-bold font-mono rounded shrink-0">
                                {s.marks} Marks
                              </span>
                            </div>

                            <div className="overflow-x-auto max-w-full">
                            <table className="w-full min-w-[460px] border-collapse border border-slate-300 text-[11px]">
                              <thead>
                                <tr className="bg-slate-200/80 font-bold text-slate-800">
                                  <th className="border border-slate-300 p-1.5 text-center w-12">Step</th>
                                  <th className="border border-slate-300 p-1.5 text-left">Evaluation Component</th>
                                  <th className="border border-slate-300 p-1.5 text-left">Accreditation Valuation Criteria</th>
                                  <th className="border border-slate-300 p-1.5 text-center w-16">Marks</th>
                                </tr>
                              </thead>
                              <tbody>
                                {steps.map((st) => (
                                  <tr key={st.stepNumber} className="border-b border-slate-200">
                                    <td className="border border-slate-300 p-1.5 text-center font-mono font-bold">
                                      {st.stepNumber}
                                    </td>
                                    <td className="border border-slate-300 p-1.5 font-semibold text-slate-800">
                                      {st.component}
                                    </td>
                                    <td className="border border-slate-300 p-1.5 text-slate-600">
                                      {st.criteria}
                                    </td>
                                    <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-emerald-800">
                                      {st.marks}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 3 & DOSSIER: MODEL SOLUTIONS & COMPLETE ANSWER KEY */}
          {(viewMode === 'solutions' || viewMode === 'scheme_solutions' || viewMode === 'dossier') && (
            <div className="border border-slate-300 rounded-lg p-3.5 sm:p-8 bg-white text-slate-900 space-y-6 shadow-sm min-w-0 overflow-hidden print:border-none print:shadow-none print:p-0 print:overflow-visible">
              {(viewMode === 'dossier' || viewMode === 'scheme_solutions') && <div className="page-break pt-8" />}
              <div className="text-center space-y-1.5 border-b-2 border-slate-900 pb-4">
                <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-2.5 sm:gap-3.5 mb-1">
                  <img
                    src="/assets/aistudio/image_57b78a07.png"
                    alt="SJBIT Official Institutional Logo"
                    className="h-12 sm:h-14 w-auto object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-center sm:text-left print:text-left leading-tight min-w-0">
                    <div className="text-[10px] font-serif text-slate-500">|| JAI SRI GURUDEV ||</div>
                    <h3 className="text-base font-extrabold uppercase tracking-wide text-[#D9531E]">
                      SJB INSTITUTE OF TECHNOLOGY · DEPARTMENT OF MCA
                    </h3>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                      (AN AUTONOMOUS INSTITUTE · AFFILIATED TO VTU, BELAGAVI)
                    </div>
                  </div>
                </div>
                <h4 className="text-sm font-bold uppercase text-indigo-900">
                  MASTER MODEL ANSWERS & COMPLETE SOLUTION KEY
                </h4>
                <p className="text-xs text-slate-600 font-mono break-words">
                  {activePaper.subjectCode}: {activePaper.subjectName} · Academic Year {activePaper.academicYear}
                </p>
              </div>

              <div className="space-y-6">
                {activePaper.orPairs.map((pair) => (
                  <div key={`sol-${pair.pairIndex}`} className="space-y-4 min-w-0">
                    <div className="bg-slate-100 p-2 rounded text-xs font-bold text-slate-900 uppercase font-mono border border-slate-200 break-words">
                      Module {pair.moduleId}: {pair.moduleTitle}
                    </div>

                    {/* Question A Solutions */}
                    {pair.questionA.subQuestions.map((s, sIdx) => (
                      <div key={`sol-QA-${sIdx}`} className="p-3.5 sm:p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs min-w-0 overflow-hidden">
                        <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3 border-b border-slate-200 pb-2">
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-bold text-indigo-700">
                              Question {pair.questionA.questionNumber}.{s.subNumber} ({s.marks} Marks)
                            </span>
                            <p className="font-bold text-slate-900 mt-0.5 break-words">{s.text}</p>
                          </div>
                          <span className="px-2 py-0.5 bg-indigo-100 text-indigo-900 font-mono font-bold rounded shrink-0">
                            CO: {s.courseOutcome} | {s.bloomsLevel.split('-')[0].trim()}
                          </span>
                        </div>

                        <div>
                          <span className="font-bold text-slate-800 text-[11px] block mb-1">
                            Model Answer / Complete Solution Key:
                          </span>
                          <div className="p-3 bg-white border border-slate-200 rounded font-mono text-[11px] text-slate-800 whitespace-pre-wrap break-words leading-relaxed max-h-60 overflow-y-auto print:max-h-none print:overflow-visible">
                            {s.solution}
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Question B Solutions (OR Alternative) */}
                    {pair.questionB.subQuestions.map((s, sIdx) => (
                      <div key={`sol-QB-${sIdx}`} className="p-3.5 sm:p-4 bg-amber-50/40 border border-amber-200 rounded-lg space-y-2 text-xs min-w-0 overflow-hidden">
                        <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3 border-b border-amber-200 pb-2">
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-bold text-amber-900">
                              Question {pair.questionB.questionNumber}.{s.subNumber} (OR Choice - {s.marks} Marks)
                            </span>
                            <p className="font-bold text-slate-900 mt-0.5 break-words">{s.text}</p>
                          </div>
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 font-mono font-bold rounded shrink-0">
                            CO: {s.courseOutcome} | {s.bloomsLevel.split('-')[0].trim()}
                          </span>
                        </div>

                        <div>
                          <span className="font-bold text-slate-800 text-[11px] block mb-1">
                            Model Answer / Complete Solution Key:
                          </span>
                          <div className="p-3 bg-white border border-slate-200 rounded font-mono text-[11px] text-slate-800 whitespace-pre-wrap break-words leading-relaxed max-h-60 overflow-y-auto print:max-h-none print:overflow-visible">
                            {s.solution}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 4: BLUEPRINT & CO/RBT COVERAGE REPORT */}
          {(viewMode === 'blueprint') && (
            <div className="border border-slate-300 rounded-lg p-4 sm:p-8 bg-white text-slate-900 space-y-6 shadow-sm">
              <div className="text-center space-y-1.5 border-b-2 border-slate-900 pb-4">
                <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-2.5 sm:gap-3.5 mb-1">
                  <img
                    src="/assets/aistudio/image_57b78a07.png"
                    alt="SJBIT Official Institutional Logo"
                    className="h-12 sm:h-14 w-auto object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-center sm:text-left print:text-left leading-tight min-w-0">
                    <div className="text-[10px] font-serif text-slate-500">|| JAI SRI GURUDEV ||</div>
                    <h3 className="text-base font-extrabold uppercase tracking-wide text-[#D9531E]">
                      SJB INSTITUTE OF TECHNOLOGY · DEPARTMENT OF MCA
                    </h3>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                      (AN AUTONOMOUS INSTITUTE · AFFILIATED TO VTU, BELAGAVI)
                    </div>
                  </div>
                </div>
                <h4 className="text-sm font-bold uppercase text-indigo-900">
                  EXAMINATION BLUEPRINT & CO / RBT COVERAGE REPORT
                </h4>
                <p className="text-xs text-slate-600 font-mono">
                  {activePaper.subjectCode}: {activePaper.subjectName} · Academic Year {activePaper.academicYear}
                </p>
              </div>

              {/* Summary Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[11px] text-slate-500 block">Total Exam Marks</span>
                  <span className="font-mono font-bold text-base text-slate-900">{activePaper.maximumMarks} Marks</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[11px] text-slate-500 block">Modules Covered</span>
                  <span className="font-mono font-bold text-base text-indigo-700">5 of 5 Modules</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[11px] text-slate-500 block">Total Questions</span>
                  <span className="font-mono font-bold text-base text-slate-900">10 Full (20 Sub-Q)</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[11px] text-slate-500 block">Validation Score</span>
                  <span className="font-mono font-bold text-base text-emerald-700">
                    {activePaper.validationReport.score}% Deterministic
                  </span>
                </div>
              </div>

              {!activePaper.confidentialLocked && (
                <PaperDifficultyAnalysisCard
                  analysis={
                    activePaper.difficultyAnalysis ||
                    computePaperDifficultyAnalysis(activePaper.orPairs)
                  }
                />
              )}

              {/* Deterministic Validation Checks */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-900">
                  Accreditation Validation Checks:
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  {activePaper.validationReport.checks.map((chk) => (
                    <div
                      key={chk.code}
                      className={`p-2.5 rounded border ${
                        chk.passed
                          ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{chk.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                        {chk.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Module Weightage Breakdown */}
              <div className="space-y-2">
                <h4 className="font-bold text-sm text-slate-900">Module-wise Question Allocation:</h4>
                <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 font-bold text-slate-800">
                      <th className="border border-slate-300 p-2 text-center w-20">Module</th>
                      <th className="border border-slate-300 p-2 text-left">Module Title</th>
                      <th className="border border-slate-300 p-2 text-center w-32">Questions</th>
                      <th className="border border-slate-300 p-2 text-center w-24">Attempted Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePaper.orPairs.map((pair) => (
                      <tr key={pair.pairIndex} className="border-b border-slate-200">
                        <td className="border border-slate-300 p-2 text-center font-mono font-bold">
                          Module {pair.moduleId}
                        </td>
                        <td className="border border-slate-300 p-2 text-slate-800">
                          {pair.moduleTitle}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-mono">
                          Q{pair.questionA.questionNumber} OR Q{pair.questionB.questionNumber}
                        </td>
                        <td className="border border-slate-300 p-2 text-center font-mono font-bold text-indigo-700">
                          20 Marks
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </div>
      )}

      {/* Pop-Up Alert Modal for Subjects Missing Questions in Question Bank */}
      {batchInsufficientAlert && batchInsufficientAlert.length > 0 && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="batch-missing-qb-title"
          className="no-print fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full border border-rose-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-rose-700 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 text-amber-200 shrink-0" />
                <h3 id="batch-missing-qb-title" className="font-bold text-sm sm:text-base truncate">
                  Missing Questions in Question Bank ({batchInsufficientAlert.length} Subject{batchInsufficientAlert.length > 1 ? 's' : ''})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBatchInsufficientAlert(null)}
                className="text-rose-100 hover:text-white cursor-pointer shrink-0"
                aria-label="Close alert"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-950 font-medium leading-relaxed">
                Please inform the respective subject teacher(s) listed below to add more questions to the Question Bank before generating SEE papers for these courses.
              </div>

              <div className="space-y-3">
                {batchInsufficientAlert.map((item) => (
                  <div key={item.subjectId} className="p-3.5 border border-rose-200 bg-rose-50/30 rounded-lg space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        <span className="font-mono text-indigo-700 mr-1.5">{item.subjectCode}</span>
                        {item.subjectName}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded font-semibold">
                        <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                        <span>Teacher: {item.assignedFacultyName}</span>
                      </span>
                    </div>

                    {item.moduleSummary && item.moduleSummary.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {item.moduleSummary.map((m) => (
                          <span
                            key={m.moduleId}
                            className="px-2 py-0.5 bg-white border border-rose-200 rounded font-mono text-[11px] text-rose-800"
                          >
                            Mod {m.moduleId}: Have {m.availableCount} / Need {m.requiredCount} (+{m.shortfall} more)
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-rose-800">{item.error}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-slate-500">
                  Question Bank Only · No AI fallback
                </span>
                <button
                  type="button"
                  onClick={() => setBatchInsufficientAlert(null)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  OK, Inform Subject Teacher(s)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
