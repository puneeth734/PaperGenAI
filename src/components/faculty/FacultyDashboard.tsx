/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  User,
  Subject,
  QuestionBankItem,
  BloomsLevel,
  Difficulty,
} from '../../types/index.ts';
import {
  BookOpen,
  Plus,
  Search,
  Filter,
  FileText,
  CheckCircle2,
  Trash2,
  Edit2,
  HelpCircle,
  Check,
  AlertCircle,
  UserCircle,
  KeyRound,
  Lock,
  Save,
  Building,
  Mail,
  Phone,
  Briefcase,
  Download,
  BarChart3,
  Scale,
  MessageSquare,
  RefreshCw,
  Upload,
  Sparkles,
} from 'lucide-react';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { PdfPreviewModal } from '../common/PdfPreviewModal.tsx';
import { QuestionBankAnalyticsPanel } from '../analytics/QuestionBankAnalyticsPanel.tsx';
import { AnswerEvaluationPanel } from '../evaluation/AnswerEvaluationPanel.tsx';
import { WorkflowReviewModal } from '../common/WorkflowReviewModal.tsx';
import { getSeparateCourseOutcomes, resolvePreviewPdfUrl } from '../../utils/syllabusUtils.ts';

interface Props {
  currentUser: User;
}

export const FacultyDashboard: React.FC<Props> = ({ currentUser }) => {
  const [activeTab, setActiveTab] = useState<
    'assigned' | 'questionBank' | 'analytics' | 'evaluation' | 'profile'
  >('assigned');

  const [assignedSubjects, setAssignedSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [viewingSyllabusPdf, setViewingSyllabusPdf] = useState<{ url: string; title: string; code: string } | null>(null);
  const [reviewModalQuestion, setReviewModalQuestion] = useState<QuestionBankItem | null>(null);
  const [validatingQuestionId, setValidatingQuestionId] = useState<string | null>(null);

  // Question Filters
  const [qSearch, setQSearch] = useState('');
  const [qSubjectFilter, setQSubjectFilter] = useState('');
  const [qModuleFilter, setQModuleFilter] = useState('');
  const [qBloomFilter, setQBloomFilter] = useState('');
  const [qDiffFilter, setQDiffFilter] = useState('');

  // Add Question Modal / Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedSubjForAdd, setSelectedSubjForAdd] = useState('');
  const [selectedModuleForAdd, setSelectedModuleForAdd] = useState('1');
  const [selectedTopicForAdd, setSelectedTopicForAdd] = useState('');
  const [customTopicForAdd, setCustomTopicForAdd] = useState('');
  const [selectedCOForAdd, setSelectedCOForAdd] = useState('CO1');
  const [questionTextInput, setQuestionTextInput] = useState('');
  const [bloomsLevelInput, setBloomsLevelInput] = useState<BloomsLevel>('L2 - Understand');
  const [difficultyInput, setDifficultyInput] = useState<Difficulty>('Medium');
  const [marksInput, setMarksInput] = useState(10);
  const [solutionInput, setSolutionInput] = useState('');
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Question Bank PDF Upload & Extraction Modal State
  const [showPdfImportModal, setShowPdfImportModal] = useState(false);
  const [pdfImportSubjId, setPdfImportSubjId] = useState('');
  const [pdfImportDefaultModule, setPdfImportDefaultModule] = useState('1');
  const [pdfImportFileName, setPdfImportFileName] = useState('');
  const [pdfImportBase64, setPdfImportBase64] = useState('');
  const [pdfImportRawText, setPdfImportRawText] = useState('');
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [isImportingPdf, setIsImportingPdf] = useState(false);
  const [pdfImportError, setPdfImportError] = useState('');
  const [pdfExtractMethod, setPdfExtractMethod] = useState('');
  const [extractedPdfCandidates, setExtractedPdfCandidates] = useState<
    Array<{
      selected: boolean;
      moduleId: number;
      topic: string;
      questionText: string;
      marks: number;
      bloomsLevel: BloomsLevel;
      courseOutcome: string;
      difficulty: Difficulty;
      solution: string;
    }>
  >([]);

  // Custom CO Definition Editor
  const [showCOEditor, setShowCOEditor] = useState(false);
  const [coEditSubjId, setCOEditSubjId] = useState('');
  const [coEditModId, setCOEditModId] = useState('1');
  const [coEditCode, setCOEditCode] = useState('CO1');
  const [coEditDesc, setCOEditDesc] = useState('');
  const [coEditBloom, setCOEditBloom] = useState('Understand');
  const [coEditSuccess, setCOEditSuccess] = useState('');

  // Profile Management State
  const [profName, setProfName] = useState(currentUser.name || '');
  const [profPhone, setProfPhone] = useState(currentUser.phone || '');
  const [profOffice, setProfOffice] = useState(currentUser.office || currentUser.cabin || 'MCA Faculty Cabin #201');
  const [profInterests, setProfInterests] = useState(currentUser.researchInterests || 'Object Oriented Design, Machine Learning, Cloud Systems');
  const [profBio, setProfBio] = useState(currentUser.bio || '');
  const [profSaveSuccess, setProfSaveSuccess] = useState('');
  const [profSaveError, setProfSaveError] = useState('');
  const [isSavingProf, setIsSavingProf] = useState(false);

  // Security / Password State
  const [currPassword, setCurrPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [isSavingPwd, setIsSavingPwd] = useState(false);

  const loadData = async () => {
    try {
      // Strict rule: Fetch ONLY assigned subjects for this faculty member
      const [subjRes, qRes] = await Promise.all([
        fetch(`/api/subjects?facultyId=${currentUser.id}`, { credentials: 'include' }),
        fetch(`/api/questions`, { credentials: 'include' }),
      ]);

      const [subjData, qData] = await Promise.all([
        subjRes.ok ? subjRes.json() : [],
        qRes.ok ? qRes.json() : [],
      ]);

      const safeSubjects: Subject[] = Array.isArray(subjData) ? subjData : [];
      const safeQuestions: QuestionBankItem[] = Array.isArray(qData) ? qData : [];
      setAssignedSubjects(safeSubjects);

      // Filter questions to assigned subjects
      const assignedIds = safeSubjects.map((s: Subject) => s.id);
      const myQuestions = safeQuestions.filter((q: QuestionBankItem) => assignedIds.includes(q.subjectId));
      setQuestions(myQuestions);

      if (safeSubjects.length > 0 && !selectedSubjForAdd) {
        setSelectedSubjForAdd(safeSubjects[0].id);
        setCOEditSubjId(safeSubjects[0].id);
      }
    } catch (err) {
      console.error('Failed to load faculty data:', err);
    }
  };

  useEffect(() => {
    loadData();
    setProfName(currentUser.name || '');
    setProfPhone(currentUser.phone || '');
    setProfOffice(currentUser.office || currentUser.cabin || 'MCA Faculty Cabin');
    setProfInterests(currentUser.researchInterests || '');
    setProfBio(currentUser.bio || '');
  }, [currentUser]);

  // Derived topics and COs for currently selected subject and module
  const currentSubjectObj = assignedSubjects.find((s) => s.id === selectedSubjForAdd);
  const currentModuleObj = currentSubjectObj?.modules?.find(
    (m) => m.moduleNumber === parseInt(selectedModuleForAdd, 10)
  );
  const availableTopics = currentModuleObj?.officialTopics || [];

  useEffect(() => {
    if (availableTopics.length > 0) {
      setSelectedTopicForAdd(availableTopics[0]);
    } else {
      setSelectedTopicForAdd('custom');
    }
    if (currentModuleObj?.courseOutcomes && currentModuleObj.courseOutcomes.length > 0) {
      setSelectedCOForAdd(currentModuleObj.courseOutcomes[0].code);
    } else {
      setSelectedCOForAdd(`CO${selectedModuleForAdd}`);
    }
  }, [selectedSubjForAdd, selectedModuleForAdd]);

  // Open Add Question modal with auto-selected subject, module 1, and first module's topics
  const handleOpenAddModal = () => {
    const defaultSubj = qSubjectFilter || (assignedSubjects.length > 0 ? assignedSubjects[0].id : '');
    setSelectedSubjForAdd(defaultSubj);
    setSelectedModuleForAdd('1');

    const subj = assignedSubjects.find((s) => s.id === defaultSubj);
    const mod = subj?.modules?.find((m) => m.moduleNumber === 1);
    const topics = mod?.officialTopics || [];
    if (topics.length > 0) {
      setSelectedTopicForAdd(topics[0]);
    } else {
      setSelectedTopicForAdd('custom');
    }

    if (mod?.courseOutcomes && mod.courseOutcomes.length > 0) {
      setSelectedCOForAdd(mod.courseOutcomes[0].code);
    } else {
      setSelectedCOForAdd('CO1');
    }

    setQuestionTextInput('');
    setCustomTopicForAdd('');
    setMarksInput(10);
    setBloomsLevelInput('L2 - Understand');
    setDifficultyInput('Medium');
    setSolutionInput('');
    setAddError('');
    setAddSuccess('');
    setShowAddModal(true);
  };

  const handleOpenPdfImportModal = () => {
    const defaultSubj = qSubjectFilter || (assignedSubjects.length > 0 ? assignedSubjects[0].id : '');
    setPdfImportSubjId(defaultSubj);
    setPdfImportDefaultModule(qModuleFilter || '1');
    setPdfImportFileName('');
    setPdfImportBase64('');
    setPdfImportRawText('');
    setPdfImportError('');
    setPdfExtractMethod('');
    setExtractedPdfCandidates([]);
    setShowPdfImportModal(true);
  };

  const handlePdfFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfImportFileName(file.name);
    setPdfImportError('');
    setExtractedPdfCandidates([]);

    if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        setPdfImportBase64('');
        setPdfImportRawText(typeof reader.result === 'string' ? reader.result : '');
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPdfImportBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExtractPdfQuestions = async () => {
    if (!pdfImportSubjId) {
      setPdfImportError('Please select an assigned subject.');
      return;
    }
    if (!pdfImportBase64 && pdfImportRawText.trim().length < 20) {
      setPdfImportError('Please upload a Question Bank PDF file or paste at least 20 characters of question bank text.');
      return;
    }

    setIsExtractingPdf(true);
    setPdfImportError('');
    setExtractedPdfCandidates([]);
    try {
      const res = await fetch('/api/questions/extract-pdf', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: pdfImportSubjId,
          defaultModuleId: parseInt(pdfImportDefaultModule, 10) || 1,
          pdfBase64: pdfImportBase64 || undefined,
          rawText: pdfImportRawText.trim() || undefined,
          fileName: pdfImportFileName || 'question-bank.pdf',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPdfImportError(data.error || 'Failed to extract questions from PDF.');
        return;
      }
      const list = Array.isArray(data.questions) ? data.questions : [];
      setPdfExtractMethod(data.method || '');
      setExtractedPdfCandidates(
        list.map((item: any) => ({
          selected: true,
          moduleId: Number(item.moduleId) || 1,
          topic: String(item.topic || ''),
          questionText: String(item.questionText || ''),
          marks: Number(item.marks) || 10,
          bloomsLevel: (item.bloomsLevel as BloomsLevel) || 'L2 - Understand',
          courseOutcome: String(item.courseOutcome || 'CO1'),
          difficulty: (item.difficulty as Difficulty) || 'Medium',
          solution: String(item.solution || ''),
        }))
      );
    } catch {
      setPdfImportError('Network error while extracting questions from PDF.');
    } finally {
      setIsExtractingPdf(false);
    }
  };

  const handleBulkImportExtractedQuestions = async () => {
    const selected = extractedPdfCandidates.filter((q) => q.selected);
    if (selected.length === 0) {
      setPdfImportError('Select at least one extracted question to add to the Question Bank.');
      return;
    }
    const invalidSol = selected.find((q) => !q.solution || q.solution.trim().length < 10);
    if (invalidSol) {
      setPdfImportError('Every selected question must have a solution of at least 10 characters.');
      return;
    }

    setIsImportingPdf(true);
    setPdfImportError('');
    try {
      const res = await fetch('/api/questions/bulk-import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: pdfImportSubjId,
          questions: selected,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPdfImportError(data.error || 'Failed to import extracted questions.');
        return;
      }

      await loadData();
      setShowPdfImportModal(false);
      setToastMsg(
        `Added ${data.importedCount || selected.length} question(s) from PDF into Question Bank${
          data.skippedDuplicatesCount ? ` (${data.skippedDuplicatesCount} duplicate skipped)` : ''
        }.`
      );
      setTimeout(() => setToastMsg(''), 5000);
    } catch {
      setPdfImportError('Network error while importing questions into Question Bank.');
    } finally {
      setIsImportingPdf(false);
    }
  };

  // Handle Update Profile
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfSaveError('');
    setProfSaveSuccess('');
    setIsSavingProf(true);

    try {
      const res = await fetch(`/api/users/${currentUser.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profName.trim(),
          phone: profPhone.trim(),
          office: profOffice.trim(),
          cabin: profOffice.trim(),
          researchInterests: profInterests.trim(),
          bio: profBio.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setProfSaveError(data.error || 'Failed to update profile.');
      } else {
        setProfSaveSuccess('Profile details updated and saved successfully.');
        currentUser.name = profName.trim();
        currentUser.phone = profPhone.trim();
        currentUser.office = profOffice.trim();
        currentUser.cabin = profOffice.trim();
        currentUser.researchInterests = profInterests.trim();
        currentUser.bio = profBio.trim();
        setTimeout(() => setProfSaveSuccess(''), 4000);
      }
    } catch (err: any) {
      setProfSaveError(err.message || 'Network error updating profile.');
    } finally {
      setIsSavingProf(false);
    }
  };

  // Handle Change Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setIsSavingPwd(true);
    try {
      const res = await fetch(`/api/users/${currentUser.id}/password`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPwdError(data.error || 'Failed to update password.');
      } else {
        setPwdSuccess('Your password has been changed successfully.');
        currentUser.mustChangePassword = false;
        setCurrPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setPwdSuccess(''), 4000);
      }
    } catch (err: any) {
      setPwdError(err.message || 'Network error updating password.');
    } finally {
      setIsSavingPwd(false);
    }
  };

  // Handle Add Question
  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAddSuccess('');

    const effectiveTopic = selectedTopicForAdd === 'custom' ? customTopicForAdd : selectedTopicForAdd;

    if (!effectiveTopic.trim()) {
      setAddError('Please specify the topic.');
      return;
    }

    if (!solutionInput || solutionInput.trim().length < 10) {
      setAddError('A comprehensive solution / model answer is mandatory.');
      return;
    }

    try {
      const res = await fetch('/api/questions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: selectedSubjForAdd,
          moduleId: selectedModuleForAdd,
          topic: effectiveTopic,
          courseOutcome: selectedCOForAdd,
          questionText: questionTextInput,
          bloomsLevel: bloomsLevelInput,
          difficulty: difficultyInput,
          marks: marksInput,
          solution: solutionInput,
          creatorLecturerId: currentUser.employeeId || currentUser.lecturerId,
          creatorName: currentUser.name,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error || 'Failed to save question');
      } else {
        setAddSuccess('Question saved directly to subject question bank.');
        setQuestionTextInput('');
        setSolutionInput('');
        loadData();
        setTimeout(() => {
          setShowAddModal(false);
          setAddSuccess('');
        }, 1500);
      }
    } catch (err: any) {
      setAddError(err.message || 'Network error');
    }
  };

  // Handle Delete Question
  const handleDeleteQuestion = async (id: string) => {
    try {
      const res = await fetch(`/api/questions/${id}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        setToastMsg('Question removed from question bank.');
        setTimeout(() => setToastMsg(''), 3000);
        loadData();
      }
    } catch (err) {
      console.error('Failed to delete question:', err);
    }
  };

  // Run Hybrid AI Question Validation against approved syllabus
  const handleValidateQuestion = async (questionId: string) => {
    setValidatingQuestionId(questionId);
    try {
      const res = await fetch(`/api/questions/${questionId}/validate`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok && data.question) {
        setQuestions((prev) => prev.map((q) => (q.id === questionId ? data.question : q)));
        setToastMsg(
          `AI Validation complete (${data.assessment?.overallScore ?? 'N/A'}/100 · PG Suitability ${data.assessment?.pgSuitabilityScore ?? 'N/A'}%).`
        );
        setTimeout(() => setToastMsg(''), 3500);
      } else {
        setToastMsg(data.error || 'Failed to validate question.');
        setTimeout(() => setToastMsg(''), 3500);
      }
    } catch (err) {
      console.error('Failed to validate question:', err);
    } finally {
      setValidatingQuestionId(null);
    }
  };

  // Handle Save Course Outcome Definition (Separate 4-CO Group CO1–CO4)
  const handleSaveCODefinition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coEditSubjId || !coEditCode || !coEditDesc.trim()) return;

    try {
      const selectedSubject = assignedSubjects.find((s) => s.id === coEditSubjId);
      if (!selectedSubject) return;

      const modNum = parseInt(coEditModId, 10) || 1;
      const cleanCode = coEditCode.trim().toUpperCase();
      const currentCOs = getSeparateCourseOutcomes(selectedSubject);
      const coIdx = currentCOs.findIndex((c) => c.code.toUpperCase() === cleanCode);
      const newCO = {
        code: cleanCode,
        moduleId: modNum,
        description: coEditDesc.trim(),
        rbtLevel: coEditBloom,
      };
      const updatedCOs =
        coIdx >= 0
          ? currentCOs.map((c, i) => (i === coIdx ? newCO : c))
          : [...currentCOs, newCO];

      const res = await fetch(`/api/subjects/${coEditSubjId}/course-outcomes`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseOutcomes: updatedCOs }),
      });
      if (res.ok) {
        setCOEditSuccess(`Course Outcome ${cleanCode} saved successfully.`);
        setCOEditDesc('');
        loadData();
        setTimeout(() => setCOEditSuccess(''), 3500);
      }
    } catch (err) {
      console.error('Failed to update CO definition:', err);
    }
  };

  const handleDeleteCO = async (subjectId: string, _modNum: number, coCode: string) => {
    const selectedSubject = assignedSubjects.find((s) => s.id === subjectId);
    if (!selectedSubject) return;

    const currentCOs = getSeparateCourseOutcomes(selectedSubject).filter(
      (c) => c.code.toUpperCase() !== coCode.toUpperCase()
    );

    try {
      const res = await fetch(`/api/subjects/${subjectId}/course-outcomes`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseOutcomes: currentCOs }),
      });
      if (res.ok) {
        setCOEditSuccess(`Course Outcome ${coCode} removed.`);
        loadData();
        setTimeout(() => setCOEditSuccess(''), 3000);
      }
    } catch (err) {
      console.error('Failed to remove CO:', err);
    }
  };

  // Filtered Questions list
  const filteredQuestions = questions.filter((q) => {
    if (qSubjectFilter && q.subjectId !== qSubjectFilter) return false;
    if (qModuleFilter && q.moduleId !== parseInt(qModuleFilter, 10)) return false;
    if (qBloomFilter && q.bloomsLevel !== qBloomFilter) return false;
    if (qDiffFilter && q.difficulty !== qDiffFilter) return false;
    if (qSearch) {
      const s = qSearch.toLowerCase();
      const matchText = q.questionText.toLowerCase().includes(s);
      const matchTopic = q.topic.toLowerCase().includes(s);
      const matchCO = q.courseOutcome.toLowerCase().includes(s);
      if (!matchText && !matchTopic && !matchCO) return false;
    }
    return true;
  });

  const effectiveEmpId = currentUser.employeeId || currentUser.lecturerId;

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      {/* Temporary Password Notification Banner */}
      {currentUser.mustChangePassword && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 animate-in fade-in min-w-0">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <span className="break-words min-w-0">
              <strong>First-Time Login Notice:</strong> You are currently using a temporary password. Please update your permanent password in the <strong>My Profile</strong> tab.
            </span>
          </div>
          <button
            onClick={() => setActiveTab('profile')}
            className="w-full sm:w-auto px-3 py-1.5 sm:py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-semibold text-xs transition-colors shrink-0 text-center cursor-pointer"
          >
            Update Password Now
          </button>
        </div>
      )}

      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-slate-200 min-w-0">
        <div className="min-w-0">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
            MCA Department · Faculty Academic Portal
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight break-words">
            Question Bank, Analytics & Answer Evaluation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 break-words">
            Faculty: <strong className="text-slate-800">{currentUser.name}</strong> ({currentUser.designation || 'Faculty Member'}) · Employee ID: <strong className="text-slate-800 font-mono">{effectiveEmpId}</strong> · {assignedSubjects.length} Assigned Course(s)
          </p>
        </div>

        {/* Tab Controls */}
        <HorizontalScrollNav
          activeKey={activeTab}
          ariaLabel="Faculty dashboard sections"
          className="w-full lg:w-auto max-w-full bg-slate-200/70 rounded-lg p-1"
          trackClassName="gap-1"
        >
          <button
            type="button"
            onClick={() => setActiveTab('assigned')}
            data-nav-active={activeTab === 'assigned' ? 'true' : undefined}
            aria-selected={activeTab === 'assigned'}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
              activeTab === 'assigned'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Assigned Courses ({assignedSubjects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('questionBank')}
            data-nav-active={activeTab === 'questionBank' ? 'true' : undefined}
            aria-selected={activeTab === 'questionBank'}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
              activeTab === 'questionBank'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Question Bank ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            data-nav-active={activeTab === 'analytics' ? 'true' : undefined}
            aria-selected={activeTab === 'analytics'}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
              activeTab === 'analytics'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>QB Analytics</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('evaluation')}
            data-nav-active={activeTab === 'evaluation' ? 'true' : undefined}
            aria-selected={activeTab === 'evaluation'}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
              activeTab === 'evaluation'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Answer Eval</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            data-nav-active={activeTab === 'profile' ? 'true' : undefined}
            aria-selected={activeTab === 'profile'}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
              activeTab === 'profile'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCircle className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span>My Profile</span>
          </button>
        </HorizontalScrollNav>
      </div>

      {/* ASSIGNED SUBJECTS TAB */}
      {activeTab === 'assigned' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              My Officially Assigned MCA Courses
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Displaying courses personally allocated to you by HOD Dr. Nagamani S. Manage syllabus Question Bank items, Course Outcomes, analytics, and student alternative answer evaluations for these courses.
            </p>

            {assignedSubjects.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-lg">
                No courses are currently allocated to your account. Please consult HOD Dr. Nagamani S for subject allocation.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                {assignedSubjects.map((s) => (
                  <div key={s.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-bold text-indigo-700">{s.code}</span>
                        <h4 className="text-sm font-bold text-slate-900 mt-0.5 break-words">{s.name}</h4>
                      </div>
                      <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 shrink-0">
                        {s.questionBankCount || 0} Questions
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 text-[11px] text-slate-600 border-t border-slate-200 pt-2 font-mono">
                      <div>Semester: <strong>Sem {s.semester}</strong></div>
                      <div>Category: <strong>{s.category}</strong></div>
                      <div>Specialization: <strong>{s.specialization}</strong></div>
                      <div>Credits: <strong>{s.credits}</strong></div>
                    </div>

                    {/* Group 1: Curriculum Modules (Modules 1–5) */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-xs font-semibold text-slate-700">
                        Curriculum Modules ({s.modules.length} Modules):
                      </span>
                      <div className="space-y-1">
                        {s.modules.map((m) => (
                          <div key={m.moduleNumber} className="text-xs text-slate-600 bg-white p-2.5 rounded border border-slate-200 flex items-center justify-between gap-2">
                            <span className="min-w-0 break-words">
                              <span className="font-bold text-slate-900">Module {m.moduleNumber}:</span> {m.title}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              {m.officialTopics?.length || 0} Topics
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Group 2: Separate Course Outcomes Group (CO1–CO4) */}
                    {(() => {
                      const separateCOs = getSeparateCourseOutcomes(s);
                      return (
                        <div className="space-y-1.5 pt-2 border-t border-slate-200">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-indigo-950">
                              Course Outcomes (Separate CO Group):
                            </span>
                            <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded">
                              {separateCOs.length} COs
                            </span>
                          </div>
                          <div className="space-y-1">
                            {separateCOs.map((co) => (
                              <div key={co.code} className="text-[11px] bg-white p-2 rounded border border-indigo-100 flex items-start gap-2">
                                <span className="font-mono font-bold text-indigo-700 shrink-0">{co.code}:</span>
                                <span className="text-slate-700 flex-1 min-w-0 break-words">{co.description}</span>
                                <span className="font-mono text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded shrink-0 border border-amber-200">
                                  {co.rbtLevel || 'Understand'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Official Syllabus PDF & Course Outcomes Management Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() =>
                          setViewingSyllabusPdf({
                            url: resolvePreviewPdfUrl(s.syllabusPdfUrl),
                            title: s.syllabusPdfName || `${s.code}_Official_Syllabus.pdf`,
                            code: s.code,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md text-xs font-semibold transition-colors cursor-pointer max-w-full"
                      >
                        <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate max-w-[220px]">
                          {s.syllabusPdfName || `${s.code} Syllabus PDF`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCOEditSubjId(s.id);
                          setCOEditModId('1');
                          setShowCOEditor(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-slate-600" />
                        <span>Manage Course Outcomes</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* QUESTION BANK TAB */}
      {activeTab === 'questionBank' && (
        <div className="space-y-4">
          {/* Action and Filter Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 border border-slate-200 rounded-lg shadow-xs min-w-0">
            <div className="flex items-center gap-2 w-full lg:w-auto lg:flex-1 lg:min-w-[200px] border border-slate-200 lg:border-0 rounded-md px-2.5 py-1.5 lg:p-0 bg-slate-50 lg:bg-transparent">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search questions by text, topic, or CO..."
                value={qSearch}
                onChange={(e) => setQSearch(e.target.value)}
                className="w-full min-w-0 text-xs text-slate-800 bg-transparent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 text-xs w-full lg:w-auto min-w-0">
              <select
                value={qSubjectFilter}
                onChange={(e) => setQSubjectFilter(e.target.value)}
                className="w-full lg:w-auto max-w-full min-w-0 px-2.5 py-1.5 border border-slate-200 rounded-md bg-slate-50"
              >
                <option value="">All My Courses</option>
                {assignedSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                ))}
              </select>

              <select
                value={qModuleFilter}
                onChange={(e) => setQModuleFilter(e.target.value)}
                className="w-full lg:w-auto max-w-full min-w-0 px-2.5 py-1.5 border border-slate-200 rounded-md bg-slate-50"
              >
                <option value="">All Modules</option>
                <option value="1">Module 1</option>
                <option value="2">Module 2</option>
                <option value="3">Module 3</option>
                <option value="4">Module 4</option>
                <option value="5">Module 5</option>
              </select>

              <select
                value={qBloomFilter}
                onChange={(e) => setQBloomFilter(e.target.value)}
                className="w-full lg:w-auto max-w-full min-w-0 px-2.5 py-1.5 border border-slate-200 rounded-md bg-slate-50"
              >
                <option value="">All Bloom Levels (L1–L6)</option>
                <option value="L1 - Remember">L1 - Remember</option>
                <option value="L2 - Understand">L2 - Understand</option>
                <option value="L3 - Apply">L3 - Apply</option>
                <option value="L4 - Analyze">L4 - Analyze</option>
                <option value="L5 - Evaluate">L5 - Evaluate</option>
                <option value="L6 - Create">L6 - Create</option>
              </select>

              <button
                onClick={() => setShowCOEditor(true)}
                className="w-full lg:w-auto px-3 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-md font-medium transition-colors text-center cursor-pointer"
              >
                CO Manager
              </button>

              <button
                onClick={handleOpenPdfImportModal}
                disabled={assignedSubjects.length === 0}
                className="w-full lg:w-auto px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-md font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Import from PDF</span>
              </button>

              <button
                onClick={handleOpenAddModal}
                className="w-full sm:col-span-2 lg:w-auto px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Question</span>
              </button>
            </div>
          </div>

          {/* Question Cards List */}
          <div className="space-y-3 min-w-0">
            {filteredQuestions.length === 0 ? (
              <div className="bg-white p-8 border border-slate-200 rounded-lg text-center text-xs text-slate-500">
                No questions found matching your filter criteria. Click "Add Question" to create one.
              </div>
            ) : (
              filteredQuestions.map((q) => {
                const status = q.reviewStatus || 'APPROVED';
                const statusClass =
                  status === 'APPROVED'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : status === 'REVISION_REQUESTED' || status === 'REJECTED'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : status === 'PENDING_HOD_REVIEW'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';
                return (
                  <div key={q.id} className="p-4 bg-white border border-slate-200 rounded-lg shadow-xs space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                        <span className="font-mono font-bold text-indigo-700">{q.subjectCode}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-medium text-slate-700">Module {q.moduleId}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600 break-words">{q.topic}</span>
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${statusClass}`}>
                          {status.replace(/_/g, ' ')}
                        </span>
                        {q.aiValidation && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-mono font-semibold">
                            AI {q.aiValidation.overallScore}/100 · PG {q.aiValidation.pgSuitabilityScore}%
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                        <span className="font-mono font-semibold text-indigo-700">{q.courseOutcome}</span>
                        <span className="font-mono text-slate-600">{q.bloomsLevel}</span>
                        <span className="font-mono font-bold text-slate-900">{q.marks} Marks</span>
                        <button
                          type="button"
                          onClick={() => handleValidateQuestion(q.id)}
                          disabled={validatingQuestionId === q.id}
                          className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          title="Run Hybrid AI Validation & PG Quality Check"
                        >
                          <RefreshCw className={`w-3 h-3 ${validatingQuestionId === q.id ? 'animate-spin' : ''}`} />
                          <span>{validatingQuestionId === q.id ? 'Validating...' : 'Validate AI'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewModalQuestion(q)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          title="Edit, Inspect AI Analysis, Version History & HOD Feedback"
                        >
                          <MessageSquare className="w-3 h-3 text-indigo-600" />
                          <span>Review / v{q.version || 1}</span>
                        </button>
                        <button
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                          title="Delete question"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm font-medium text-slate-900 leading-relaxed break-words">
                      {q.questionText}
                    </p>

                    {q.revisionFeedback && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900">
                        <strong>HOD Feedback:</strong> {q.revisionFeedback}
                      </div>
                    )}

                    <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-700 space-y-1 min-w-0">
                      <div className="font-bold text-slate-900 flex flex-wrap items-center justify-between gap-1">
                        <span>Mandatory Model Answer / Scheme of Valuation:</span>
                        <span className="text-[11px] font-mono text-slate-500">
                          Used in {q.usageCount} generation(s)
                        </span>
                      </div>
                      <p className="whitespace-pre-line break-words leading-relaxed font-sans">{q.solution}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* QUESTION BANK ANALYTICS & DUPLICATE DETECTION TAB */}
      {activeTab === 'analytics' && (
        <QuestionBankAnalyticsPanel
          subjects={assignedSubjects}
          questions={questions}
          defaultSubjectId={assignedSubjects[0]?.id}
          onQuestionsUpdated={loadData}
        />
      )}

      {/* ALTERNATIVE STUDENT ANSWER EVALUATION TAB */}
      {activeTab === 'evaluation' && (
        <AnswerEvaluationPanel
          subjects={assignedSubjects}
          questions={questions}
          onSolutionUpdated={loadData}
        />
      )}

      {/* MY PROFILE & SECURITY TAB */}
      {activeTab === 'profile' && (
        <div className="space-y-6 max-w-4xl">
          {/* Profile Overview Banner */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4 min-w-0">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-400 text-white flex items-center justify-center font-bold text-xl sm:text-2xl shadow-sm shrink-0">
                {currentUser.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 break-words">{currentUser.name}</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5 break-words">
                  {currentUser.designation || 'Assistant Professor'} · Department of MCA, SJBIT
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1 font-mono break-all">
                  <span>Employee ID: <strong>{effectiveEmpId}</strong></span>
                  <span className="hidden sm:inline">·</span>
                  <span>Email: <strong>{currentUser.email}</strong></span>
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right w-full sm:w-auto">
              <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md text-xs font-semibold">
                Status: {currentUser.status || 'Active'}
              </span>
              <p className="text-[11px] text-slate-400 font-mono mt-1">
                Academic Year {currentUser.academicYear || '2025-2026'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Edit Personal & Academic Details */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserCircle className="w-4 h-4 text-indigo-600" />
                  <span>Personal & Contact Information</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update your contact details and cabin location for department records.
                </p>
              </div>

              {profSaveSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{profSaveSuccess}</span>
                </div>
              )}
              {profSaveError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{profSaveError}</span>
                </div>
              )}

              <form onSubmit={handleUpdateProfile} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Designation</label>
                  <input
                    type="text"
                    disabled
                    value={currentUser.designation || 'Asst. Professor'}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-md text-slate-600 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Email Address</label>
                  <input
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-md text-slate-600 font-mono cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    placeholder="+91 98450 XXXXX"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Office / Cabin Location</label>
                  <input
                    type="text"
                    value={profOffice}
                    onChange={(e) => setProfOffice(e.target.value)}
                    placeholder="e.g. MCA Faculty Room #204, 2nd Floor"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Research Interests & Specialization</label>
                  <input
                    type="text"
                    value={profInterests}
                    onChange={(e) => setProfInterests(e.target.value)}
                    placeholder="e.g. Machine Learning, Cloud Systems, IoT"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Academic Bio / Profile Note</label>
                  <textarea
                    rows={3}
                    value={profBio}
                    onChange={(e) => setProfBio(e.target.value)}
                    placeholder="Brief description of teaching background and academic profile..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingProf}
                    className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingProf ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Change Password & Security Card */}
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-indigo-600" />
                    <span>Account Security & Password</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your permanent login password. Keep your credentials secure.
                  </p>
                </div>

                {pwdSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{pwdSuccess}</span>
                  </div>
                )}
                {pwdError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{pwdError}</span>
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Current / Temporary Password
                    </label>
                    <input
                      type="password"
                      value={currPassword}
                      onChange={(e) => setCurrPassword(e.target.value)}
                      placeholder="Enter current password or 6-digit temporary password"
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      New Password (Min 6 Characters)
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter strong new password"
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSavingPwd}
                      className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{isSavingPwd ? 'Updating Password...' : 'Change Password'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Department Affiliation Summary */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
                <h5 className="font-bold text-slate-900 text-xs">Department Academic Association</h5>
                <div className="space-y-1 text-slate-600">
                  <p>• Institution: <strong>SJB Institute of Technology (SJBIT)</strong></p>
                  <p>• Department: <strong>Master of Computer Applications (MCA)</strong></p>
                  <p>• Head of Department: <strong>Dr. Nagamani S</strong></p>
                  <p>• Allocated Subjects: <strong>{assignedSubjects.length} Active Course(s)</strong></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD QUESTION MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-white">Add Question to Bank</h3>
                  <p className="text-xs text-slate-300">
                  Mandatory model solution and Bloom's Revised Taxonomy classification (L1–L6).
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {addError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}
              {addSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{addSuccess}</span>
                </div>
              )}

              {/* Subject & Module */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Subject (Assigned Only) *
                  </label>
                  <select
                    value={selectedSubjForAdd}
                    onChange={(e) => setSelectedSubjForAdd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  >
                    {assignedSubjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Module *
                  </label>
                  <select
                    value={selectedModuleForAdd}
                    onChange={(e) => setSelectedModuleForAdd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  >
                    <option value="1">Module 1</option>
                    <option value="2">Module 2</option>
                    <option value="3">Module 3</option>
                    <option value="4">Module 4</option>
                    <option value="5">Module 5</option>
                  </select>
                </div>
              </div>

              {/* Topic & CO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Topic (Module {selectedModuleForAdd}) *
                    </label>
                    <span className="text-[11px] font-mono text-indigo-700">
                      {availableTopics.length} Topics in Module
                    </span>
                  </div>
                  <select
                    value={selectedTopicForAdd}
                    onChange={(e) => setSelectedTopicForAdd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    {availableTopics.length > 0 ? (
                      <optgroup label={`Official Module ${selectedModuleForAdd} Syllabus Topics`}>
                        {availableTopics.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </optgroup>
                    ) : (
                      <option value="" disabled>No pre-listed topics for Module {selectedModuleForAdd}</option>
                    )}
                    <option value="custom">Other / Custom Topic...</option>
                  </select>

                  {selectedTopicForAdd === 'custom' && (
                    <input
                      type="text"
                      placeholder="Enter custom topic name..."
                      value={customTopicForAdd}
                      onChange={(e) => setCustomTopicForAdd(e.target.value)}
                      className="w-full mt-2 px-3 py-1.5 border border-slate-300 rounded-md text-xs"
                      required
                    />
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Course Outcome (CO) *
                  </label>
                  <select
                    value={selectedCOForAdd}
                    onChange={(e) => setSelectedCOForAdd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                    required
                  >
                    {currentModuleObj?.courseOutcomes && currentModuleObj.courseOutcomes.length > 0 ? (
                      currentModuleObj.courseOutcomes.map((co) => (
                        <option key={co.code} value={co.code}>
                          {co.code} - {co.description}
                        </option>
                      ))
                    ) : (
                      <option value={`CO${selectedModuleForAdd}`}>CO{selectedModuleForAdd} (Module {selectedModuleForAdd})</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Direct List-Down of All Module Syllabus Topics for Easy Inspection & 1-Click Selection */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="text-xs font-bold text-slate-800">
                      Module {selectedModuleForAdd} Syllabus Topics List ({availableTopics.length} Available):
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Click any topic to select
                  </span>
                </div>

                {availableTopics.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                    {availableTopics.map((top, idx) => {
                      const isSelected = selectedTopicForAdd === top;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedTopicForAdd(top);
                            setCustomTopicForAdd('');
                          }}
                          className={`px-2.5 py-1 text-xs rounded-md border text-left flex items-center gap-1.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-700 font-bold shadow-xs'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : 'bg-indigo-500'}`} />
                          <span className="line-clamp-1">{top}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 italic">
                    No predefined topics in database for this module. You can choose "Other / Custom Topic..." above.
                  </p>
                )}
              </div>

              {/* Question Text */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Question Text *
                </label>
                <textarea
                  rows={3}
                  value={questionTextInput}
                  onChange={(e) => setQuestionTextInput(e.target.value)}
                  placeholder="Enter full, unambiguous academic question..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              {/* Bloom Level, Difficulty, Marks */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bloom's Taxonomy Level *
                  </label>
                  <select
                    value={bloomsLevelInput}
                    onChange={(e) => setBloomsLevelInput(e.target.value as BloomsLevel)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                    required
                  >
                    <option value="L1 - Remember">L1 - Remember</option>
                    <option value="L2 - Understand">L2 - Understand</option>
                    <option value="L3 - Apply">L3 - Apply</option>
                    <option value="L4 - Analyze">L4 - Analyze</option>
                    <option value="L5 - Evaluate">L5 - Evaluate</option>
                    <option value="L6 - Create">L6 - Create</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Difficulty *
                  </label>
                  <select
                    value={difficultyInput}
                    onChange={(e) => setDifficultyInput(e.target.value as Difficulty)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                    required
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Marks *
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={25}
                    value={marksInput}
                    onChange={(e) => setMarksInput(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                    required
                  />
                </div>
              </div>

              {/* Mandatory Solution */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">
                    Solution / Model Answer * <span className="text-rose-600 font-bold">(Mandatory)</span>
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Required for Scheme of Valuation
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={solutionInput}
                  onChange={(e) => setSolutionInput(e.target.value)}
                  placeholder="Provide complete step-by-step model answer, derivation, code snippet, or evaluation key..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-xs"
                  required
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-600 rounded-md hover:bg-slate-50 text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md shadow-xs transition-colors text-center"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CO DEFINITION & MANAGEMENT MODAL */}
      {showCOEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-white">Course Outcomes (CO) Manager</h3>
                <p className="text-xs text-slate-300">
                  Update Bloom's revised taxonomy mapping, add new Course Outcomes manually, and customize syllabus alignment.
                </p>
              </div>
              <button onClick={() => setShowCOEditor(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs">
              {coEditSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{coEditSuccess}</span>
                </div>
              )}

              {/* Course Selector */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Assigned Course</label>
                <select
                  value={coEditSubjId}
                  onChange={(e) => setCOEditSubjId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-medium"
                >
                  {assignedSubjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                  ))}
                </select>
              </div>

              {/* Existing Separate Course Outcomes in Course */}
              {(() => {
                const curSubj = assignedSubjects.find((s) => s.id === coEditSubjId) || assignedSubjects[0];
                const allCOs = getSeparateCourseOutcomes(curSubj);

                return (
                  <div className="space-y-2 border border-slate-200 rounded-lg p-3 bg-slate-50">
                    <span className="font-bold text-slate-900 block text-xs">
                      Official Course Outcomes for {curSubj?.code} ({allCOs.length} COs across {curSubj?.modules?.length || 5} Modules):
                    </span>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {allCOs.map((co) => (
                        <div key={co.code} className="p-2.5 bg-white border border-slate-200 rounded-md flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-indigo-700 text-xs">{co.code}</span>
                              <span className="text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded font-mono font-semibold">
                                {co.rbtLevel || 'Understand'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600">{co.description}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCOEditCode(co.code);
                                setCOEditModId(String(co.moduleId || 1));
                                setCOEditDesc(co.description);
                                setCOEditBloom(co.rbtLevel || 'Understand');
                              }}
                              className="p-1 text-slate-400 hover:text-indigo-600 rounded"
                              title="Edit this CO"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCO(curSubj.id, co.moduleId || 1, co.code)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              title="Delete this CO"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Form to Add or Update CO */}
              <form onSubmit={handleSaveCODefinition} className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-3">
                <span className="font-bold text-indigo-950 block text-xs">
                  + Add or Update Course Outcome
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Target Module</label>
                    <select
                      value={coEditModId}
                      onChange={(e) => setCOEditModId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                    >
                      <option value="1">Module 1</option>
                      <option value="2">Module 2</option>
                      <option value="3">Module 3</option>
                      <option value="4">Module 4</option>
                      <option value="5">Module 5</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">CO Code</label>
                    <input
                      type="text"
                      value={coEditCode}
                      onChange={(e) => setCOEditCode(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono bg-white"
                      placeholder="e.g. CO1"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Bloom's Revised Level</label>
                    <select
                      value={coEditBloom}
                      onChange={(e) => setCOEditBloom(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                    >
                      <option value="Remember">L1 - Remember</option>
                      <option value="Understand">L2 - Understand</option>
                      <option value="Apply">L3 - Apply</option>
                      <option value="Analyze">L4 - Analyze</option>
                      <option value="Evaluate">L5 - Evaluate</option>
                      <option value="Create">L6 - Create</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official CO Description</label>
                  <textarea
                    rows={3}
                    value={coEditDesc}
                    onChange={(e) => setCOEditDesc(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white text-xs"
                    placeholder="e.g. Apply object-oriented architectural principles, inheritance hierarchies, and polymorphism in enterprise Java systems..."
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="submit"
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Course Outcome</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* View Syllabus PDF Modal in Faculty Dashboard */}
      <PdfPreviewModal
        isOpen={Boolean(viewingSyllabusPdf)}
        url={viewingSyllabusPdf?.url || ''}
        title={viewingSyllabusPdf?.title || 'Official Syllabus'}
        subtitle={viewingSyllabusPdf ? `Course: ${viewingSyllabusPdf.code} (Uploaded from HOD)` : undefined}
        onClose={() => setViewingSyllabusPdf(null)}
      />

      {/* Question Workflow Review & AI Validation Modal */}
      {reviewModalQuestion && (
        <WorkflowReviewModal
          question={reviewModalQuestion}
          userRole={currentUser.role}
          onClose={() => setReviewModalQuestion(null)}
          onUpdated={(updated) => {
            setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
            setReviewModalQuestion(updated);
            loadData();
          }}
        />
      )}

      {/* IMPORT QUESTION BANK PDF MODAL */}
      {showPdfImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Import Questions from PDF Question Bank</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Upload a subject Question Bank PDF to automatically extract questions, map modules &amp; Bloom&apos;s levels, and add them in bulk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPdfImportModal(false)}
                className="text-slate-400 hover:text-white text-lg cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {pdfImportError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pdfImportError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Target Subject (Assigned Only) *
                  </label>
                  <select
                    value={pdfImportSubjId}
                    onChange={(e) => setPdfImportSubjId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {assignedSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Default Module (if PDF omits module headers)
                  </label>
                  <select
                    value={pdfImportDefaultModule}
                    onChange={(e) => setPdfImportDefaultModule(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="1">Module 1</option>
                    <option value="2">Module 2</option>
                    <option value="3">Module 3</option>
                    <option value="4">Module 4</option>
                    <option value="5">Module 5</option>
                  </select>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-lg space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-slate-800">
                      Upload Question Bank PDF (.pdf or .txt)
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Supports module headings (Module 1..5), numbered questions (1., Q1, 1.a), marks tags ([10M], (5 Marks)), CO/Bloom tags, and Solution/Answer sections.
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="application/pdf,.pdf,.txt,text/plain"
                    onChange={handlePdfFileSelected}
                    className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer max-w-full"
                  />
                </div>

                {pdfImportFileName && (
                  <div className="text-[11px] font-mono text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 rounded flex items-center justify-between gap-2">
                    <span className="truncate">Selected file: {pdfImportFileName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPdfImportFileName('');
                        setPdfImportBase64('');
                      }}
                      className="text-rose-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Or paste raw Question Bank text (optional fallback):
                  </label>
                  <textarea
                    rows={3}
                    value={pdfImportRawText}
                    onChange={(e) => setPdfImportRawText(e.target.value)}
                    placeholder="Module 1&#10;1. Explain KDD architecture with a neat diagram. [10M]&#10;Answer: KDD comprises data selection, cleaning, transformation, mining, and evaluation."
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleExtractPdfQuestions}
                    disabled={isExtractingPdf}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-md flex items-center gap-1.5 cursor-pointer"
                  >
                    {isExtractingPdf ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Extracting Questions...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Extract Questions from PDF</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Extracted Question Candidates Preview & Editor */}
              {extractedPdfCandidates.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Extracted Questions Preview ({extractedPdfCandidates.filter((q) => q.selected).length} / {extractedPdfCandidates.length} selected)
                      </h4>
                      <span className="text-[11px] text-slate-500 font-mono">
                        Extractor: {pdfExtractMethod === 'hybrid_gemini_pdf' ? 'AI Structured PDF Extractor' : 'Deterministic Syllabus PDF Parser'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExtractedPdfCandidates((prev) => prev.map((q) => ({ ...q, selected: true })))
                        }
                        className="px-2.5 py-1 border border-slate-300 rounded text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExtractedPdfCandidates((prev) => prev.map((q) => ({ ...q, selected: false })))
                        }
                        className="px-2.5 py-1 border border-slate-300 rounded text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Deselect All
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 max-h-[38vh] overflow-y-auto pr-1">
                    {extractedPdfCandidates.map((cand, idx) => (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-lg border space-y-2.5 ${
                          cand.selected
                            ? 'bg-white border-indigo-200 shadow-2xs'
                            : 'bg-slate-50 border-slate-200 opacity-65'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="inline-flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cand.selected}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setExtractedPdfCandidates((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, selected: checked } : row))
                                );
                              }}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>Question #{idx + 1}</span>
                          </label>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              value={cand.moduleId}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10) || 1;
                                setExtractedPdfCandidates((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, moduleId: val } : row))
                                );
                              }}
                              className="px-2 py-1 border border-slate-300 rounded bg-slate-50 text-[11px] font-mono"
                            >
                              {[1, 2, 3, 4, 5].map((m) => (
                                <option key={m} value={m}>
                                  Mod {m}
                                </option>
                              ))}
                            </select>
                            <select
                              value={cand.marks}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10) || 10;
                                setExtractedPdfCandidates((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, marks: val } : row))
                                );
                              }}
                              className="px-2 py-1 border border-slate-300 rounded bg-slate-50 text-[11px] font-mono"
                            >
                              <option value={5}>5M</option>
                              <option value={10}>10M</option>
                              <option value={15}>15M</option>
                              <option value={20}>20M</option>
                            </select>
                            <select
                              value={cand.courseOutcome}
                              onChange={(e) => {
                                const val = e.target.value;
                                setExtractedPdfCandidates((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, courseOutcome: val } : row))
                                );
                              }}
                              className="px-2 py-1 border border-slate-300 rounded bg-slate-50 text-[11px] font-mono"
                            >
                              <option value="CO1">CO1</option>
                              <option value="CO2">CO2</option>
                              <option value="CO3">CO3</option>
                              <option value="CO4">CO4</option>
                            </select>
                            <select
                              value={cand.bloomsLevel}
                              onChange={(e) => {
                                const val = e.target.value as BloomsLevel;
                                setExtractedPdfCandidates((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, bloomsLevel: val } : row))
                                );
                              }}
                              className="px-2 py-1 border border-slate-300 rounded bg-slate-50 text-[11px] font-mono"
                            >
                              <option value="L1 - Remember">L1 - Remember</option>
                              <option value="L2 - Understand">L2 - Understand</option>
                              <option value="L3 - Apply">L3 - Apply</option>
                              <option value="L4 - Analyze">L4 - Analyze</option>
                              <option value="L5 - Evaluate">L5 - Evaluate</option>
                              <option value="L6 - Create">L6 - Create</option>
                            </select>
                            <select
                              value={cand.difficulty}
                              onChange={(e) => {
                                const val = e.target.value as Difficulty;
                                setExtractedPdfCandidates((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, difficulty: val } : row))
                                );
                              }}
                              className="px-2 py-1 border border-slate-300 rounded bg-slate-50 text-[11px] font-mono"
                            >
                              <option value="Easy">Easy</option>
                              <option value="Medium">Medium</option>
                              <option value="Hard">Hard</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          <input
                            type="text"
                            value={cand.topic}
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtractedPdfCandidates((prev) =>
                                prev.map((row, rIdx) => (rIdx === idx ? { ...row, topic: val } : row))
                              );
                            }}
                            placeholder="Syllabus Topic..."
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-[11px] font-medium bg-slate-50"
                          />
                          <textarea
                            rows={2}
                            value={cand.questionText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtractedPdfCandidates((prev) =>
                                prev.map((row, rIdx) => (rIdx === idx ? { ...row, questionText: val } : row))
                              );
                            }}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs text-slate-900"
                          />
                          <textarea
                            rows={2}
                            value={cand.solution}
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtractedPdfCandidates((prev) =>
                                prev.map((row, rIdx) => (rIdx === idx ? { ...row, solution: val } : row))
                              );
                            }}
                            placeholder="Model Solution (mandatory)..."
                            className="w-full px-2.5 py-1.5 border border-emerald-200 bg-emerald-50/30 rounded text-[11px] text-slate-800"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={() => setShowPdfImportModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-white font-semibold cursor-pointer"
              >
                Cancel
              </button>

              {extractedPdfCandidates.length > 0 && (
                <button
                  type="button"
                  disabled={isImportingPdf || extractedPdfCandidates.filter((q) => q.selected).length === 0}
                  onClick={handleBulkImportExtractedQuestions}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-md shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isImportingPdf
                      ? 'Importing into Question Bank...'
                      : `Add ${extractedPdfCandidates.filter((q) => q.selected).length} Questions to Question Bank`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-App Toast Message */}
      {toastMsg && (
        <div className="fixed bottom-4 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
