/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User, Subject, QuestionBankItem, StudentAnswerEvaluation } from '../../types/index.ts';
import {
  GraduationCap,
  BookOpen,
  Layers,
  Search,
  CheckCircle2,
  FileQuestion,
  HelpCircle,
  Award,
  Sparkles,
  ShieldCheck,
  FileText,
  ExternalLink,
  Lock,
  X,
  Tag,
  Clock,
  UserCheck,
  Download,
  Edit3,
  Save,
  Phone,
  Mail,
  Key,
  RefreshCw,
  AlertCircle,
  Check,
  Eye,
} from 'lucide-react';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { PdfPreviewModal } from '../common/PdfPreviewModal.tsx';
import { getSeparateCourseOutcomes, resolvePreviewPdfUrl } from '../../utils/syllabusUtils.ts';

interface Props {
  currentUser: User;
  onUpdateCurrentUser?: (user: User) => void;
}

export const StudentDashboard: React.FC<Props> = ({ currentUser, onUpdateCurrentUser }) => {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<'ALL' | 'COMMON' | 'SPECIALIZATION'>('ALL');
  const [commonSubjects, setCommonSubjects] = useState<Subject[]>([]);
  const [specializationSubjects, setSpecializationSubjects] = useState<Subject[]>([]);
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [studentEvaluations, setStudentEvaluations] = useState<StudentAnswerEvaluation[]>([]);
  const [mainPortalView, setMainPortalView] = useState<'courses' | 'evaluations'>('courses');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [contentTab, setContentTab] = useState<'syllabus' | 'questions'>('syllabus');
  const [viewingSyllabusSubj, setViewingSyllabusSubj] = useState<Subject | null>(null);
  const [previewingPdf, setPreviewingPdf] = useState<{ url: string; title: string; subtitle: string } | null>(null);
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [accessError, setAccessError] = useState<string>('');

  // Practice Question Solution Viewer & Student Answer Submission to Subject Teacher
  const [expandedSolutionIds, setExpandedSolutionIds] = useState<Record<string, boolean>>({});
  const [answeringQuestionId, setAnsweringQuestionId] = useState<string | null>(null);
  const [studentAnswerDrafts, setStudentAnswerDrafts] = useState<Record<string, string>>({});
  const [submittingAnswerId, setSubmittingAnswerId] = useState<string | null>(null);
  const [answerSubmitFeedback, setAnswerSubmitFeedback] = useState<
    Record<string, { type: 'success' | 'error'; message: string }>
  >({});

  // Edit Profile State
  const [showEditProfileModal, setShowEditProfileModal] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>(currentUser.name || '');
  const [editUsn, setEditUsn] = useState<string>(currentUser.usn || '');
  const [editEmail, setEditEmail] = useState<string>(currentUser.email || '');
  const [editPhone, setEditPhone] = useState<string>(currentUser.phone || '');
  const [editSemester, setEditSemester] = useState<number>(currentUser.semester || 1);
  const [editSpecialization, setEditSpecialization] = useState<string>(currentUser.specialization || 'AI & ML');
  const [editAcademicYear, setEditAcademicYear] = useState<string>(currentUser.academicYear || '2026-2027');
  const [editAdmissionYear, setEditAdmissionYear] = useState<string>(currentUser.admissionYear || '2025');
  const [editNewPassword, setEditNewPassword] = useState<string>('');
  const [editProfileError, setEditProfileError] = useState<string>('');
  const [editProfileSuccess, setEditProfileSuccess] = useState<string>('');
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  const handleOpenEditProfile = () => {
    setEditName(currentUser.name || '');
    setEditUsn(currentUser.usn || '');
    setEditEmail(currentUser.email || '');
    setEditPhone(currentUser.phone || '');
    setEditSemester(currentUser.semester || 1);
    setEditSpecialization(currentUser.specialization || 'AI & ML');
    setEditAcademicYear(currentUser.academicYear || '2026-2027');
    setEditAdmissionYear(currentUser.admissionYear || '2025');
    setEditNewPassword('');
    setEditProfileError('');
    setEditProfileSuccess('');
    setShowEditProfileModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditProfileError('');
    setEditProfileSuccess('');
    setIsSavingProfile(true);

    try {
      const payload: any = {
        name: editName.trim(),
        usn: editUsn.trim().toUpperCase(),
        email: editEmail.trim().toLowerCase(),
        phone: editPhone.trim(),
        semester: editSemester,
        specialization: editSpecialization,
        academicYear: editAcademicYear.trim(),
        admissionYear: editAdmissionYear.trim(),
      };
      if (editNewPassword.trim()) {
        payload.password = editNewPassword.trim();
      }

      const res = await fetch(`/api/students/${currentUser.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setEditProfileError(data.error || 'Failed to update profile.');
        setIsSavingProfile(false);
        return;
      }

      const updatedUser: User = data.student || data.user;
      setEditProfileSuccess('Profile updated successfully! All academic records synchronized.');
      if (onUpdateCurrentUser) {
        onUpdateCurrentUser(updatedUser);
      }
      setTimeout(() => {
        setShowEditProfileModal(false);
        setEditProfileSuccess('');
      }, 1200);

      // Re-load enrolled courses for new semester / specialization
      loadData();
    } catch (err: any) {
      setEditProfileError(err.message || 'Network error updating profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSendAnswerToTeacher = async (q: QuestionBankItem) => {
    const draft = (studentAnswerDrafts[q.id] || '').trim();
    if (draft.length < 10) {
      setAnswerSubmitFeedback((prev) => ({
        ...prev,
        [q.id]: {
          type: 'error',
          message: 'Please write at least 10 characters in your answer before sending to your teacher.',
        },
      }));
      return;
    }

    setSubmittingAnswerId(q.id);
    setAnswerSubmitFeedback((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });

    try {
      const res = await fetch('/api/student/evaluations/submit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: q.subjectId,
          questionId: q.id,
          studentAnswer: draft,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAnswerSubmitFeedback((prev) => ({
          ...prev,
          [q.id]: { type: 'error', message: data.error || 'Failed to send answer to teacher.' },
        }));
      } else {
        if (data.submission) {
          setStudentEvaluations((prev) => [data.submission, ...prev]);
        }
        setStudentAnswerDrafts((prev) => ({ ...prev, [q.id]: '' }));
        setAnswerSubmitFeedback((prev) => ({
          ...prev,
          [q.id]: {
            type: 'success',
            message:
              data.message ||
              `Answer sent to ${selectedSubject?.assignedFacultyName || 'your subject teacher'} for review.`,
          },
        }));
      }
    } catch (err: any) {
      setAnswerSubmitFeedback((prev) => ({
        ...prev,
        [q.id]: { type: 'error', message: err.message || 'Network error sending answer.' },
      }));
    } finally {
      setSubmittingAnswerId(null);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setAccessError('');
    try {
      // Fetch authorized subjects strictly filtered by backend for student's specialization
      const [subjRes, qRes, evalRes] = await Promise.all([
        fetch(`/api/student/subjects?studentId=${currentUser.id}`, { credentials: 'include' }),
        fetch(`/api/questions`, { credentials: 'include' }),
        fetch(`/api/evaluations`, { credentials: 'include' }),
      ]);

      if (!subjRes.ok) {
        const errData = await subjRes.json();
        setAccessError(errData.error || 'Failed to retrieve enrolled courses.');
        setIsLoading(false);
        return;
      }

      const [subjData, qData, evalData] = await Promise.all([
        subjRes.json(),
        qRes.ok ? qRes.json() : [],
        evalRes.ok ? evalRes.json() : [],
      ]);

      const commonList: Subject[] = subjData.commonSubjects || [];
      const specList: Subject[] = subjData.specializationSubjects || [];
      const combined: Subject[] = subjData.allSubjects || [...commonList, ...specList];
      const allowedSubjectIds = new Set(combined.map((s) => s.id));
      const scopedQuestions = Array.isArray(qData)
        ? qData.filter((q: QuestionBankItem) => allowedSubjectIds.has(q.subjectId))
        : [];

      setCommonSubjects(commonList);
      setSpecializationSubjects(specList);
      setAllSubjects(combined);
      setQuestions(scopedQuestions);
      setStudentEvaluations(
        Array.isArray(evalData)
          ? evalData.filter((ev: StudentAnswerEvaluation) => allowedSubjectIds.has(ev.subjectId))
          : []
      );

      if (combined.length > 0) {
        // Keep current selected subject if still valid, otherwise pick first
        setSelectedSubjectId((prev) => (combined.some((s) => s.id === prev) ? prev : combined[0].id));
      } else {
        setSelectedSubjectId('');
      }
    } catch (err: any) {
      console.error('Failed to load student portal data:', err);
      setAccessError(err.message || 'Network error loading courses.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleFocusSync = () => {
      if (document.visibilityState === 'visible') {
        loadData();
      }
    };
    window.addEventListener('focus', handleFocusSync);
    document.addEventListener('visibilitychange', handleFocusSync);
    return () => {
      window.removeEventListener('focus', handleFocusSync);
      document.removeEventListener('visibilitychange', handleFocusSync);
    };
  }, [currentUser]);

  const selectedSubject = allSubjects.find((s) => s.id === selectedSubjectId);
  const selectedSubjectCOs = getSeparateCourseOutcomes(selectedSubject);

  // Questions for currently selected subject
  const subjectQuestions = questions.filter((q) => {
    if (q.subjectId !== selectedSubjectId) return false;
    if (selectedModuleFilter && q.moduleId !== parseInt(selectedModuleFilter, 10)) return false;
    if (searchQuery) {
      const qText = searchQuery.toLowerCase();
      return (
        q.questionText.toLowerCase().includes(qText) ||
        q.topic.toLowerCase().includes(qText) ||
        q.courseOutcome.toLowerCase().includes(qText)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      {/* Student Profile Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 w-full min-w-0 overflow-hidden">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
              Student Academic Portal
            </span>
            <span className="px-2 py-0.5 text-[10px] font-bold font-mono uppercase tracking-wider bg-emerald-50 text-emerald-700 rounded border border-emerald-200">
              Active Enrolled
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight break-words">
            {currentUser.name}
          </h2>
          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-0.5 min-w-0">
            <span>USN: <strong className="text-slate-900 font-mono">{currentUser.usn}</strong></span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span>Program: <strong>{currentUser.program || 'MCA'}</strong></span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span>Semester: <strong className="text-slate-900 font-mono">Sem {currentUser.semester}</strong></span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span>Academic Year: <strong className="text-slate-900 font-mono">{currentUser.academicYear}</strong></span>
            <span className="inline-flex flex-wrap items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded font-semibold max-w-full break-words">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>Specialization: <strong>{currentUser.specialization || 'Common Core'}</strong></span>
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto shrink-0 min-w-0">
          <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200 w-full sm:w-auto min-w-0">
            <div className="text-left sm:text-right min-w-0">
              <span className="text-[11px] text-slate-500 block uppercase font-medium">Enrolled Courses</span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900">
                {allSubjects.length} Courses
              </span>
            </div>
            <div className="h-8 w-px bg-slate-200 shrink-0"></div>
            <div className="text-left text-[11px] font-mono text-slate-600 space-y-0.5 shrink-0">
              <div><strong className="text-emerald-700">{commonSubjects.length}</strong> Common</div>
              <div><strong className="text-indigo-700">{specializationSubjects.length}</strong> Specialization</div>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="w-full sm:w-auto px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            title="Sync latest syllabus and question updates from HOD & Faculty"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Syllabus</span>
          </button>

          <button
            type="button"
            onClick={handleOpenEditProfile}
            className="w-full sm:w-auto px-3.5 py-2.5 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            title="Edit your Student Profile"
          >
            <Edit3 className="w-3.5 h-3.5 shrink-0" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {accessError && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{accessError}</span>
        </div>
      )}

      {/* Primary Portal Mode Switcher: Courses vs Approved Evaluated Answers */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setMainPortalView('courses')}
            className={`px-3.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mainPortalView === 'courses'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Courses, Syllabus & Practice Bank</span>
          </button>
          <button
            type="button"
            onClick={() => setMainPortalView('evaluations')}
            className={`px-3.5 py-2 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mainPortalView === 'evaluations'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span>My Evaluated Answers ({studentEvaluations.length})</span>
          </button>
        </div>

        <span className="text-[11px] font-mono text-slate-500 px-2">
          Examination Question Papers remain confidentially restricted to authorized faculty/HOD
        </span>
      </div>

      {/* Filter Tabs (Courses Mode) */}
      {mainPortalView === 'courses' && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2 w-full min-w-0">
          <HorizontalScrollNav
            activeKey={activeCategoryFilter}
            ariaLabel="Course category filter"
            className="bg-slate-100 rounded-lg p-1 text-xs w-full sm:w-auto max-w-full"
            trackClassName="gap-1"
          >
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('ALL')}
              data-nav-active={activeCategoryFilter === 'ALL' ? 'true' : undefined}
              aria-selected={activeCategoryFilter === 'ALL'}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 font-semibold rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                activeCategoryFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Courses ({allSubjects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('COMMON')}
              data-nav-active={activeCategoryFilter === 'COMMON' ? 'true' : undefined}
              aria-selected={activeCategoryFilter === 'COMMON'}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 font-semibold rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                activeCategoryFilter === 'COMMON'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Common Core ({commonSubjects.length})
            </button>
            {currentUser.specialization && (
              <button
                type="button"
                onClick={() => setActiveCategoryFilter('SPECIALIZATION')}
                data-nav-active={activeCategoryFilter === 'SPECIALIZATION' ? 'true' : undefined}
                aria-selected={activeCategoryFilter === 'SPECIALIZATION'}
                className={`shrink-0 whitespace-nowrap px-3 py-1.5 font-semibold rounded-md transition-all cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                  activeCategoryFilter === 'SPECIALIZATION'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {currentUser.specialization} Track ({specializationSubjects.length})
              </button>
            )}
          </HorizontalScrollNav>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Strict Specialization Isolation Active</span>
          </div>
        </div>
      )}

      {/* APPROVED ANSWER EVALUATIONS VIEW */}
      {mainPortalView === 'evaluations' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-indigo-600" />
                <span>Faculty-Approved Answer Evaluations</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing only final evaluations verified and approved by your course faculty, including credit for valid alternative approaches.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">
              {studentEvaluations.length} Released Result(s)
            </span>
          </div>

          {studentEvaluations.length === 0 ? (
            <div className="p-8 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 space-y-1">
              <Award className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No submitted or evaluated answers yet</p>
              <p>Submit your own answer on any practice question to send it to your subject teacher.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {studentEvaluations.map((ev) => {
                const isPending = ev.status === 'PENDING_FACULTY_REVIEW';
                const isRejected = ev.status === 'REJECTED';
                return (
                  <div key={ev.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/60 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {ev.subjectCode}
                        </span>
                        {isPending ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold border border-amber-200">
                            Pending Teacher Review · {ev.targetFacultyName || 'Subject Faculty'}
                          </span>
                        ) : isRejected ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-semibold border border-rose-200">
                            Rejected by Teacher
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-mono font-bold">
                            Final Marks: {ev.facultyApprovedMarks ?? ev.aiRecommendedMarks} / {ev.maxMarks}
                          </span>
                        )}
                        {!isPending && !isRejected && ev.solutionUpdatedToQuestion && (
                          <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 font-semibold border border-indigo-200">
                            Accepted &amp; Updated on Question
                          </span>
                        )}
                        {!isPending && !isRejected && ev.isAlternativeValidApproach && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold border border-amber-200">
                            Valid Alternative Method Credited
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {isPending
                          ? `Sent ${new Date(ev.createdAt).toLocaleString()}`
                          : `${isRejected ? 'Reviewed' : 'Approved'} by ${ev.reviewedByFacultyName || 'Course Faculty'} on ${ev.reviewedAt}`}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] font-bold text-slate-700 uppercase">Question:</span>
                      <p className="text-slate-900 font-medium mt-0.5">{ev.questionText}</p>
                    </div>

                    <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                      <span className="text-[11px] font-bold text-slate-700 block mb-0.5">Your Submitted Answer:</span>
                      <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{ev.studentAnswer}</p>
                    </div>

                    {!isPending && (
                      <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1.5">
                        <div className="font-bold text-slate-800 text-[11px]">Evaluation Explanation &amp; Conceptual Feedback:</div>
                        <p className="text-slate-700 leading-relaxed">{ev.aiExplanation}</p>
                        {ev.facultyComments && (
                          <p className="text-indigo-900 bg-indigo-50/70 p-2 rounded border border-indigo-100 mt-1.5">
                            <strong>Faculty Note:</strong> {ev.facultyComments}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-3 pt-1 text-[11px]">
                          {ev.matchedConcepts.length > 0 && (
                            <span className="text-emerald-800">
                              <strong>Matched Concepts:</strong> {ev.matchedConcepts.join(', ')}
                            </span>
                          )}
                          {ev.missingConcepts.length > 0 && (
                            <span className="text-rose-700">
                              <strong>Areas to Improve:</strong> {ev.missingConcepts.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          SECTION 1: COMMON SUBJECTS (Visible to all students in this semester)
      ========================================================================= */}
      {mainPortalView === 'courses' && (activeCategoryFilter === 'ALL' || activeCategoryFilter === 'COMMON') && (
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
              <h3 className="text-sm font-bold text-slate-900">
                Common Subjects · Semester {currentUser.semester}
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                {commonSubjects.length} Core Courses
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              Mandatory core curriculum for all MCA Semester {currentUser.semester} students
            </span>
          </div>

          {commonSubjects.length === 0 ? (
            <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500 space-y-1">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No common subjects scheduled</p>
              <p>There are no common subjects assigned for Semester {currentUser.semester}.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
              {commonSubjects.map((s) => {
                const isSelected = selectedSubjectId === s.id;
                return (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedSubjectId(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSubjectId(s.id);
                      }
                    }}
                    className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between cursor-pointer min-w-0 overflow-hidden ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/70 shadow-xs'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded border border-emerald-200">
                          {s.code}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {s.credits} Credits
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug break-words">{s.name}</h4>
                      <p className="text-xs text-slate-500 mt-1 break-words">
                        Faculty: <strong className="text-slate-700">{s.assignedFacultyName || 'Department Faculty'}</strong>
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200/80 mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
                      <span>{s.modules.length} Modules</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingSyllabusSubj(s);
                        }}
                        className="px-2 py-0.5 rounded font-sans font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-1 transition-colors cursor-pointer"
                        title="View Full Course Syllabus"
                      >
                        <BookOpen className="w-3 h-3 text-emerald-700" />
                        <span>Syllabus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          SECTION 2: MY SPECIALIZATION SUBJECTS (Only for student's chosen track)
      ========================================================================= */}
      {mainPortalView === 'courses' && (activeCategoryFilter === 'ALL' || activeCategoryFilter === 'SPECIALIZATION') && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
              <h3 className="text-sm font-bold text-slate-900">
                My Specialization Subjects · {currentUser.specialization || 'Not Selected'}
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                {specializationSubjects.length} Specialization Courses
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              Only accessible to students enrolled in {currentUser.specialization || 'this specialization track'}
            </span>
          </div>

          {!currentUser.specialization ? (
            <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500 space-y-1">
              <GraduationCap className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No Specialization Assigned</p>
              <p>You are currently enrolled in the Common core curriculum for Semester {currentUser.semester}. Specialization electives start in Semester 3.</p>
            </div>
          ) : specializationSubjects.length === 0 ? (
            <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500 space-y-1">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">No Specialization Courses Found</p>
              <p>No subjects are currently configured for {currentUser.specialization} in Semester {currentUser.semester}.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
              {specializationSubjects.map((s) => {
                const isSelected = selectedSubjectId === s.id;
                return (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedSubjectId(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSubjectId(s.id);
                      }
                    }}
                    className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between cursor-pointer min-w-0 overflow-hidden ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/70 shadow-xs'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {s.code}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 break-words max-w-full">
                          {s.specialization} Track
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug break-words">{s.name}</h4>
                      <p className="text-xs text-slate-500 mt-1 break-words">
                        Faculty: <strong className="text-slate-700">{s.assignedFacultyName || 'Department Faculty'}</strong>
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200/80 mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
                      <span>{s.modules.length} Modules</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingSyllabusSubj(s);
                        }}
                        className="px-2 py-0.5 rounded font-sans font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 flex items-center gap-1 transition-colors cursor-pointer"
                        title="View Full Course Syllabus"
                      >
                        <BookOpen className="w-3 h-3 text-indigo-600" />
                        <span>Syllabus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Selected Course Learning Resources & Syllabus */}
      {mainPortalView === 'courses' && selectedSubject && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs space-y-5 w-full min-w-0 overflow-hidden">
          {/* Course Header Banner */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-200 pb-4 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold text-indigo-700 uppercase bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {selectedSubject.code}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border break-words ${
                  selectedSubject.subjectType === 'COMMON' || selectedSubject.category === 'Essential / Common'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                }`}>
                  {selectedSubject.subjectType === 'COMMON' || selectedSubject.category === 'Essential / Common'
                    ? 'Common Core'
                    : `${selectedSubject.specialization} Specialization`}
                </span>
                {selectedSubject.syllabusPdfUrl && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                    <FileText className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>Official Syllabus Document Available</span>
                  </span>
                )}
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-1 break-words">
                {selectedSubject.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 break-words">
                Instructor: <strong className="text-slate-800">{selectedSubject.assignedFacultyName || 'Department Faculty'}</strong> · Credits: <strong className="text-slate-800">{selectedSubject.credits}</strong> · Semester {selectedSubject.semester}
                {selectedSubject.syllabusUploadedAt && ` · Syllabus Updated: ${selectedSubject.syllabusUploadedAt}`}
              </p>
            </div>

            {/* Quick action buttons */}
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setViewingSyllabusSubj(selectedSubject)}
                className="w-full sm:w-auto px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>Open Full Syllabus</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewingPdf({
                    url: resolvePreviewPdfUrl(selectedSubject.syllabusPdfUrl),
                    title: selectedSubject.syllabusPdfName || `${selectedSubject.code}_Official_Syllabus.pdf`,
                    subtitle: `${selectedSubject.code} · ${selectedSubject.name}`,
                  })
                }
                className="w-full sm:w-auto px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold rounded-md border border-amber-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="truncate max-w-[180px]">
                  {selectedSubject.syllabusPdfName || `${selectedSubject.code} Syllabus PDF`}
                </span>
              </button>
              {selectedSubject.syllabusPdfUrl && !selectedSubject.syllabusPdfUrl.startsWith('data:') && (
                <a
                  href={selectedSubject.syllabusPdfUrl}
                  download={selectedSubject.syllabusPdfName || `${selectedSubject.code}_Official_Syllabus.pdf`}
                  className="w-full sm:w-auto px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-md border border-slate-300 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span>Download PDF</span>
                </a>
              )}
            </div>
          </div>

          {/* Tab Navigation: Course Syllabus vs Practice Questions */}
          <HorizontalScrollNav
            activeKey={contentTab}
            ariaLabel="Course learning content tabs"
            className="border-b border-slate-200 w-full max-w-full text-xs font-semibold"
            trackClassName="gap-4"
          >
            <button
              type="button"
              onClick={() => setContentTab('syllabus')}
              data-nav-active={contentTab === 'syllabus' ? 'true' : undefined}
              aria-selected={contentTab === 'syllabus'}
              className={`shrink-0 whitespace-nowrap pb-2.5 border-b-2 flex items-center gap-2 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset rounded-t ${
                contentTab === 'syllabus'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Official Course Syllabus & Modules ({selectedSubject.modules.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setContentTab('questions')}
              data-nav-active={contentTab === 'questions' ? 'true' : undefined}
              aria-selected={contentTab === 'questions'}
              className={`shrink-0 whitespace-nowrap pb-2.5 border-b-2 flex items-center gap-2 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset rounded-t ${
                contentTab === 'questions'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <FileQuestion className="w-4 h-4 shrink-0" />
              <span>Practice & Learning Questions ({subjectQuestions.length})</span>
            </button>
          </HorizontalScrollNav>

          {/* TAB 1: FULL COURSE SYLLABUS & MODULES */}
          {contentTab === 'syllabus' && (
            <div className="space-y-5 animate-in fade-in duration-150 min-w-0">
              {/* Raw Pasted / Detailed Syllabus if available */}
              {selectedSubject.rawPastedSyllabus && (
                <div className="p-3 sm:p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Detailed Syllabus Text</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      Approved Syllabus Format
                    </span>
                  </div>
                  <pre className="p-3 bg-white border border-slate-200 rounded-md font-mono text-slate-800 text-[11px] whitespace-pre-wrap break-words max-h-48 overflow-y-auto overflow-x-auto max-w-full leading-relaxed">
                    {selectedSubject.rawPastedSyllabus}
                  </pre>
                </div>
              )}

              {/* Group 1: Curriculum Modules Breakdown (Modules 1–5) */}
              <div className="space-y-4 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Curriculum Modules ({selectedSubject.modules.length} Modules)</span>
                  </h4>
                  <span className="text-xs text-slate-500 font-mono">
                    Total: {selectedSubject.modules.length} Modules
                  </span>
                </div>

                <div className="space-y-3">
                  {selectedSubject.modules.map((mod) => (
                    <div
                      key={mod.moduleNumber}
                      className="p-3.5 sm:p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-3 hover:bg-slate-50/90 transition-all min-w-0 overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-6 h-6 rounded-md bg-indigo-600 text-white font-mono font-bold flex items-center justify-center text-xs shrink-0">
                            {mod.moduleNumber}
                          </span>
                          <h5 className="font-bold text-slate-900 text-sm break-words min-w-0">
                            Module {mod.moduleNumber}: {mod.title}
                          </h5>
                        </div>
                        {mod.plannedHours && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 shrink-0">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {mod.plannedHours} Hours
                          </span>
                        )}
                      </div>

                      {/* Official Topics */}
                      {mod.officialTopics && mod.officialTopics.length > 0 && (
                        <div className="space-y-1.5 min-w-0">
                          <span className="font-semibold text-slate-700 text-[11px] block">
                            Key Topics & Concepts:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {mod.officialTopics.map((topic, tIdx) => (
                              <span
                                key={tIdx}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded-md text-[11px] font-medium text-slate-800 shadow-2xs max-w-full break-words whitespace-normal"
                              >
                                <Tag className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                                <span className="break-words">{topic}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Group 2: Separate Course Outcomes Group (CO1–CO4) */}
              {selectedSubjectCOs.length > 0 && (
                <div className="p-4 sm:p-5 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 text-indigo-700 shrink-0" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                        Course Outcomes (COs) — Separate Outcomes Group
                      </h4>
                    </div>
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200 shrink-0">
                      {selectedSubjectCOs.length} Official COs ({selectedSubject.modules.length} Modules)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
                    {selectedSubjectCOs.map((co) => (
                      <div
                        key={co.code}
                        className="p-3 bg-white rounded-lg border border-indigo-100 shadow-2xs flex items-start gap-2.5 text-xs min-w-0"
                      >
                        <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-[11px] shrink-0 border border-indigo-200">
                          {co.code}
                        </span>
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="text-slate-800 break-words leading-relaxed font-medium">
                            {co.description}
                          </p>
                          <span className="inline-block font-mono text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 font-semibold">
                            RBT: {co.rbtLevel}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRACTICE QUESTIONS */}
          {contentTab === 'questions' && (
            <div className="space-y-4 animate-in fade-in duration-150 min-w-0">
              {/* Module Filter and Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200 min-w-0">
                <div className="flex items-center gap-2 w-full sm:flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Search practice questions by keyword, topic, or CO..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full min-w-0 bg-white px-3 py-1.5 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
                  <span className="text-slate-500 shrink-0">Filter:</span>
                  <select
                    value={selectedModuleFilter}
                    onChange={(e) => setSelectedModuleFilter(e.target.value)}
                    className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                  >
                    <option value="">All Modules</option>
                    {selectedSubject.modules.map((m) => (
                      <option key={m.moduleNumber} value={m.moduleNumber.toString()}>
                        Module {m.moduleNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Question List for Preparation */}
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Authorized Practice Questions ({subjectQuestions.length})
                  </h4>
                </div>

                {subjectQuestions.length === 0 ? (
                  <div className="p-8 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs text-slate-500 space-y-1">
                    <FileQuestion className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="font-semibold text-slate-700">No practice questions found</p>
                    <p>No questions match the current module or search filter.</p>
                  </div>
                ) : (
                  subjectQuestions.map((q, idx) => {
                    const showSolution = Boolean(expandedSolutionIds[q.id]);
                    const isAnswering = answeringQuestionId === q.id;
                    const draft = studentAnswerDrafts[q.id] || '';
                    const feedback = answerSubmitFeedback[q.id];
                    return (
                      <div key={q.id} className="p-3.5 sm:p-4 bg-slate-50/70 border border-slate-200 rounded-lg text-xs space-y-2.5 min-w-0 overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 text-[11px]">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                            <span className="font-bold text-slate-900 font-mono">Q{idx + 1}.</span>
                            <span>Module {q.moduleId}</span>
                            <span>·</span>
                            <span className="font-medium text-slate-700 break-words">{q.topic}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-mono shrink-0">
                            <span className="text-indigo-700 font-semibold">{q.courseOutcome}</span>
                            <span>{q.bloomsLevel}</span>
                            <span className="font-bold text-slate-900">{q.marks} Marks</span>
                          </div>
                        </div>

                        <p className="text-sm font-medium text-slate-900 leading-relaxed pt-0.5 break-words">
                          {q.questionText}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSolutionIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                            }
                            className="px-3 py-1.5 rounded-md bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                            <span>{showSolution ? 'Hide Model Solution' : 'View Model Solution'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setAnsweringQuestionId((prev) => (prev === q.id ? null : q.id))
                            }
                            className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isAnswering ? 'Close Answer Box' : 'Write & Send My Answer'}
                            </span>
                          </button>
                        </div>

                        {showSolution && (
                          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-1">
                            <div className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span>Official Model Solution</span>
                            </div>
                            <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                              {q.solution || 'Model solution has not been added yet.'}
                            </p>
                          </div>
                        )}

                        {isAnswering && (
                          <div className="p-3.5 bg-white border border-indigo-200 rounded-lg space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-indigo-950">
                                Submit Your Own Answer to Subject Teacher
                              </span>
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-medium">
                                Recipient: {selectedSubject.assignedFacultyName || 'Subject Faculty'}
                              </span>
                            </div>

                            <textarea
                              rows={4}
                              value={draft}
                              onChange={(e) =>
                                setStudentAnswerDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value,
                                }))
                              }
                              placeholder="Write your own conceptual or algorithmic answer here to send to your subject teacher for evaluation..."
                              className="w-full p-2.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                            />

                            {feedback && (
                              <div
                                className={`p-2.5 rounded-md text-xs flex items-center gap-2 ${
                                  feedback.type === 'success'
                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                    : 'bg-rose-50 border border-rose-200 text-rose-700'
                                }`}
                              >
                                {feedback.type === 'success' ? (
                                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                                ) : (
                                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                                )}
                                <span>{feedback.message}</span>
                              </div>
                            )}

                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setAnsweringQuestionId(null)}
                                className="px-3 py-1.5 border border-slate-300 rounded-md text-slate-600 hover:bg-slate-50 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={submittingAnswerId === q.id}
                                onClick={() => handleSendAnswerToTeacher(q)}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-md flex items-center gap-1.5 cursor-pointer"
                              >
                                {submittingAnswerId === q.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>
                                  {submittingAnswerId === q.id
                                    ? 'Sending...'
                                    : `Send to ${selectedSubject.assignedFacultyName || 'Subject Teacher'}`}
                                </span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* FULL SYLLABUS MODAL */}
      {viewingSyllabusSubj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-white text-sm sm:text-base truncate">
                    Course Syllabus: {viewingSyllabusSubj.code} – {viewingSyllabusSubj.name}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Semester {viewingSyllabusSubj.semester} · {viewingSyllabusSubj.credits} Credits · {viewingSyllabusSubj.subjectType || 'Common Core'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingSyllabusSubj(null)}
                className="text-slate-400 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs">
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-indigo-950 block text-sm">{viewingSyllabusSubj.name}</span>
                  <p className="text-indigo-800 text-xs mt-0.5">
                    Faculty In-charge: <strong>{viewingSyllabusSubj.assignedFacultyName || 'Department Faculty'}</strong>
                    {viewingSyllabusSubj.syllabusUploadedAt && ` · Verified: ${viewingSyllabusSubj.syllabusUploadedAt}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewingPdf({
                        url: resolvePreviewPdfUrl(viewingSyllabusSubj.syllabusPdfUrl),
                        title: viewingSyllabusSubj.syllabusPdfName || `${viewingSyllabusSubj.code}_Syllabus.pdf`,
                        subtitle: `${viewingSyllabusSubj.code} · ${viewingSyllabusSubj.name}`,
                      })
                    }
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[200px]">
                      {viewingSyllabusSubj.syllabusPdfName || `${viewingSyllabusSubj.code}_Syllabus.pdf`}
                    </span>
                  </button>
                  {viewingSyllabusSubj.syllabusPdfUrl && !viewingSyllabusSubj.syllabusPdfUrl.startsWith('data:') && (
                    <a
                      href={viewingSyllabusSubj.syllabusPdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold rounded-md flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open in Tab</span>
                    </a>
                  )}
                  {viewingSyllabusSubj.syllabusPdfUrl && !viewingSyllabusSubj.syllabusPdfUrl.startsWith('data:') && (
                    <a
                      href={viewingSyllabusSubj.syllabusPdfUrl}
                      download={viewingSyllabusSubj.syllabusPdfName || `${viewingSyllabusSubj.code}_Syllabus.pdf`}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold rounded-md flex items-center gap-1.5"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download PDF</span>
                    </a>
                  )}
                </div>
              </div>

              {viewingSyllabusSubj.rawPastedSyllabus && (
                <div className="space-y-1.5 min-w-0">
                  <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Official Syllabus Content:
                  </span>
                  <pre className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 text-[11px] whitespace-pre-wrap break-words leading-relaxed max-h-48 overflow-y-auto overflow-x-auto max-w-full">
                    {viewingSyllabusSubj.rawPastedSyllabus}
                  </pre>
                </div>
              )}

              {/* Modules List */}
              <div className="space-y-3">
                <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px] block">
                  Curriculum Modules ({viewingSyllabusSubj.modules.length} Modules):
                </span>
                {viewingSyllabusSubj.modules.map((m) => (
                  <div key={m.moduleNumber} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="font-bold text-slate-900 text-sm">
                        Module {m.moduleNumber}: {m.title}
                      </span>
                      {m.plannedHours && (
                        <span className="font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                          {m.plannedHours} Hours
                        </span>
                      )}
                    </div>

                    {m.officialTopics && m.officialTopics.length > 0 && (
                      <div className="space-y-1">
                        <span className="font-semibold text-slate-700 text-[11px] block">Topics:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {m.officialTopics.map((top, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] text-slate-800 font-medium"
                            >
                              • {top}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Separate Course Outcomes Group in Modal */}
              {(() => {
                const modalCOs = getSeparateCourseOutcomes(viewingSyllabusSubj);
                return modalCOs.length > 0 ? (
                  <div className="p-4 bg-indigo-50/60 border border-indigo-200 rounded-lg space-y-2.5">
                    <span className="font-bold text-indigo-950 uppercase tracking-wider text-[11px] block">
                      Course Outcomes (COs) — Separate Group ({modalCOs.length} COs):
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {modalCOs.map((co) => (
                        <div key={co.code} className="p-2.5 bg-white border border-indigo-100 rounded text-[11px] space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="font-mono text-indigo-700">{co.code}</strong>
                            <span className="font-mono text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                              {co.rbtLevel}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{co.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setViewingSyllabusSubj(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-md text-xs cursor-pointer"
              >
                Close Syllabus View
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Student Profile Modal */}
      {showEditProfileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h3 className="font-bold text-base">Edit Student Profile</h3>
                  <p className="text-[11px] text-slate-300">
                    Update personal credentials, enrolled semester, and specialization track
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditProfileModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              {editProfileError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{editProfileError}</span>
                </div>
              )}

              {editProfileSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{editProfileSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Full Student Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="e.g. Puneeth Kumar N"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    University Seat Number (USN) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editUsn}
                    onChange={(e) => setEditUsn(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono uppercase focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="e.g. 1JB25MC038"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Official Email ID <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      placeholder="student@college.edu"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Contact Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Current Enrolled Semester <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editSemester}
                    onChange={(e) => setEditSemester(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Specialization Track <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editSpecialization}
                    onChange={(e) => setEditSpecialization(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-medium"
                  >
                    <option value="Common">Common Core</option>
                    <option value="AI & ML">AI & ML (Artificial Intelligence & Machine Learning)</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Cloud Computing">Cloud Computing</option>
                    <option value="Data Science">Data Science</option>
                    <option value="VLSI & Embedded Systems">VLSI & Embedded Systems</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    value={editAcademicYear}
                    onChange={(e) => setEditAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                    placeholder="2026-2027"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Admission Year
                  </label>
                  <input
                    type="text"
                    value={editAdmissionYear}
                    onChange={(e) => setEditAdmissionYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                    placeholder="2025"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Change Password (Leave blank to keep current)
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-md"
                    placeholder="Enter new account password (min 6 characters)"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
                <strong>Live Sync Guarantee:</strong> Any changes made to your Name, USN, Semester, or Track are instantly saved to the database and will update your active session, course enrollments, Institutional Header, and HOD/Admin rosters.
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer font-medium text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full sm:w-auto px-5 py-2 bg-[#D9531E] hover:bg-[#b84214] disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isSavingProfile ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{isSavingProfile ? 'Saving...' : 'Save & Update Profile'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* In-App Uploaded PDF Preview Modal for Students */}
      <PdfPreviewModal
        isOpen={Boolean(previewingPdf)}
        url={previewingPdf?.url || ''}
        title={previewingPdf?.title || 'Official Syllabus PDF'}
        subtitle={previewingPdf?.subtitle}
        onClose={() => setPreviewingPdf(null)}
      />
    </div>
  );
};
