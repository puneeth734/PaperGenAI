/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Department,
  User,
  Subject,
  FacultyAssignment,
  QuestionBankItem,
  BloomsLevel,
  Difficulty,
  ExamBlueprint,
} from '../../types/index.ts';
import { GeneratePaperWorkflow } from '../faculty/GeneratePaperWorkflow.tsx';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { PdfPreviewModal } from '../common/PdfPreviewModal.tsx';
import { QuestionBankAnalyticsPanel } from '../analytics/QuestionBankAnalyticsPanel.tsx';
import { AnswerEvaluationPanel } from '../evaluation/AnswerEvaluationPanel.tsx';
import { WorkflowReviewModal } from '../common/WorkflowReviewModal.tsx';
import { getSeparateCourseOutcomes, resolvePreviewPdfUrl } from '../../utils/syllabusUtils.ts';
import {
  LayoutDashboard,
  Building2,
  BookOpen,
  Users,
  UserCheck,
  Database,
  BarChart3,
  CheckCircle2,
  Layers,
  Award,
  UserCircle,
  Filter,
  Search,
  Eye,
  Check,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  Calendar,
  Phone,
  Mail,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  BookMarked,
  Sparkles,
  Edit3,
  Key,
  Copy,
  UserPlus,
  Power,
  X,
  Lock,
  GraduationCap,
  FileText,
  Upload,
  Download,
  Scale,
  MessageSquare,
  Clock,
} from 'lucide-react';

interface Props {
  currentUser: User;
}

interface FacultyContribution {
  facultyId: string;
  facultyName: string;
  lecturerId: string;
  email: string;
  assignedSubjects: string[];
  assignedSemesters: number[];
  academicYear: string;
  totalQuestions: number;
  moduleDistribution: Record<number, number>;
  coDistribution: Record<string, number>;
  bloomDistribution: Record<string, number>;
  difficultyDistribution: Record<string, number>;
  questionsWithSolutions: number;
  solutionCompletenessPercentage: number;
}

type HODMenuSection =
  | 'dashboard'
  | 'teachingPaperGen'
  | 'aiAnalytics'
  | 'evaluation'
  | 'department'
  | 'subjects'
  | 'faculty'
  | 'assignments'
  | 'questions'
  | 'contributions'
  | 'availability'
  | 'modules'
  | 'coBloom'
  | 'profile';

export const HODDashboard: React.FC<Props> = ({ currentUser }) => {
  // Navigation Section (Section 13: Recommended 11 menu sections)
  const [activeSection, setActiveSection] = useState<HODMenuSection>('dashboard');

  // Backend state
  const [department, setDepartment] = useState<Department | null>(null);
  const [contributions, setContributions] = useState<FacultyContribution[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [facultyUsers, setFacultyUsers] = useState<User[]>([]);
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [assignments, setAssignments] = useState<FacultyAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Subject Allocation Form state (Section 6)
  const [allocAcademicYear, setAllocAcademicYear] = useState('2026-2027');
  const [allocSemester, setAllocSemester] = useState<number>(3);
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [allocationSuccessMsg, setAllocationSuccessMsg] = useState('');
  const [allocationErrorMsg, setAllocationErrorMsg] = useState('');
  const [isSubmittingAlloc, setIsSubmittingAlloc] = useState(false);

  // Question Bank Filters (Section 7)
  const [qbSearch, setQbSearch] = useState('');
  const [qbSubjectId, setQbSubjectId] = useState('');
  const [qbSemester, setQbSemester] = useState('');
  const [qbFacultyId, setQbFacultyId] = useState('');
  const [qbModuleId, setQbModuleId] = useState('');
  const [qbCO, setQbCO] = useState('');
  const [qbBloom, setQbBloom] = useState('');
  const [qbMarks, setQbMarks] = useState('');
  const [qbDifficulty, setQbDifficulty] = useState('');
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);

  // Subjects List Filters (Section 4)
  const [subjFilterSemester, setSubjFilterSemester] = useState<string>('all');
  const [subjFilterSpec, setSubjFilterSpec] = useState<string>('all');
  const [subjSearch, setSubjSearch] = useState('');

  // Module Analysis Selection (Section 10)
  const [selectedModAnalysisSubjectId, setSelectedModAnalysisSubjectId] = useState<string>('');
  const [selectedModAnalysisModuleNum, setSelectedModAnalysisModuleNum] = useState<number>(1);

  // CO & Bloom Analysis Selection (Section 11)
  const [coAnalysisSubjectId, setCoAnalysisSubjectId] = useState<string>('all');

  // Faculty Management State (Section 5)
  const [facultySearch, setFacultySearch] = useState('');
  const [showAddFacultyModal, setShowAddFacultyModal] = useState(false);
  const [newFacName, setNewFacName] = useState('');
  const [newFacEmpId, setNewFacEmpId] = useState('');
  const [newFacEmail, setNewFacEmail] = useState('');
  const [newFacDesignation, setNewFacDesignation] = useState('Asst. Professor');
  const [newFacPhone, setNewFacPhone] = useState('');
  const [addFacError, setAddFacError] = useState('');
  const [isAddingFac, setIsAddingFac] = useState(false);

  // Temporary password display modal (displayed once to HOD)
  const [createdCredentialsModal, setCreatedCredentialsModal] = useState<{
    name: string;
    email: string;
    employeeId: string;
    tempPass: string;
    designation: string;
  } | null>(null);

  // Edit faculty modal
  const [editingFaculty, setEditingFaculty] = useState<User | null>(null);
  const [editFacName, setEditFacName] = useState('');
  const [editFacDesignation, setEditFacDesignation] = useState('');
  const [editFacEmail, setEditFacEmail] = useState('');
  const [editFacPhone, setEditFacPhone] = useState('');
  const [editFacStatus, setEditFacStatus] = useState<'Active' | 'Inactive'>('Active');
  const [editFacError, setEditFacError] = useState('');
  const [isSavingEditFac, setIsSavingEditFac] = useState(false);

  // Reset password modal
  const [resetPasswordModal, setResetPasswordModal] = useState<{
    facultyName: string;
    tempPass: string;
    employeeId: string;
  } | null>(null);

  // Specialization Management (Department Details)
  const [departmentSpecializations, setDepartmentSpecializations] = useState<string[]>([
    'AI & ML',
    'Cyber Security',
    'Cloud Computing',
    'Data Science',
    'VLSI & Embedded Systems',
  ]);
  const [newSpecInput, setNewSpecInput] = useState('');
  const [isAddingSpec, setIsAddingSpec] = useState(false);
  const [specSuccessMsg, setSpecSuccessMsg] = useState('');
  const [specErrorMsg, setSpecErrorMsg] = useState('');

  // Add Subject Modal State
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjSem, setNewSubjSem] = useState<number>(2);
  const [newSubjCredits, setNewSubjCredits] = useState<number>(4);
  const [newSubjCategory, setNewSubjCategory] = useState<string>('Essential / Common');
  const [newSubjType, setNewSubjType] = useState<'COMMON' | 'SPECIALIZATION'>('COMMON');
  const [newSubjSpec, setNewSubjSpec] = useState<string>('Common');
  const [newSubjSyllabusPdfName, setNewSubjSyllabusPdfName] = useState('SJBIT_MCA_Official_Syllabus.pdf');
  const [newSubjSyllabusPdfUrl, setNewSubjSyllabusPdfUrl] = useState('/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf');
  const [newSubjRawSyllabus, setNewSubjRawSyllabus] = useState('');
  const [isAddingSubject, setIsAddingSubject] = useState(false);
  const [addSubjectError, setAddSubjectError] = useState('');

  // Edit Subject Modal State
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editSubjCode, setEditSubjCode] = useState('');
  const [editSubjName, setEditSubjName] = useState('');
  const [editSubjSem, setEditSubjSem] = useState<number>(3);
  const [editSubjCredits, setEditSubjCredits] = useState<number>(4);
  const [editSubjCategory, setEditSubjCategory] = useState<string>('Essential / Common');
  const [editSubjType, setEditSubjType] = useState<'COMMON' | 'SPECIALIZATION'>('COMMON');
  const [editSubjSpec, setEditSubjSpec] = useState<string>('Common');
  const [editSubjFacultyId, setEditSubjFacultyId] = useState<string>('');
  const [editSubjSyllabusPdfName, setEditSubjSyllabusPdfName] = useState('');
  const [editSubjSyllabusPdfUrl, setEditSubjSyllabusPdfUrl] = useState('');
  const [editSubjRawSyllabus, setEditSubjRawSyllabus] = useState('');
  const [isSavingEditSubj, setIsSavingEditSubj] = useState(false);
  const [editSubjError, setEditSubjError] = useState('');

  // Delete Faculty Modal State
  const [facultyToDelete, setFacultyToDelete] = useState<User | null>(null);
  const [isDeletingFaculty, setIsDeletingFaculty] = useState(false);

  // Delete Subject Modal State
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);
  const [isDeletingSubject, setIsDeletingSubject] = useState(false);
  const [forceDeleteSubject, setForceDeleteSubject] = useState(false);

  // Manual Syllabus PDF Upload & Viewer
  const [uploadingSyllabusForSubj, setUploadingSyllabusForSubj] = useState<Subject | null>(null);
  const [manualSyllabusPdfUrl, setManualSyllabusPdfUrl] = useState('/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf');
  const [manualSyllabusPdfName, setManualSyllabusPdfName] = useState('SJBIT_MCA_Official_Syllabus_2025-2026.pdf');
  const [manualSyllabusRawText, setManualSyllabusRawText] = useState('');
  const [isSavingSyllabusPdf, setIsSavingSyllabusPdf] = useState(false);
  const [isReadingPdfFile, setIsReadingPdfFile] = useState(false);
  const [hasSelectedNewPdfFile, setHasSelectedNewPdfFile] = useState(false);
  const [viewingSyllabusPdf, setViewingSyllabusPdf] = useState<{ url: string; title: string; code: string } | null>(null);

  // Assignment to Delete
  const [assignmentToDelete, setAssignmentToDelete] = useState<FacultyAssignment | null>(null);

  // Blueprints for HOD Teaching activities
  const [blueprints, setBlueprints] = useState<ExamBlueprint[]>([]);

  // Workflow Review Modal & AI Validation State
  const [reviewModalQuestion, setReviewModalQuestion] = useState<QuestionBankItem | null>(null);
  const [validatingQuestionId, setValidatingQuestionId] = useState<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Load all live data from database
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [deptRes, contribRes, subjsRes, usersRes, qRes, faRes, specRes, bpRes] = await Promise.all([
        fetch('/api/department', { credentials: 'include' }),
        fetch('/api/hod/contributions', { credentials: 'include' }),
        fetch('/api/subjects', { credentials: 'include' }),
        fetch('/api/users?role=FACULTY', { credentials: 'include' }),
        fetch('/api/questions', { credentials: 'include' }),
        fetch('/api/faculty-assignments', { credentials: 'include' }),
        fetch('/api/specializations', { credentials: 'include' }),
        fetch('/api/blueprints', { credentials: 'include' }),
      ]);

      const [deptData, contribData, subjsData, usersData, qData, faData, specData, bpData] = await Promise.all([
        deptRes.ok ? deptRes.json() : null,
        contribRes.ok ? contribRes.json() : [],
        subjsRes.ok ? subjsRes.json() : [],
        usersRes.ok ? usersRes.json() : [],
        qRes.ok ? qRes.json() : [],
        faRes.ok ? faRes.json() : [],
        specRes.ok ? specRes.json() : [],
        bpRes.ok ? bpRes.json() : [],
      ]);

      if (deptData) {
        setDepartment(deptData);
      }
      setContributions(Array.isArray(contribData) ? contribData : []);
      setSubjects(Array.isArray(subjsData) ? subjsData : []);
      setFacultyUsers(Array.isArray(usersData) ? usersData : []);
      setQuestions(Array.isArray(qData) ? qData : []);
      setAssignments(Array.isArray(faData) ? faData : []);
      if (Array.isArray(specData) && specData.length > 0) {
        setDepartmentSpecializations(specData);
      }
      if (Array.isArray(bpData)) {
        setBlueprints(bpData);
      }

      if (Array.isArray(usersData) && usersData.length > 0 && !selectedFacultyId) {
        setSelectedFacultyId(usersData[0].id);
      }
      if (Array.isArray(subjsData) && subjsData.length > 0 && !selectedSubjectId) {
        setSelectedSubjectId(subjsData[0].id);
      }
      if (Array.isArray(subjsData) && subjsData.length > 0 && !selectedModAnalysisSubjectId) {
        setSelectedModAnalysisSubjectId(subjsData[0].id);
      }
    } catch (err) {
      console.error('Failed to load HOD data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidateQuestion = async (questionId: string) => {
    setValidatingQuestionId(questionId);
    try {
      const res = await fetch(`/api/questions/${questionId}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ useGemini: true }),
      });
      const data = await res.json().catch(() => ({}));
      const updated: QuestionBankItem | undefined = data.question || (data.id ? data : undefined);
      if (res.ok && updated) {
        setQuestions((prev) => prev.map((q) => (q.id === questionId ? updated : q)));
        showNotification(`Hybrid AI validation complete for question (Score: ${updated.aiValidation?.overallScore ?? 'N/A'}/100).`);
      } else {
        showNotification(data.error || 'Failed to validate question.');
      }
    } catch (err) {
      console.error('Question validation failed:', err);
    } finally {
      setValidatingQuestionId(null);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle Faculty Subject Allocation
  const handleAssignSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setAllocationErrorMsg('');
    setAllocationSuccessMsg('');

    if (!selectedFacultyId || !selectedSubjectId) {
      setAllocationErrorMsg('Please select both a faculty member and a subject.');
      return;
    }

    setIsSubmittingAlloc(true);
    try {
      const res = await fetch('/api/faculty-assignments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          facultyId: selectedFacultyId,
          subjectId: selectedSubjectId,
          hodId: currentUser.id,
          academicYear: allocAcademicYear,
          semester: allocSemester,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAllocationErrorMsg(data.error || 'Failed to allocate subject.');
      } else {
        setAllocationSuccessMsg('Course allocated successfully. Changes are instantly live across all dashboards.');
        loadData();
        setTimeout(() => setAllocationSuccessMsg(''), 4500);
      }
    } catch (err: any) {
      setAllocationErrorMsg(err.message || 'Network error while assigning course.');
    } finally {
      setIsSubmittingAlloc(false);
    }
  };

  // Handle Remove / Unassign Allocation
  const handleRemoveAssignment = (assignment: FacultyAssignment) => {
    setAssignmentToDelete(assignment);
  };

  const handleConfirmRemoveAssignment = async () => {
    if (!assignmentToDelete) return;
    try {
      const res = await fetch(`/api/faculty-assignments/${assignmentToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        showNotification(`Assignment for "${assignmentToDelete.subjectName}" revoked.`);
        setAssignmentToDelete(null);
        loadData();
      }
    } catch (err) {
      console.error('Failed to remove assignment:', err);
    }
  };

  // Specialization Handlers
  const handleAddSpecialization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpecInput.trim()) return;
    setIsAddingSpec(true);
    setSpecErrorMsg('');
    setSpecSuccessMsg('');
    try {
      const res = await fetch('/api/specializations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newSpecInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSpecErrorMsg(data.error || 'Failed to add specialization.');
      } else {
        setDepartmentSpecializations(data.specializations || [...departmentSpecializations, newSpecInput.trim()]);
        setSpecSuccessMsg(`Track "${newSpecInput.trim()}" added to MCA Department.`);
        setNewSpecInput('');
        setTimeout(() => setSpecSuccessMsg(''), 4000);
      }
    } catch (err: any) {
      setSpecErrorMsg(err.message || 'Network error.');
    } finally {
      setIsAddingSpec(false);
    }
  };

  const handleDeleteSpecialization = async (specName: string) => {
    try {
      const res = await fetch(`/api/specializations/${encodeURIComponent(specName)}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        setDepartmentSpecializations((prev) => prev.filter((s) => s.toLowerCase() !== specName.toLowerCase()));
        showNotification(`Specialization "${specName}" removed.`);
      }
    } catch (err) {
      console.error('Failed to delete specialization:', err);
    }
  };

  // Add Subject Handler
  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjCode.trim() || !newSubjName.trim()) {
      setAddSubjectError('Subject Code and Title are required.');
      return;
    }
    if (newSubjType === 'SPECIALIZATION' && (!newSubjSpec || newSubjSpec === 'Common')) {
      setAddSubjectError('Please select a specific department specialization for this course.');
      return;
    }

    setIsAddingSubject(true);
    setAddSubjectError('');
    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newSubjCode.trim().toUpperCase(),
          name: newSubjName.trim(),
          program: 'MCA',
          departmentId: 'dept-mca-01',
          semester: newSubjSem,
          credits: newSubjCredits,
          subjectType: newSubjType,
          category: newSubjType === 'COMMON' ? 'Essential / Common' : 'Specialization-Specific',
          specialization: newSubjType === 'COMMON' ? 'Common' : newSubjSpec,
          academicYear: '2025-2026',
          syllabusPdfUrl: newSubjSyllabusPdfUrl.trim() || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf',
          syllabusPdfName: newSubjSyllabusPdfName.trim() || `${newSubjCode.trim().toUpperCase()}_Official_Syllabus.pdf`,
          rawPastedSyllabus: newSubjRawSyllabus.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddSubjectError(data.error || 'Failed to create subject.');
      } else {
        setShowAddSubjectModal(false);
        setNewSubjCode('');
        setNewSubjName('');
        setNewSubjRawSyllabus('');
        showNotification(`Course "${data.subject.code} - ${data.subject.name}" added to MCA department with permanent syllabus.`);
        loadData();
      }
    } catch (err: any) {
      setAddSubjectError(err.message || 'Network error.');
    } finally {
      setIsAddingSubject(false);
    }
  };

  // Edit Subject Handlers
  const handleOpenEditSubject = (subj: Subject) => {
    setEditingSubject(subj);
    setEditSubjCode(subj.code);
    setEditSubjName(subj.name);
    setEditSubjSem(subj.semester);
    setEditSubjCredits(subj.credits || 4);
    const isSpec = subj.subjectType === 'SPECIALIZATION' || (subj.specialization && subj.specialization !== 'Common');
    setEditSubjType(isSpec ? 'SPECIALIZATION' : 'COMMON');
    setEditSubjCategory(subj.category || (isSpec ? 'Specialization-Specific' : 'Essential / Common'));
    setEditSubjSpec(subj.specialization && subj.specialization !== 'Common' ? subj.specialization : (departmentSpecializations[0] || 'AI & ML'));
    setEditSubjFacultyId(subj.assignedFacultyId || '');
    setEditSubjSyllabusPdfUrl(subj.syllabusPdfUrl || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf');
    setEditSubjSyllabusPdfName(subj.syllabusPdfName || `${subj.code}_Official_Syllabus.pdf`);
    const defaultSyllabusText = subj.rawPastedSyllabus || (subj.modules && subj.modules.length > 0
      ? subj.modules.map((m) => `Module ${m.moduleNumber}: ${m.title}\n` + (m.officialTopics || []).map((t) => `- ${t}`).join('\n')).join('\n\n')
      : '');
    setEditSubjRawSyllabus(defaultSyllabusText);
    setEditSubjError('');
  };

  const handleSaveEditSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;
    if (!editSubjCode.trim() || !editSubjName.trim()) {
      setEditSubjError('Subject Code and Title are required.');
      return;
    }
    if (editSubjType === 'SPECIALIZATION' && (!editSubjSpec || editSubjSpec === 'Common')) {
      setEditSubjError('Please select a specific department specialization for this course.');
      return;
    }

    setIsSavingEditSubj(true);
    setEditSubjError('');

    try {
      const assignedFac = facultyUsers.find((f) => f.id === editSubjFacultyId);
      const res = await fetch(`/api/subjects/${editingSubject.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: editSubjCode.trim().toUpperCase(),
          name: editSubjName.trim(),
          semester: editSubjSem,
          credits: editSubjCredits,
          subjectType: editSubjType,
          category: editSubjType === 'COMMON' ? (editSubjCategory.includes('Specialization') ? 'Essential / Common' : editSubjCategory) : editSubjCategory,
          specialization: editSubjType === 'COMMON' ? 'Common' : editSubjSpec,
          assignedFacultyId: editSubjFacultyId || '',
          assignedFacultyName: assignedFac ? assignedFac.name : '',
          assignedFacultyLecturerId: assignedFac ? (assignedFac.lecturerId || assignedFac.employeeId || '') : '',
          syllabusPdfUrl: editSubjSyllabusPdfUrl.trim() || undefined,
          syllabusPdfName: editSubjSyllabusPdfName.trim() || undefined,
          rawPastedSyllabus: editSubjRawSyllabus.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEditSubjError(data.error || 'Failed to update subject.');
      } else {
        setEditingSubject(null);
        showNotification(`Subject "${data.subject?.code || editSubjCode} - ${data.subject?.name || editSubjName}" updated successfully with permanent syllabus.`);
        loadData();
      }
    } catch (err: any) {
      setEditSubjError(err.message || 'Network error updating subject.');
    } finally {
      setIsSavingEditSubj(false);
    }
  };

  // Delete Faculty Handler
  const handleDeleteFaculty = async (facultyId: string) => {
    setIsDeletingFaculty(true);
    try {
      const res = await fetch(`/api/faculty/${facultyId}?force=true`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || 'Failed to delete faculty member.');
      } else {
        setFacultyUsers((prev) => prev.filter((f) => f.id !== facultyId));
        setAssignments((prev) => prev.filter((a) => a.facultyId !== facultyId));
        setFacultyToDelete(null);
        showNotification(data.message || 'Faculty member deleted successfully from the department.');
        loadData();
      }
    } catch (err: any) {
      showNotification(err.message || 'Error deleting faculty member.');
    } finally {
      setIsDeletingFaculty(false);
    }
  };

  // Delete Subject Handler
  const handleConfirmDeleteSubject = async () => {
    if (!subjectToDelete) return;
    setIsDeletingSubject(true);
    try {
      const url = `/api/subjects/${subjectToDelete.id}${forceDeleteSubject ? '?force=true' : ''}`;
      const res = await fetch(url, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        showNotification(`Error: ${data.error || 'Failed to delete subject.'}`);
      } else {
        showNotification(`Subject "${subjectToDelete.code}" deleted successfully.`);
        setSubjectToDelete(null);
        setForceDeleteSubject(false);
        loadData();
      }
    } catch (err) {
      console.error('Failed to delete subject:', err);
    } finally {
      setIsDeletingSubject(false);
    }
  };

  // Save & Analyze Syllabus PDF (reflects immediately into Curriculum Modules & Student Portal)
  const handleSaveSyllabusPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadingSyllabusForSubj) return;
    setIsSavingSyllabusPdf(true);
    try {
      const res = await fetch(`/api/subjects/${uploadingSyllabusForSubj.id}/syllabus-pdf`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syllabusPdfUrl: manualSyllabusPdfUrl.trim() || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf',
          syllabusPdfName: manualSyllabusPdfName.trim() || 'SJBIT_MCA_Official_Syllabus.pdf',
          rawPastedSyllabus: manualSyllabusRawText.trim() || undefined,
          forcePdfScan: hasSelectedNewPdfFile && !manualSyllabusRawText.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const summary = data?.analysisSummary;
        const modInfo = summary
          ? ` & analyzed into ${summary.modulesCount} Curriculum Modules and ${summary.courseOutcomesCount} Course Outcomes`
          : '';
        showNotification(
          `Syllabus PDF saved${modInfo} for ${uploadingSyllabusForSubj.code} — now live in Faculty & Student portals.`
        );
        setUploadingSyllabusForSubj(null);
        setManualSyllabusRawText('');
        setHasSelectedNewPdfFile(false);
        loadData();
      } else {
        showNotification(data?.error || 'Failed to upload syllabus PDF.');
      }
    } catch (err) {
      console.error('Failed to attach syllabus PDF:', err);
      showNotification('Network error while uploading syllabus PDF.');
    } finally {
      setIsSavingSyllabusPdf(false);
    }
  };

  // Handle Add Faculty Member (Section 5)
  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFacError('');
    setIsAddingFac(true);

    try {
      const res = await fetch('/api/hod/faculty/add', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFacName.trim(),
          employeeId: newFacEmpId.trim(),
          email: newFacEmail.trim(),
          designation: newFacDesignation.trim(),
          phone: newFacPhone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAddFacError(data.error || 'Failed to add faculty member.');
      } else {
        setShowAddFacultyModal(false);
        setCreatedCredentialsModal({
          name: newFacName.trim(),
          email: newFacEmail.trim(),
          employeeId: newFacEmpId.trim(),
          tempPass: data.temporaryPassword,
          designation: newFacDesignation.trim(),
        });
        setNewFacName('');
        setNewFacEmpId('');
        setNewFacEmail('');
        setNewFacPhone('');
        loadData();
      }
    } catch (err: any) {
      setAddFacError(err.message || 'Network error adding faculty.');
    } finally {
      setIsAddingFac(false);
    }
  };

  // Handle Toggle Faculty Status (Active / Inactive) - No window.confirm
  const handleToggleFacultyStatus = async (faculty: User) => {
    const nextStatus = faculty.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await fetch(`/api/hod/faculty/${faculty.id}/status`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        showNotification(`${faculty.name} is now marked as ${nextStatus}.`);
        loadData();
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
    }
  };

  // Handle Reset Faculty Password - No window.confirm
  const handleResetPassword = async (faculty: User) => {
    try {
      const res = await fetch('/api/hod/faculty/reset-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facultyId: faculty.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setResetPasswordModal({
          facultyName: faculty.name,
          employeeId: faculty.employeeId || faculty.lecturerId || '',
          tempPass: data.temporaryPassword,
        });
        showNotification(`Temporary password generated for ${faculty.name}.`);
        loadData();
      }
    } catch (err) {
      console.error('Failed to reset password:', err);
    }
  };

  // Handle Edit Faculty
  const handleOpenEditFaculty = (faculty: User) => {
    setEditingFaculty(faculty);
    setEditFacName(faculty.name);
    setEditFacDesignation(faculty.designation || 'Asst. Professor');
    setEditFacEmail(faculty.email);
    setEditFacPhone(faculty.phone || '');
    setEditFacStatus(faculty.status === 'Inactive' ? 'Inactive' : 'Active');
    setEditFacError('');
  };

  const handleSaveEditFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaculty) return;
    setIsSavingEditFac(true);
    setEditFacError('');

    try {
      const res = await fetch(`/api/users/${editingFaculty.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editFacName.trim(),
          designation: editFacDesignation.trim(),
          email: editFacEmail.trim(),
          phone: editFacPhone.trim(),
          status: editFacStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEditFacError(data.error || 'Failed to update faculty details.');
      } else {
        setEditingFaculty(null);
        loadData();
      }
    } catch (err: any) {
      setEditFacError(err.message || 'Network error updating faculty.');
    } finally {
      setIsSavingEditFac(false);
    }
  };

  // Filtered departmental subjects (Section 4)
  const filteredSubjects = subjects.filter((s) => {
    if (subjFilterSemester !== 'all' && s.semester !== parseInt(subjFilterSemester, 10)) return false;
    if (subjFilterSpec !== 'all') {
      if (subjFilterSpec === 'Common' && s.category !== 'Essential / Common') return false;
      if (subjFilterSpec !== 'Common' && s.specialization !== subjFilterSpec) return false;
    }
    if (subjSearch) {
      const q = subjSearch.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.assignedFacultyName && s.assignedFacultyName.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Filtered Question Bank (Section 7)
  const filteredQuestions = questions.filter((q) => {
    if (qbSubjectId && q.subjectId !== qbSubjectId) return false;
    if (qbSemester) {
      const matchedSubj = subjects.find((s) => s.id === q.subjectId);
      if (!matchedSubj || matchedSubj.semester !== parseInt(qbSemester, 10)) return false;
    }
    if (qbFacultyId) {
      const fac = facultyUsers.find((f) => f.id === qbFacultyId);
      if (fac && q.creatorLecturerId !== fac.lecturerId) return false;
    }
    if (qbModuleId && q.moduleId !== parseInt(qbModuleId, 10)) return false;
    if (qbCO && q.courseOutcome !== qbCO) return false;
    if (qbBloom && q.bloomsLevel !== qbBloom) return false;
    if (qbMarks && q.marks !== parseInt(qbMarks, 10)) return false;
    if (qbDifficulty && q.difficulty !== qbDifficulty) return false;
    if (qbSearch) {
      const sq = qbSearch.toLowerCase();
      return (
        q.questionText.toLowerCase().includes(sq) ||
        q.topic.toLowerCase().includes(sq) ||
        q.subjectCode.toLowerCase().includes(sq)
      );
    }
    return true;
  });

  // Calculate live statistics for Dashboard (Section 2)
  const totalFacultyCount = facultyUsers.length;
  const totalSubjectsCount = subjects.length;
  const assignedSubjectsCount = subjects.filter((s) => s.assignedFacultyId).length;
  const totalQuestionsInBank = questions.length;
  const questionsWithSolutionsCount = questions.filter((q) => q.solution && q.solution.trim().length > 10).length;
  const facultyWithoutQuestions = contributions.filter((c) => c.totalQuestions === 0);

  // Navigation menu items for HOD portal (CIE PaperGen + Department Management)
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'teachingPaperGen', label: 'CIE PaperGen', icon: GraduationCap, badge: 'CIE Only' },
    { id: 'aiAnalytics', label: 'AI Analytics & Reports', icon: BarChart3 },
    { id: 'evaluation', label: 'Answer Evaluation', icon: Scale },
    { id: 'department', label: 'Department Details', icon: Building2 },
    { id: 'subjects', label: 'Subjects', icon: BookOpen, badge: subjects.length },
    { id: 'faculty', label: 'Faculty Members', icon: Users, badge: facultyUsers.length },
    { id: 'assignments', label: 'Faculty Assignments', icon: UserCheck, badge: assignments.length },
    { id: 'questions', label: 'Question Bank', icon: Database, badge: questions.length },
    { id: 'contributions', label: 'Faculty Contributions', icon: BarChart3 },
    { id: 'availability', label: 'Subject-wise Question Availability', icon: Layers },
    { id: 'modules', label: 'Module-wise Analysis', icon: BookMarked },
    { id: 'coBloom', label: "CO & Bloom's Analysis", icon: Award },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <div className="space-y-6">
      {/* Institutional Top Identification Card */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4 overflow-hidden">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <img
            src="/assets/aistudio/image_57b78a07.png"
            alt="SJBIT Institutional Logo"
            className="h-12 sm:h-16 w-auto object-contain shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-orange-600 bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                Department Head Portal
              </span>
              <span className="text-slate-400 hidden sm:inline">·</span>
              <span className="text-xs text-[#D9531E] font-bold">SJB INSTITUTE OF TECHNOLOGY</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5 break-words">
              Department of Master of Computer Applications (MCA)
            </h2>
            <p className="text-xs text-slate-500 break-words">
              Head of Department: <strong className="text-slate-800">{currentUser.name}</strong> · Lecturer ID: <span className="font-mono text-indigo-700 font-bold">{currentUser.lecturerId}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
          <button
            onClick={loadData}
            disabled={isLoading}
            className="w-full md:w-auto justify-center px-3 py-2 md:py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Synchronize live database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
            <span>Sync Live DB</span>
          </button>
        </div>
      </div>

      {/* Main Navigation Tabs (Section 13) */}
      <HorizontalScrollNav
        activeKey={activeSection}
        ariaLabel="HOD dashboard sections"
        className="no-print bg-white border border-slate-200 rounded-xl p-1.5 shadow-xs w-full max-w-full"
        trackClassName="gap-1.5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => setActiveSection(item.id as HODMenuSection)}
              data-nav-active={isActive ? 'true' : undefined}
              aria-selected={isActive}
              className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                isActive
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-500'}`} />
              <span className="whitespace-nowrap">{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`ml-0.5 text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full shrink-0 ${
                    isActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </HorizontalScrollNav>

      {/* =========================================================================
          SECTION 2: HOD DASHBOARD - OVERVIEW
      ========================================================================= */}
      {activeSection === 'dashboard' && (
        <div className="space-y-6">
          {/* Executive KPI Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>MCA Faculty Members</span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                {totalFacultyCount}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                <span>All faculty actively registered</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Departmental Subjects</span>
                <BookOpen className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                {totalSubjectsCount}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">{assignedSubjectsCount}</span> of {totalSubjectsCount} Allocated ({Math.round((assignedSubjectsCount / (totalSubjectsCount || 1)) * 100)}%)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Question Bank Reserves</span>
                <Database className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold font-mono text-indigo-700 tabular-nums">
                {totalQuestionsInBank}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{questionsWithSolutionsCount} with solutions ({Math.round((questionsWithSolutionsCount / (totalQuestionsInBank || 1)) * 100)}%)</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Subject Allocations</span>
                <UserCheck className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
                {assignments.length}
              </div>
              <div className="text-[11px] text-slate-500">
                Odd Semester 2026–2027 Active
              </div>
            </div>
          </div>

          {/* Alert: Faculty With No Question Contribution (Section 5 & 8) */}
          {facultyWithoutQuestions.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                    Action Required: Faculty Question Preparation
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {facultyWithoutQuestions.length} faculty member(s) have not yet contributed questions to their assigned MCA subjects:
                    {' '}<strong>{facultyWithoutQuestions.map((f) => f.facultyName).join(', ')}</strong>.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveSection('contributions')}
                className="w-full sm:w-auto px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded-md whitespace-nowrap shadow-xs transition-colors text-center"
              >
                Inspect Matrix
              </button>
            </div>
          )}

          {/* Quick Overview Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Summary: Subject-wise Readiness */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-3 min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Subject Question-Bank Readiness
                </h3>
                <button
                  onClick={() => setActiveSection('availability')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  <span>View All Matrix</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {subjects.slice(0, 5).map((s) => {
                  const sQuestions = questions.filter((q) => q.subjectId === s.id);
                  const isSufficient = sQuestions.length >= 8;
                  return (
                    <div key={s.id} className="py-2.5 flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-2 sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-900 flex flex-wrap items-center gap-x-2 gap-y-0.5 break-words">
                          <span className="font-mono font-bold text-indigo-700 shrink-0">{s.code}</span>
                          <span className="break-words">{s.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 break-words">
                          Lecturer: {s.assignedFacultyName || 'Unassigned'} · Sem {s.semester} ({s.specialization})
                        </div>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <span className="font-mono font-bold text-slate-800 tabular-nums">
                          {sQuestions.length} Questions
                        </span>
                        <div>
                          <span
                            className={`inline-block text-[10px] font-bold px-1.5 py-0.2 rounded ${
                              isSufficient
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isSufficient ? 'Sufficient' : 'Need Contributions'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Summary: Faculty Participation */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-3 min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Faculty Participation Status
                </h3>
                <button
                  onClick={() => setActiveSection('contributions')}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  <span>Contribution Breakdown</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {contributions.map((c) => (
                  <div key={c.facultyId} className="py-2.5 flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-2 sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-900 break-words">{c.facultyName}</div>
                      <div className="text-[11px] text-slate-500 font-mono break-words">
                        ID: {c.lecturerId} · {c.assignedSubjects.length} Assigned Course(s)
                      </div>
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <div className="font-mono font-bold text-indigo-700">
                        {c.totalQuestions} Questions Added
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {c.solutionCompletenessPercentage}% Solutions Attached
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 2B: HOD CIE QUESTION PAPER GENERATION (CIE ONLY)
      ========================================================================= */}
      {activeSection === 'teachingPaperGen' && (
        <div className="space-y-6 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs space-y-4 min-w-0 overflow-hidden print:border-none print:shadow-none print:p-0 print:overflow-visible">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <span className="p-2 bg-amber-100 text-amber-900 rounded-lg shrink-0">
                  <GraduationCap className="w-6 h-6 text-[#D9531E]" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900 break-words">
                    CIE Question Paper Generation
                  </h3>
                  <p className="text-xs text-slate-500 break-words">
                    {currentUser.name} (HOD) · Generate Continuous Internal Evaluation (CIE) Question Papers across department subjects using verified blueprints, COs, Bloom&apos;s Taxonomy, and difficulty distribution. Semester End Examination (SEE) papers are exclusively generated and safeguarded by Admin.
                  </p>
                </div>
              </div>

              <span className="px-3 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono font-bold rounded-md shrink-0">
                CIE Only Mode
              </span>
            </div>

            {/* Embedded Paper Generation Workflow for HOD (CIE only) */}
            <GeneratePaperWorkflow
              currentUser={currentUser}
              assignedSubjects={subjects}
              blueprints={blueprints}
              onPaperApproved={() => {
                loadData();
                showNotification('CIE question paper saved to repository.');
              }}
            />
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 3: DEPARTMENT DETAILS
      ========================================================================= */}
      {activeSection === 'department' && (
        <div className="space-y-6 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs space-y-6 min-w-0 overflow-hidden">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                Institutional Academic Record
              </span>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                Department Overview & Administrative Structure
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Section 3: Comprehensive overview of the MCA Department, academic years, active semesters, and faculty roster.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <h4 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                  Department Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                  <div className="text-slate-500">Department Name:</div>
                  <div className="font-semibold text-slate-900">{department?.name}</div>

                  <div className="text-slate-500">Department Code:</div>
                  <div className="font-mono font-bold text-indigo-700">{department?.code}</div>

                  <div className="text-slate-500">Academic Program:</div>
                  <div className="font-medium text-slate-800">2-Year Full-Time MCA (VTU Autonomous)</div>

                  <div className="text-slate-500">Established Year:</div>
                  <div className="font-mono text-slate-800">{department?.establishedYear}</div>

                  <div className="text-slate-500">Accreditation:</div>
                  <div className="font-medium text-slate-800">NAAC 'A+' Grade · NBA Accredited</div>
                </div>
              </div>

              <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <h4 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                  Head of Department (HOD)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                  <div className="text-slate-500">Current HOD:</div>
                  <div className="font-semibold text-slate-900">{currentUser.name}</div>

                  <div className="text-slate-500">Lecturer ID:</div>
                  <div className="font-mono font-bold text-indigo-700">{currentUser.lecturerId}</div>

                  <div className="text-slate-500">Official Email:</div>
                  <div className="text-slate-800 font-mono break-all">{currentUser.email}</div>

                  <div className="text-slate-500">Phone Contact:</div>
                  <div className="text-slate-800 font-mono">{currentUser.phone || '+91 80 2861 2445'}</div>

                  <div className="text-slate-500">Current Term:</div>
                  <div className="font-medium text-slate-800">Odd Semester 2026–2027</div>
                </div>
              </div>
            </div>

            {/* Interactive Specializations Management */}
            <div className="p-5 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
                <div>
                  <h4 className="font-bold text-indigo-950 text-sm">
                    MCA Department Specialization Tracks
                  </h4>
                  <p className="text-slate-600 mt-0.5">
                    HOD can define, add, and manage elective specialization pathways for MCA students and curriculum allocation.
                  </p>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 bg-white border border-indigo-200 text-indigo-700 rounded-md">
                  {departmentSpecializations.length} Tracks Configured
                </span>
              </div>

              {specSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{specSuccessMsg}</span>
                </div>
              )}

              {specErrorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{specErrorMsg}</span>
                </div>
              )}

              {/* Add Specialization Form */}
              <form onSubmit={handleAddSpecialization} className="bg-white p-3.5 sm:p-4 rounded-lg border border-indigo-100 space-y-3">
                <span className="font-bold text-slate-900 block text-xs">
                  + Add New Specialization Track
                </span>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={newSpecInput}
                    onChange={(e) => setNewSpecInput(e.target.value)}
                    placeholder="e.g. Cloud Computing & DevOps, Full Stack Development..."
                    className="w-full sm:flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                  />
                  <button
                    type="submit"
                    disabled={isAddingSpec || !newSpecInput.trim()}
                    className="w-full sm:w-auto justify-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAddingSpec ? 'Adding...' : 'Add Track'}</span>
                  </button>
                </div>
              </form>

              {/* Specialization Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {departmentSpecializations.map((spec) => (
                  <div key={spec} className="p-3.5 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-900 text-xs">{spec}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteSpecialization(spec)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                          title="Remove Specialization"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {spec === 'AI & ML'
                          ? 'Machine Learning, Deep Learning, Big Data Analytics & Predictive AI.'
                          : spec === 'Cyber Security'
                          ? 'Applied Cryptography, Network Defense, Digital Forensics & Penetration Testing.'
                          : 'Specialized domain curriculum for MCA postgraduate students.'}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-indigo-700">
                      <span>Track Active</span>
                      <span>{subjects.filter(s => s.specialization === spec).length} Subjects</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 4: SUBJECT MANAGEMENT - VIEW DEPARTMENTAL SUBJECTS
      ========================================================================= */}
      {activeSection === 'subjects' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  MCA Departmental Subjects Directory
                </h3>
                <p className="text-xs text-slate-500">
                  Section 4: Filter subjects by semester, academic year, and specialization. HOD can add new courses, delete courses, and upload official syllabus PDFs.
                </p>
              </div>

              {/* Subject Toolbar & Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 text-xs w-full lg:w-auto min-w-0">
                <button
                  type="button"
                  onClick={() => setShowAddSubjectModal(true)}
                  className="w-full sm:w-auto justify-center px-3 py-2 sm:py-1.5 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-md shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Add Subject to Dept</span>
                </button>

                <div className="relative min-w-0 w-full sm:w-auto">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search subject or code..."
                    value={subjSearch}
                    onChange={(e) => setSubjSearch(e.target.value)}
                    className="w-full sm:w-48 pl-8 pr-3 py-1.5 border border-slate-200 rounded-md bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <select
                  value={subjFilterSemester}
                  onChange={(e) => setSubjFilterSemester(e.target.value)}
                  className="w-full sm:w-auto max-w-full min-w-0 px-2.5 py-1.5 border border-slate-200 rounded-md bg-slate-50 text-xs text-slate-700"
                >
                  <option value="all">All Semesters</option>
                  <option value="1">Semester 1</option>
                  <option value="2">Semester 2</option>
                  <option value="3">Semester 3</option>
                  <option value="4">Semester 4</option>
                </select>

                <select
                  value={subjFilterSpec}
                  onChange={(e) => setSubjFilterSpec(e.target.value)}
                  className="w-full sm:w-auto max-w-full min-w-0 px-2.5 py-1.5 border border-slate-200 rounded-md bg-slate-50 text-xs text-slate-700"
                >
                  <option value="all">All Specializations</option>
                  <option value="Common">Common / Essential</option>
                  {departmentSpecializations.map((spec) => (
                    <option key={spec} value={spec}>{spec} Track</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Subjects Table */}
            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">Course Code & Title</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Semester</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Category / Track</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Credits</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Official Syllabus PDF</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Assigned Faculty</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Question Bank</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubjects.map((s) => {
                    const qCount = questions.filter((q) => q.subjectId === s.id).length;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-bold font-mono text-indigo-700">{s.code}</div>
                          <div className="font-medium text-slate-900">{s.name}</div>
                        </td>
                        <td className="py-3 px-3 font-mono font-medium text-slate-700">
                          Sem {s.semester}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium font-mono ${
                              s.category === 'Essential / Common'
                                ? 'bg-slate-100 text-slate-800 border border-slate-200'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            }`}
                          >
                            {s.specialization === 'Common' ? 'Common / Essential' : `${s.specialization}`}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700">
                          {s.credits} Credits · {s.modules.length} Mods
                        </td>
                        <td className="py-3 px-3">
                          {s.syllabusPdfUrl ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingSyllabusPdf({
                                  url: resolvePreviewPdfUrl(s.syllabusPdfUrl!),
                                  title: s.syllabusPdfName || `${s.code} Syllabus PDF`,
                                  code: s.code,
                                })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[11px] font-medium border border-indigo-200 transition-colors cursor-pointer"
                                title="Preview official syllabus PDF"
                              >
                                <FileText className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Preview PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setUploadingSyllabusForSubj(s);
                                  setManualSyllabusPdfName(s.syllabusPdfName || 'SJBIT_MCA_Official_Syllabus.pdf');
                                  setManualSyllabusPdfUrl(s.syllabusPdfUrl || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf');
                                  setManualSyllabusRawText(s.rawPastedSyllabus || '');
                                  setHasSelectedNewPdfFile(false);
                                }}
                                className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
                                title="Change/Re-upload & Re-analyze syllabus PDF"
                              >
                                <Upload className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setUploadingSyllabusForSubj(s);
                                setManualSyllabusPdfName('SJBIT_MCA_Official_Syllabus.pdf');
                                setManualSyllabusPdfUrl('/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf');
                                setManualSyllabusRawText(s.rawPastedSyllabus || '');
                                setHasSelectedNewPdfFile(false);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded text-[11px] font-medium border border-amber-200 transition-colors cursor-pointer"
                            >
                              <Upload className="w-3 h-3 text-amber-700" />
                              <span>Upload & Analyze PDF</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {s.assignedFacultyName ? (
                            <div>
                              <span className="font-medium text-slate-900">{s.assignedFacultyName}</span>
                              <div className="text-[11px] font-mono text-slate-500">
                                ID: {s.assignedFacultyLecturerId}
                              </div>
                            </div>
                          ) : (
                            <span className="text-amber-600 italic font-medium">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {qCount} Questions
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => {
                                setQbSubjectId(s.id);
                                setActiveSection('questions');
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title="Inspect Questions"
                            >
                              <Eye className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Inspect</span>
                            </button>
                            <button
                              onClick={() => handleOpenEditSubject(s)}
                              className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium rounded transition-colors inline-flex items-center gap-1 border border-amber-200 cursor-pointer"
                              title="Edit Subject"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => setSubjectToDelete(s)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                              title="Delete Subject"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 5: FACULTY MANAGEMENT - VIEW & MANAGE FACULTY MEMBERS
      ========================================================================= */}
      {activeSection === 'faculty' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    MCA Department Faculty Management
                  </h3>
                  <span className="px-2 py-0.5 text-[11px] font-bold font-mono bg-indigo-50 text-indigo-700 rounded border border-indigo-200">
                    {facultyUsers.length} Staff Records
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Section 5: View MCA faculty roster, add new staff with 6-digit temporary passwords, update profiles, toggle status, and monitor contributions.
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => setShowAddFacultyModal(true)}
                  className="w-full sm:w-auto justify-center px-3.5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add Faculty Member</span>
                </button>
              </div>
            </div>

            {/* Search & Status Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="relative w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search faculty by name, employee ID, designation, or email..."
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  {facultyUsers.filter((f) => f.status !== 'Inactive').length} Active
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                  <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                  {facultyUsers.filter((f) => f.status === 'Inactive').length} Inactive
                </span>
                {facultySearch && (
                  <button
                    onClick={() => setFacultySearch('')}
                    className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            </div>

            {/* Faculty Cards Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {facultyUsers
                .filter((f) => {
                  if (!facultySearch) return true;
                  const q = facultySearch.toLowerCase();
                  return (
                    f.name.toLowerCase().includes(q) ||
                    f.email.toLowerCase().includes(q) ||
                    (f.employeeId && f.employeeId.toLowerCase().includes(q)) ||
                    (f.lecturerId && f.lecturerId.toLowerCase().includes(q)) ||
                    (f.designation && f.designation.toLowerCase().includes(q))
                  );
                })
                .map((f) => {
                  const contrib = contributions.find((c) => c.facultyId === f.id);
                  const totalQ = contrib ? contrib.totalQuestions : 0;
                  const facAssignments = assignments.filter((a) => a.facultyId === f.id);
                  const isInactive = f.status === 'Inactive';

                  return (
                    <div
                      key={f.id}
                      className={`border rounded-xl p-4 sm:p-5 shadow-xs transition-all space-y-4 min-w-0 overflow-hidden ${
                        isInactive
                          ? 'border-slate-300 bg-slate-50/70 opacity-75'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-base">{f.name}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {f.designation || 'Faculty'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-mono text-slate-600">
                            <span className="font-semibold text-slate-800">
                              Employee ID: {f.employeeId || f.lecturerId}
                            </span>
                            {f.mustChangePassword && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-sans font-semibold">
                                Temp Password Active
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                            isInactive
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {isInactive ? 'Inactive' : 'Active'}
                        </span>
                      </div>

                      {/* Contact Info */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-2 truncate">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-mono truncate" title={f.email}>{f.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{f.phone || '+91 80 2861 2445'}</span>
                        </div>
                      </div>

                      {/* Assigned Courses */}
                      <div className="bg-slate-50 p-3 rounded-lg text-xs space-y-1.5 border border-slate-200">
                        <div className="flex items-center justify-between font-semibold text-slate-700 text-[11px] uppercase tracking-wider">
                          <span>Assigned MCA Courses:</span>
                          <span className="font-mono text-indigo-700">{facAssignments.length} Assigned</span>
                        </div>
                        {facAssignments.length > 0 ? (
                          <div className="space-y-1">
                            {facAssignments.map((a) => (
                              <div key={a.id} className="flex items-center justify-between text-[11px]">
                                <div className="truncate font-medium text-slate-800">
                                  <span className="font-mono font-bold text-indigo-700 mr-1.5">
                                    {a.subjectCode}
                                  </span>
                                  <span>{a.subjectName}</span>
                                </div>
                                <span className="text-slate-500 font-mono shrink-0 ml-2">
                                  Sem {a.semester}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-amber-600 italic block">No courses currently assigned</span>
                        )}
                      </div>

                      {/* Contribution summary & actions */}
                      <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 text-[11px] block">Questions Contributed:</span>
                          <span className="text-sm font-bold font-mono text-slate-900">
                            {totalQ} Questions
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            onClick={() => handleOpenEditFaculty(f)}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                            title="Edit faculty member details"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                            <span>Edit</span>
                          </button>

                          <button
                            onClick={() => handleResetPassword(f)}
                            className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-medium rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                            title="Generate 6-digit temporary password"
                          >
                            <Key className="w-3.5 h-3.5 text-amber-700" />
                            <span>Reset Pass</span>
                          </button>

                          <button
                            onClick={() => handleToggleFacultyStatus(f)}
                            className={`px-2.5 py-1.5 font-medium rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer ${
                              isInactive
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                            }`}
                            title={isInactive ? 'Activate account' : 'Deactivate account'}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{isInactive ? 'Activate' : 'Deactivate'}</span>
                          </button>

                          <button
                            onClick={() => {
                              setQbFacultyId(f.id);
                              setActiveSection('questions');
                            }}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                            title="Inspect faculty questions in Question Bank"
                          >
                            <Eye className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Questions</span>
                          </button>

                          <button
                            onClick={() => setFacultyToDelete(f)}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-medium rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                            title="Delete faculty member from department"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 6: FACULTY-TO-SUBJECT ASSIGNMENT
      ========================================================================= */}
      {activeSection === 'assignments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-w-0">
          {/* Assignment Creation Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                Section 6 Workflow
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Allocate Faculty to MCA Subject
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Assignments immediately reflect in the assigned faculty's dashboard.
              </p>
            </div>

            {allocationSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{allocationSuccessMsg}</span>
              </div>
            )}

            {allocationErrorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{allocationErrorMsg}</span>
              </div>
            )}

            <form onSubmit={handleAssignSubject} className="space-y-3 text-xs min-w-0">
              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 mb-1">
                  Academic Year
                </label>
                <select
                  value={allocAcademicYear}
                  onChange={(e) => setAllocAcademicYear(e.target.value)}
                  className="w-full max-w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                >
                  <option value="2026-2027">2026–2027 (Current Active)</option>
                  <option value="2025-2026">2025–2026</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 mb-1">
                  Semester
                </label>
                <select
                  value={allocSemester}
                  onChange={(e) => {
                    const newSem = parseInt(e.target.value, 10);
                    setAllocSemester(newSem);
                    const eligible = subjects.filter(
                      (s) => s.semester === newSem && s.specialization !== 'Full Stack' && s.specialization !== 'Software Technology'
                    );
                    if (eligible.length > 0) {
                      setSelectedSubjectId(eligible[0].id);
                    }
                  }}
                  className="w-full max-w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                  <option value={3}>Semester 3</option>
                  <option value={4}>Semester 4</option>
                </select>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                  <label className="block font-semibold text-slate-700">
                    Select Department Subject
                  </label>
                  <span className="text-[10px] text-slate-500">
                    Excludes Full Stack & Software Tech
                  </span>
                </div>
                {(() => {
                  const eligibleSubjects = subjects.filter(
                    (s) => s.semester === allocSemester && s.specialization !== 'Full Stack' && s.specialization !== 'Software Technology'
                  );
                  return (
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                      className="w-full max-w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {eligibleSubjects.length === 0 ? (
                        <option value="">No eligible subjects found for Sem {allocSemester}</option>
                      ) : (
                        eligibleSubjects.map((s) => {
                          const assigned = assignments.find(
                            (a) => a.subjectId === s.id && a.academicYear === allocAcademicYear
                          );
                          return (
                            <option key={s.id} value={s.id}>
                              {s.code} - {s.name} ({s.specialization}) {assigned ? `[Assigned: ${assigned.facultyName}]` : '[Available]'}
                            </option>
                          );
                        })
                      )}
                    </select>
                  );
                })()}
              </div>

              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 mb-1">
                  Select Department Faculty Member
                </label>
                <select
                  value={selectedFacultyId}
                  onChange={(e) => setSelectedFacultyId(e.target.value)}
                  className="w-full max-w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {facultyUsers.map((f) => (
                    <option key={f.id} value={f.id} disabled={f.status === 'Inactive'}>
                      {f.name} ({f.designation || 'Faculty'} · ID: {f.employeeId || f.lecturerId}){f.status === 'Inactive' ? ' [Inactive]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmittingAlloc}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Confirm & Save Assignment</span>
                </button>
              </div>
            </form>
          </div>

          {/* Existing Assignments Registry */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Current Active Allocations ({assignments.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time database records maintaining assignment history and active lecturer mappings.
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">Subject Code & Name</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Assigned Faculty</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Lecturer ID</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Sem</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Assigned by HOD</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-bold text-indigo-700 mr-1.5">{a.subjectCode}</span>
                        <span className="font-medium text-slate-900">{a.subjectName}</span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {a.facultyName}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {a.lecturerId}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        Sem {a.semester}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          <UserCheck className="w-3 h-3 text-indigo-600" />
                          <span>{a.assignedByHOD || department?.hodName || 'Dr. Nagamani S'}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <Check className="w-3 h-3" /> Active
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => handleRemoveAssignment(a)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                          title="Revoke / Unassign Allocation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 7: QUESTION BANK MONITORING
      ========================================================================= */}
      {activeSection === 'questions' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Department Question Bank Monitoring ({filteredQuestions.length} Questions)
                </h3>
                <p className="text-xs text-slate-500">
                  Section 7: Full question-bank inspection with 9 academic filtering dimensions (Subject, Semester, Faculty, Module, CO, Bloom, Marks, Difficulty, Search).
                </p>
              </div>

              <button
                onClick={() => {
                  setQbSearch('');
                  setQbSubjectId('');
                  setQbSemester('');
                  setQbFacultyId('');
                  setQbModuleId('');
                  setQbCO('');
                  setQbBloom('');
                  setQbMarks('');
                  setQbDifficulty('');
                }}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0"
              >
                Reset Filters
              </button>
            </div>

            {/* Comprehensive 9-Criteria Filter Matrix (Section 7) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs min-w-0">
              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Subject</label>
                <select
                  value={qbSubjectId}
                  onChange={(e) => setQbSubjectId(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs"
                >
                  <option value="">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Semester</label>
                <select
                  value={qbSemester}
                  onChange={(e) => setQbSemester(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs font-mono"
                >
                  <option value="">All Semesters</option>
                  <option value="1">Semester 1</option>
                  <option value="2">Semester 2</option>
                  <option value="3">Semester 3</option>
                  <option value="4">Semester 4</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Contributing Faculty</label>
                <select
                  value={qbFacultyId}
                  onChange={(e) => setQbFacultyId(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs"
                >
                  <option value="">All Faculty</option>
                  {facultyUsers.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Module</label>
                <select
                  value={qbModuleId}
                  onChange={(e) => setQbModuleId(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs"
                >
                  <option value="">All Modules</option>
                  <option value="1">Module 1</option>
                  <option value="2">Module 2</option>
                  <option value="3">Module 3</option>
                  <option value="4">Module 4</option>
                  <option value="5">Module 5</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Course Outcome</label>
                <select
                  value={qbCO}
                  onChange={(e) => setQbCO(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs font-mono"
                >
                  <option value="">All COs</option>
                  <option value="CO1">CO1</option>
                  <option value="CO2">CO2</option>
                  <option value="CO3">CO3</option>
                  <option value="CO4">CO4</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Bloom's Taxonomy</label>
                <select
                  value={qbBloom}
                  onChange={(e) => setQbBloom(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs"
                >
                  <option value="">All Bloom Levels (L1–L6)</option>
                  <option value="L1 - Remember">L1 - Remember</option>
                  <option value="L2 - Understand">L2 - Understand</option>
                  <option value="L3 - Apply">L3 - Apply</option>
                  <option value="L4 - Analyze">L4 - Analyze</option>
                  <option value="L5 - Evaluate">L5 - Evaluate</option>
                  <option value="L6 - Create">L6 - Create</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Marks</label>
                <select
                  value={qbMarks}
                  onChange={(e) => setQbMarks(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs font-mono"
                >
                  <option value="">All Marks</option>
                  <option value="5">5 Marks</option>
                  <option value="10">10 Marks</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Difficulty</label>
                <select
                  value={qbDifficulty}
                  onChange={(e) => setQbDifficulty(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs"
                >
                  <option value="">All Difficulties</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>

              <div className="sm:col-span-1 lg:col-span-2 min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">Search Text</label>
                <input
                  type="text"
                  placeholder="Search question keyword..."
                  value={qbSearch}
                  onChange={(e) => setQbSearch(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-200 rounded bg-slate-50 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Question Cards List */}
          <div className="space-y-3 min-w-0">
            {filteredQuestions.length === 0 ? (
              <div className="p-8 bg-white border border-slate-200 rounded-xl text-center space-y-2">
                <Database className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-800">No questions matched the active filters</p>
                <p className="text-xs text-slate-500">Adjust the filters above to inspect other modules or subjects.</p>
              </div>
            ) : (
              filteredQuestions.map((q) => {
                const isExpanded = expandedQuestionId === q.id;
                return (
                  <div key={q.id} className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs space-y-2.5 min-w-0 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                        <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 shrink-0">
                          {q.subjectCode}
                        </span>
                        <span className="font-semibold text-slate-800 shrink-0">Module {q.moduleId}</span>
                        <span className="text-slate-300 hidden sm:inline">·</span>
                        <span className="font-medium text-slate-600 break-words">{q.topic}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px]">
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-bold">
                          {q.courseOutcome}
                        </span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                          {q.bloomsLevel}
                        </span>
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-800 font-bold border border-amber-200 rounded">
                          {q.marks} Marks
                        </span>
                        {q.reviewStatus && (
                          <span
                            className={`px-2 py-0.5 rounded font-bold border ${
                              q.reviewStatus === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : q.reviewStatus === 'REVISION_REQUESTED' || q.reviewStatus === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : q.reviewStatus === 'PENDING_HOD_REVIEW'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {q.reviewStatus.replace(/_/g, ' ')}
                          </span>
                        )}
                        {q.aiValidation && (
                          <span
                            className={`px-2 py-0.5 rounded font-bold border ${
                              q.aiValidation.overallScore >= 75
                                ? 'bg-teal-50 text-teal-800 border-teal-200'
                                : 'bg-orange-50 text-orange-800 border-orange-200'
                            }`}
                            title={`PG Suitability: ${q.aiValidation.pgSuitabilityScore}/100`}
                          >
                            AI {q.aiValidation.overallScore}/100
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm font-medium text-slate-900 leading-relaxed font-sans break-words">
                      {q.questionText}
                    </p>

                    {q.revisionFeedback && (
                      <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900">
                        <span className="font-bold">HOD Review Feedback:</span> {q.revisionFeedback}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Contributed by: <strong>{q.createdBy}</strong> ({q.creatorLecturerId})</span>
                        <span className="text-slate-300 hidden sm:inline">·</span>
                        <span>Date: <span className="font-mono">{q.createdAt}</span></span>
                        {q.version && (
                          <>
                            <span className="text-slate-300 hidden sm:inline">·</span>
                            <span className="font-mono font-semibold text-slate-700">v{q.version}</span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleValidateQuestion(q.id)}
                          disabled={validatingQuestionId === q.id}
                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded font-semibold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{validatingQuestionId === q.id ? 'Validating...' : 'Validate AI'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewModalQuestion(q)}
                          className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>HOD Review / v{q.version || 1}</span>
                        </button>
                        {q.solution && (
                          <button
                            onClick={() => setExpandedQuestionId(isExpanded ? null : q.id)}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                          >
                            <span>{isExpanded ? 'Hide Scheme of Valuation' : 'View Scheme of Valuation'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && q.solution && (
                      <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1 min-w-0">
                        <div className="font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                          Model Answer & Marking Scheme:
                        </div>
                        <p className="whitespace-pre-line text-slate-800 leading-relaxed font-sans break-words">{q.solution}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 8: FACULTY-WISE QUESTION CONTRIBUTION MATRIX
      ========================================================================= */}
      {activeSection === 'contributions' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                Section 8 Performance Matrix
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Faculty-Wise Question Bank Contribution Breakdown
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Monitor participation across modules (M1–M4), Bloom levels (L2–L4), and mandatory solutions attached.
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">Faculty Member</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Lecturer ID</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Assigned Courses</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Contributed</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Module Distribution (M1-M4)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Bloom Taxonomy (L2/L3/L4)</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Solutions Attached</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contributions.map((c) => {
                    const isZero = c.totalQuestions === 0;
                    return (
                      <tr
                        key={c.facultyId}
                        className={`hover:bg-slate-50/70 transition-colors ${
                          isZero ? 'bg-amber-50/30' : ''
                        }`}
                      >
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{c.facultyName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{c.email}</div>
                        </td>
                        <td className="py-3 px-3 font-mono font-medium text-slate-700">
                          {c.lecturerId}
                        </td>
                        <td className="py-3 px-3">
                          {c.assignedSubjects.length > 0 ? (
                            c.assignedSubjects.map((s, idx) => (
                              <div key={idx} className="text-slate-700 font-medium">
                                • {s}
                              </div>
                            ))
                          ) : (
                            <span className="text-slate-400 italic">None</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span
                            className={`font-mono font-bold text-sm tabular-nums ${
                              isZero ? 'text-amber-600' : 'text-slate-900'
                            }`}
                          >
                            {c.totalQuestions}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-700 tabular-nums">
                          M1:<strong>{c.moduleDistribution[1] || 0}</strong> · M2:<strong>{c.moduleDistribution[2] || 0}</strong> · M3:<strong>{c.moduleDistribution[3] || 0}</strong> · M4:<strong>{c.moduleDistribution[4] || 0}</strong>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-700 tabular-nums">
                          L2:<strong>{c.bloomDistribution['L2 - Understand'] || 0}</strong> · L3:<strong>{c.bloomDistribution['L3 - Apply'] || 0}</strong> · L4:<strong>{c.bloomDistribution['L4 - Analyze'] || 0}</strong>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="font-mono font-bold text-emerald-700 tabular-nums">
                            {c.questionsWithSolutions} / {c.totalQuestions}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {c.solutionCompletenessPercentage}%
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => {
                              setQbFacultyId(c.facultyId);
                              setActiveSection('questions');
                            }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 9: SUBJECT-WISE QUESTION AVAILABILITY
      ========================================================================= */}
      {activeSection === 'availability' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                Section 9 Exam Preparation Audit
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Subject-Wise Question Availability Matrix
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Verify that each MCA course has sufficient question bank reserves across every module for CIE (50M) and SEE (100M) paper generation.
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">Course</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Track</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Module 1</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Module 2</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Module 3</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Module 4</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Module 5</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Reserves</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Paper Generation Readiness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((s) => {
                    const sQuestions = questions.filter((q) => q.subjectId === s.id);
                    const m1Count = sQuestions.filter((q) => q.moduleId === 1).length;
                    const m2Count = sQuestions.filter((q) => q.moduleId === 2).length;
                    const m3Count = sQuestions.filter((q) => q.moduleId === 3).length;
                    const m4Count = sQuestions.filter((q) => q.moduleId === 4).length;
                    const m5Count = sQuestions.filter((q) => q.moduleId === 5).length;
                    const isReady = sQuestions.length >= 8 && m1Count >= 1 && m2Count >= 1;

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <span className="font-mono font-bold text-indigo-700 mr-2">{s.code}</span>
                          <span className="font-semibold text-slate-900">{s.name}</span>
                          <div className="text-[11px] text-slate-500">
                            Faculty: {s.assignedFacultyName || 'Unassigned'}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                          {s.specialization}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-800 tabular-nums">
                          {m1Count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-800 tabular-nums">
                          {m2Count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-800 tabular-nums">
                          {m3Count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-800 tabular-nums">
                          {m4Count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-800 tabular-nums">
                          {m5Count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-sm text-indigo-700 tabular-nums">
                          {sQuestions.length}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold ${
                              isReady
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {isReady ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Sufficient (Ready for Exams)</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Insufficient Content</span>
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 10: MODULE-WISE QUESTION MONITORING
      ========================================================================= */}
      {activeSection === 'modules' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                  Section 10 Syllabus Granularity
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  Module-Wise Question Bank Inspector
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select an MCA course and module number to inspect question availability and official topics.
                </p>
              </div>

              {/* Course & Module Selectors */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-xs w-full lg:w-auto min-w-0">
                <div className="min-w-0 w-full sm:w-auto">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Course</label>
                  <select
                    value={selectedModAnalysisSubjectId}
                    onChange={(e) => setSelectedModAnalysisSubjectId(e.target.value)}
                    className="w-full sm:w-auto sm:max-w-[280px] max-w-full min-w-0 px-3 py-1.5 border border-slate-300 rounded-md bg-white font-medium text-slate-800"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0 w-full sm:w-auto">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Module</label>
                  <select
                    value={selectedModAnalysisModuleNum}
                    onChange={(e) => setSelectedModAnalysisModuleNum(parseInt(e.target.value, 10))}
                    className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 border border-slate-300 rounded-md bg-white font-medium text-slate-800 font-mono"
                  >
                    <option value={1}>Module 1</option>
                    <option value={2}>Module 2</option>
                    <option value={3}>Module 3</option>
                    <option value={4}>Module 4</option>
                    <option value={5}>Module 5</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Selected Module Detail Banner */}
            {(() => {
              const currentSubj = subjects.find((s) => s.id === selectedModAnalysisSubjectId);
              const currentMod = currentSubj?.modules.find((m) => m.moduleNumber === selectedModAnalysisModuleNum);
              const modQuestions = questions.filter(
                (q) => q.subjectId === selectedModAnalysisSubjectId && q.moduleId === selectedModAnalysisModuleNum
              );

              return (
                <div className="space-y-4 min-w-0">
                  <div className="p-3.5 sm:p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs min-w-0 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900 break-words">
                        {currentSubj?.code} · Module {selectedModAnalysisModuleNum}: {currentMod?.title || `Module ${selectedModAnalysisModuleNum}`}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {currentSubj?.syllabusPdfUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingSyllabusPdf({
                                url: resolvePreviewPdfUrl(currentSubj.syllabusPdfUrl!),
                                title: currentSubj.syllabusPdfName || `${currentSubj.code} Official Syllabus PDF`,
                                code: currentSubj.code,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-indigo-50 text-indigo-700 rounded border border-indigo-200 font-semibold text-[11px] cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Preview Syllabus PDF</span>
                          </button>
                        )}
                        <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {modQuestions.length} Questions Available
                        </span>
                      </div>
                    </div>

                    <div className="text-slate-600">
                      <span className="font-semibold text-slate-700">Official Curriculum Topics:</span>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {currentMod?.officialTopics.map((t, idx) => (
                          <span key={idx} className="bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px] text-slate-700 break-words">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Separate Course Outcomes Group (4 COs: CO1–CO4, decoupled from 5 Modules) */}
                  {currentSubj && (() => {
                    const separateCOs = getSeparateCourseOutcomes(currentSubj);
                    return (
                      <div className="p-3.5 sm:p-4 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-2.5 text-xs min-w-0 overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                            <Award className="w-4 h-4 text-indigo-600 shrink-0" />
                            <span>Course Outcomes ({separateCOs.length} COs — Separate from {currentSubj.modules.length} Modules)</span>
                          </span>
                          <span className="text-[10px] font-mono font-bold bg-white text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                            OBE CO1–CO4
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {separateCOs.map((co) => (
                            <div key={co.code} className="p-2.5 bg-white border border-indigo-100 rounded-md flex items-start gap-2 min-w-0">
                              <span className="font-mono font-bold text-[11px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200 shrink-0">
                                {co.code}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] text-slate-800 leading-snug break-words">{co.description}</p>
                                <span className="text-[10px] font-mono text-slate-500">{co.rbtLevel}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Questions List for this Module */}
                  <div className="space-y-3 min-w-0">
                    {modQuestions.length === 0 ? (
                      <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-lg text-center text-xs text-slate-500">
                        No questions in question bank for this module yet. Assign faculty to add questions.
                      </div>
                    ) : (
                      modQuestions.map((q) => (
                        <div key={q.id} className="p-3.5 bg-white border border-slate-200 rounded-lg shadow-xs space-y-2 text-xs min-w-0 overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                            <span className="font-semibold text-slate-800 break-words">{q.topic}</span>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] shrink-0">
                              <span className="text-indigo-700 font-bold">{q.courseOutcome}</span>
                              <span>{q.bloomsLevel}</span>
                              <span className="font-bold text-slate-900">{q.marks}M</span>
                            </div>
                          </div>
                          <p className="font-medium text-slate-900 text-xs leading-relaxed break-words">{q.questionText}</p>
                          {q.solution && (
                            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700 break-words">
                              <span className="font-semibold text-slate-900">Model Solution: </span>
                              <span>{q.solution}</span>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 11: CO AND BLOOM'S TAXONOMY MONITORING
      ========================================================================= */}
      {activeSection === 'coBloom' && (
        <div className="space-y-6 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-5 min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                  Section 11 Outcome-Based Education (OBE)
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  Course Outcomes (CO) & Bloom's Taxonomy Distribution
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verify balance across Bloom levels (L2 Understand, L3 Apply, L4 Analyze) and the 4 Course Outcomes (CO1 to CO4).
                </p>
              </div>

              <select
                value={coAnalysisSubjectId}
                onChange={(e) => setCoAnalysisSubjectId(e.target.value)}
                className="w-full sm:w-auto sm:max-w-[300px] max-w-full min-w-0 px-3 py-1.5 border border-slate-300 rounded-md bg-white text-xs font-medium text-slate-800"
              >
                <option value="all">All Department Courses Combined</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                ))}
              </select>
            </div>

            {(() => {
              const targetQuestions = coAnalysisSubjectId === 'all'
                ? questions
                : questions.filter((q) => q.subjectId === coAnalysisSubjectId);

              const coCounts: Record<string, number> = { CO1: 0, CO2: 0, CO3: 0, CO4: 0 };
              const bloomCounts: Record<string, number> = {
                'L1 - Remember': 0,
                'L2 - Understand': 0,
                'L3 - Apply': 0,
                'L4 - Analyze': 0,
                'L5 - Evaluate': 0,
                'L6 - Create': 0,
              };

              targetQuestions.forEach((q) => {
                if (coCounts[q.courseOutcome] !== undefined) {
                  coCounts[q.courseOutcome]++;
                } else {
                  coCounts[q.courseOutcome] = (coCounts[q.courseOutcome] || 0) + 1;
                }

                if (bloomCounts[q.bloomsLevel] !== undefined) {
                  bloomCounts[q.bloomsLevel]++;
                }
              });

              const total = targetQuestions.length || 1;

              return (
                <div className="space-y-6 text-xs">
                  {/* Visual Distribution Grids */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Bloom Taxonomy Spread */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center justify-between">
                        <span>Bloom's Revised Taxonomy Spread</span>
                        <span className="font-mono text-slate-500 text-[11px]">{targetQuestions.length} Questions</span>
                      </h4>

                      <div className="space-y-2.5">
                        {Object.entries(bloomCounts).map(([bLevel, count]) => {
                          const pct = Math.round((count / total) * 100);
                          return (
                            <div key={bLevel} className="space-y-1">
                              <div className="flex justify-between font-medium">
                                <span className="text-slate-800">{bLevel}</span>
                                <span className="font-mono text-slate-600">{count} ({pct}%)</span>
                              </div>
                              <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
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

                    {/* Course Outcomes Spread */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                      <h4 className="font-bold text-slate-900 text-xs flex items-center justify-between">
                        <span>Course Outcomes (CO) Spread</span>
                        <span className="font-mono text-slate-500 text-[11px]">Target: Uniform Coverage</span>
                      </h4>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-2">
                        {['CO1', 'CO2', 'CO3', 'CO4'].map((co) => (
                          <div key={co} className="p-2.5 bg-white border border-slate-200 rounded-md">
                            <span className="font-mono font-bold text-slate-700 block text-[11px]">{co}</span>
                            <span className="font-mono font-bold text-base text-indigo-700 block mt-0.5">
                              {coCounts[co] || 0}
                            </span>
                            <span className="text-[10px] text-slate-400">Questions</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 13: HOD PROFILE
      ========================================================================= */}
      {activeSection === 'profile' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-xs max-w-2xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-100 pb-5">
            <img
              src="/assets/aistudio/image_57b78a07.png"
              alt="SJBIT Institutional Logo"
              className="h-14 sm:h-16 w-auto object-contain shrink-0 self-start sm:self-center"
              referrerPolicy="no-referrer"
            />
            <div>
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                Official Department Head
              </span>
              <h3 className="text-xl font-bold text-slate-900 mt-1">
                {currentUser.name}
              </h3>
              <p className="text-xs text-slate-500">
                Professor & Head of Department · Department of Master of Computer Applications
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-slate-500 block text-[11px]">Lecturer ID (10-Digit):</span>
              <span className="font-mono font-bold text-indigo-700 text-sm mt-0.5 block">{currentUser.lecturerId}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-slate-500 block text-[11px]">Academic Year:</span>
              <span className="font-mono font-bold text-slate-800 text-sm mt-0.5 block">{currentUser.academicYear}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-slate-500 block text-[11px]">Official Email:</span>
              <span className="font-mono text-slate-800 text-xs mt-0.5 block break-all">{currentUser.email}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-slate-500 block text-[11px]">Office Phone / Extension:</span>
              <span className="font-mono text-slate-800 text-xs mt-0.5 block">{currentUser.phone || '+91 80 2861 2445 / Ext 201'}</span>
            </div>
          </div>

          <div className="p-4 bg-indigo-50/40 border border-indigo-200 rounded-lg space-y-2 text-xs">
            <h4 className="font-bold text-indigo-950 text-xs flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>HOD Responsibilities & Academic Governance</span>
            </h4>
            <ul className="list-disc pl-5 space-y-1 text-slate-700">
              <li>Manage departmental faculty members and subject allocations.</li>
              <li>Monitor question-bank completeness, Bloom level balance, and Course Outcomes.</li>
              <li>Supervise Continuous Internal Evaluation (CIE) and Semester End Examination (SEE) preparation.</li>
              <li>Audit syllabus coverage reports and maintain institutional examination standards.</li>
            </ul>
          </div>
        </div>
      )}

      {/* =========================================================================
          AI QUESTION BANK ANALYTICS & SYLLABUS COVERAGE REPORTS
      ========================================================================= */}
      {activeSection === 'aiAnalytics' && (
        <QuestionBankAnalyticsPanel
          subjects={subjects}
          questions={questions}
          onQuestionsUpdated={loadData}
        />
      )}

      {/* =========================================================================
          SEMANTIC ALTERNATIVE ANSWER EVALUATION & FACULTY APPROVAL
      ========================================================================= */}
      {activeSection === 'evaluation' && (
        <AnswerEvaluationPanel
          subjects={subjects}
          questions={questions}
          onSolutionUpdated={loadData}
        />
      )}

      {/* =========================================================================
          MODALS FOR FACULTY MANAGEMENT
      ========================================================================= */}

      {/* 1. Add Faculty Member Modal */}
      {showAddFacultyModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Add New MCA Faculty Member</h3>
              </div>
              <button
                onClick={() => setShowAddFacultyModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddFaculty} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              {addFacError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{addFacError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Ramesh Kumar"
                  value={newFacName}
                  onChange={(e) => setNewFacName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Employee ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 122601288"
                    value={newFacEmpId}
                    onChange={(e) => setNewFacEmpId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Designation
                  </label>
                  <select
                    value={newFacDesignation}
                    onChange={(e) => setNewFacDesignation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Asst. Professor">Asst. Professor</option>
                    <option value="Associate Professor">Associate Professor</option>
                    <option value="Professor">Professor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Official Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. rameshkumar@sjbit.edu.in"
                  value={newFacEmail}
                  onChange={(e) => setNewFacEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={newFacPhone}
                  onChange={(e) => setNewFacPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-1">
                <div className="font-semibold flex items-center gap-1.5 text-[11px]">
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                  <span>Automatic 6-Digit Temporary Password Generation</span>
                </div>
                <p className="text-[11px] text-amber-800">
                  A random 6-digit temporary password will be generated for their first login. It will be displayed to you on the next screen so you can share it with them.
                </p>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddFacultyModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium transition-colors cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingFac}
                  className="w-full sm:w-auto px-5 py-2 bg-[#D9531E] hover:bg-[#b84214] disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isAddingFac ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>Create Faculty Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Newly Created Credentials Display (Shown Once to HOD) */}
      {createdCredentialsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-emerald-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                <h3 className="font-bold text-sm">Faculty Account Created</h3>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2.5">
                <div>
                  <span className="text-[11px] text-slate-500 block">Faculty Name:</span>
                  <span className="font-bold text-sm text-slate-900">{createdCredentialsModal.name}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[11px] text-slate-500 block">Employee ID (Login ID):</span>
                    <span className="font-mono font-bold text-indigo-700 text-xs">{createdCredentialsModal.employeeId}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block">Designation:</span>
                    <span className="text-slate-800 font-medium text-xs">{createdCredentialsModal.designation}</span>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Official Email:</span>
                  <span className="font-mono text-slate-800 text-xs break-all">{createdCredentialsModal.email}</span>
                </div>
              </div>

              {/* 6-Digit Temporary Password Highlight Box */}
              <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl space-y-2 text-center">
                <span className="text-xs font-semibold text-amber-900 uppercase tracking-wider block">
                  6-Digit Temporary Password
                </span>
                <div className="font-mono font-black text-3xl tracking-widest text-slate-900 py-1">
                  {createdCredentialsModal.tempPass}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = `SJBIT PaperGenAI Faculty Login Credentials:\nName: ${createdCredentialsModal.name}\nEmployee ID / Login ID: ${createdCredentialsModal.employeeId}\nEmail: ${createdCredentialsModal.email}\nTemporary Password: ${createdCredentialsModal.tempPass}\n(Please change password upon initial login)`;
                    navigator.clipboard.writeText(text);
                    showNotification('Credentials copied to clipboard!');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-200/80 hover:bg-amber-300 text-amber-900 font-semibold rounded-md transition-colors text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Login Credentials</span>
                </button>
              </div>

              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px] leading-relaxed">
                <strong>Important Notice:</strong> This 6-digit temporary password is only displayed once to the HOD. Please share it securely with {createdCredentialsModal.name}. When they log in, the system will prompt them to set their permanent password.
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setCreatedCredentialsModal(null)}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Done & Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Reset Password Modal (Shows newly generated 6-digit temporary password) */}
      {resetPasswordModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-amber-600 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-amber-200" />
                <h3 className="font-bold text-sm">Temporary Password Reset</h3>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <p className="text-slate-600">
                A new 6-digit temporary password has been generated for <strong>{resetPasswordModal.facultyName}</strong> (ID: {resetPasswordModal.employeeId}).
              </p>

              <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl space-y-2 text-center">
                <span className="text-xs font-semibold text-amber-900 uppercase tracking-wider block">
                  New 6-Digit Temporary Password
                </span>
                <div className="font-mono font-black text-3xl tracking-widest text-slate-900 py-1">
                  {resetPasswordModal.tempPass}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(resetPasswordModal.tempPass);
                    showNotification('Password copied to clipboard!');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-200/80 hover:bg-amber-300 text-amber-900 font-semibold rounded-md transition-colors text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Password</span>
                </button>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-[11px]">
                The faculty member must enter this 6-digit password to log in, after which they will be required to update to a permanent password.
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setResetPasswordModal(null)}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Done & Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Edit Faculty Details Modal */}
      {editingFaculty && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Edit Faculty Member Details</h3>
              </div>
              <button
                onClick={() => setEditingFaculty(null)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditFaculty} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              {editFacError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{editFacError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editFacName}
                  onChange={(e) => setEditFacName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Designation
                  </label>
                  <select
                    value={editFacDesignation}
                    onChange={(e) => setEditFacDesignation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Asst. Professor">Asst. Professor</option>
                    <option value="Associate Professor">Associate Professor</option>
                    <option value="Professor">Professor</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Account Status
                  </label>
                  <select
                    value={editFacStatus}
                    onChange={(e) => setEditFacStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Official Email Address
                </label>
                <input
                  type="email"
                  required
                  value={editFacEmail}
                  onChange={(e) => setEditFacEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editFacPhone}
                  onChange={(e) => setEditFacPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingFaculty(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium transition-colors cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditFac}
                  className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isSavingEditFac ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Edit Subject: {editingSubject.code}</h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-300">Update curriculum details, specialization track, and faculty assignment</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="text-slate-400 hover:text-white cursor-pointer p-1"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditSubject} className="p-4 sm:p-6 space-y-3 sm:space-y-4 text-xs overflow-y-auto">
              {editSubjError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{editSubjError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Course Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 25MCAT301"
                    value={editSubjCode}
                    onChange={(e) => setEditSubjCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Semester <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editSubjSem}
                    onChange={(e) => setEditSubjSem(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value={1}>Semester 1</option>
                    <option value={2}>Semester 2</option>
                    <option value={3}>Semester 3</option>
                    <option value={4}>Semester 4</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Course Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cloud Computing and Enterprise Architecture"
                  value={editSubjName}
                  onChange={(e) => setEditSubjName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              {/* Subject Type & Specialization Selector */}
              <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="block font-semibold text-slate-700">
                  Subject Classification Type <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubjType('COMMON');
                      setEditSubjSpec('Common');
                      setEditSubjCategory('Essential / Common');
                    }}
                    className={`py-2 px-3 rounded-md font-semibold text-xs border text-center transition-all cursor-pointer ${
                      editSubjType === 'COMMON'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-400 ring-2 ring-emerald-500/20'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ✓ Common Subject (All Students)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubjType('SPECIALIZATION');
                      setEditSubjCategory('Specialization-Specific');
                      if (editSubjSpec === 'Common' && departmentSpecializations.length > 0) {
                        setEditSubjSpec(departmentSpecializations[0]);
                      }
                    }}
                    className={`py-2 px-3 rounded-md font-semibold text-xs border text-center transition-all cursor-pointer ${
                      editSubjType === 'SPECIALIZATION'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-400 ring-2 ring-indigo-500/20'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ★ Specialization-Specific Subject
                  </button>
                </div>

                {editSubjType === 'COMMON' ? (
                  <p className="text-[11px] text-emerald-700">
                    This subject is part of the common core curriculum and will be automatically visible to all enrolled MCA Semester {editSubjSem} students.
                  </p>
                ) : (
                  <div className="space-y-1 pt-1">
                    <label className="block font-semibold text-slate-700 text-[11px]">
                      Designated Specialization Track <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={editSubjSpec}
                      onChange={(e) => setEditSubjSpec(e.target.value)}
                      className="w-full px-3 py-2 border border-indigo-300 bg-white rounded-md font-semibold text-indigo-900"
                    >
                      {departmentSpecializations.map((spec) => (
                        <option key={spec} value={spec}>{spec} Specialization Track</option>
                      ))}
                    </select>
                    <p className="text-[11px] text-indigo-700">
                      Only students enrolled in this exact specialization will be able to see and access this subject.
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Credits</label>
                  <select
                    value={editSubjCredits}
                    onChange={(e) => setEditSubjCredits(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value={2}>2 Credits</option>
                    <option value={3}>3 Credits</option>
                    <option value={4}>4 Credits</option>
                    <option value={5}>5 Credits</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Curriculum Category</label>
                  <select
                    value={editSubjCategory}
                    onChange={(e) => setEditSubjCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {editSubjType === 'COMMON' ? (
                      <>
                        <option value="Essential / Common">Essential / Common</option>
                        <option value="Open Elective">Open Elective</option>
                        <option value="Laboratory">Laboratory</option>
                      </>
                    ) : (
                      <>
                        <option value="Specialization-Specific">Specialization-Specific</option>
                        <option value="Professional Elective">Professional Elective</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Assigned Faculty Selector */}
              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 mb-1">
                  Assigned Faculty Teacher
                </label>
                <select
                  value={editSubjFacultyId}
                  onChange={(e) => setEditSubjFacultyId(e.target.value)}
                  className="w-full max-w-full min-w-0 px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  <option value="">-- No Faculty Assigned (Unassigned) --</option>
                  {facultyUsers.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.lecturerId || f.employeeId || 'ID: ' + f.id.slice(0, 6)}) — {f.designation || 'Faculty'}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Assigning or changing faculty updates departmental allocations and faculty paper generation access.
                </p>
              </div>

              {/* Permanent Syllabus Document & Outline */}
              <div className="space-y-2 p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Permanent Official Syllabus & Outline</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Syllabus PDF Document</label>
                    <input
                      type="text"
                      placeholder="Syllabus PDF File Name"
                      value={editSubjSyllabusPdfName}
                      onChange={(e) => setEditSubjSyllabusPdfName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">PDF Path / URL</label>
                    <input
                      type="text"
                      placeholder="PDF URL path"
                      value={editSubjSyllabusPdfUrl}
                      onChange={(e) => setEditSubjSyllabusPdfUrl(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono text-[11px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Covered Syllabus Content / Modules Text
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Module 1: Title\n- Topic A\n- Topic B\n\nModule 2: Title..."
                    value={editSubjRawSyllabus}
                    onChange={(e) => setEditSubjRawSyllabus(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded text-[11px] font-mono bg-white leading-relaxed text-slate-800"
                  />
                  <p className="text-[10px] text-indigo-700 mt-0.5">
                    ✓ Once saved, this syllabus is permanently linked to this subject. Faculty will not be asked to re-upload syllabus when generating question papers.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer font-medium text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditSubj}
                  className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isSavingEditSubj ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Subject Modal */}
      {showAddSubjectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="font-bold text-sm sm:text-base">Add New Subject to MCA Department</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSubjectModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubject} className="p-4 sm:p-6 space-y-3 sm:space-y-4 text-xs overflow-y-auto">
              {addSubjectError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{addSubjectError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Course Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 25MCAT301"
                    value={newSubjCode}
                    onChange={(e) => setNewSubjCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={newSubjSem}
                    onChange={(e) => setNewSubjSem(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value={1}>Semester 1</option>
                    <option value={2}>Semester 2</option>
                    <option value={3}>Semester 3</option>
                    <option value={4}>Semester 4</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Course Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cloud Computing and Enterprise Architecture"
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              {/* Subject Type & Specialization Selector */}
              <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="block font-semibold text-slate-700">
                  Subject Classification Type <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewSubjType('COMMON');
                      setNewSubjSpec('Common');
                      setNewSubjCategory('Essential / Common');
                    }}
                    className={`py-2 px-3 rounded-md font-semibold text-xs border text-center transition-all cursor-pointer ${
                      newSubjType === 'COMMON'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-400 ring-2 ring-emerald-500/20'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ✓ Common Subject (All Students)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewSubjType('SPECIALIZATION');
                      setNewSubjCategory('Specialization-Specific');
                      if (newSubjSpec === 'Common' && departmentSpecializations.length > 0) {
                        setNewSubjSpec(departmentSpecializations[0]);
                      }
                    }}
                    className={`py-2 px-3 rounded-md font-semibold text-xs border text-center transition-all cursor-pointer ${
                      newSubjType === 'SPECIALIZATION'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-400 ring-2 ring-indigo-500/20'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ★ Specialization-Specific Subject
                  </button>
                </div>

                {newSubjType === 'COMMON' ? (
                  <p className="text-[11px] text-emerald-700">
                    This subject is part of the common core curriculum and will be automatically visible to all enrolled MCA Semester {newSubjSem} students.
                  </p>
                ) : (
                  <div className="space-y-1 pt-1">
                    <label className="block font-semibold text-slate-700 text-[11px]">
                      Designated Specialization Track <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={newSubjSpec}
                      onChange={(e) => setNewSubjSpec(e.target.value)}
                      className="w-full px-3 py-2 border border-indigo-300 bg-white rounded-md font-semibold text-indigo-900"
                    >
                      {departmentSpecializations.map((spec) => (
                        <option key={spec} value={spec}>{spec} Specialization Track</option>
                      ))}
                    </select>
                    <p className="text-[11px] text-indigo-700">
                      Only students enrolled in this exact specialization will be able to see and access this subject.
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Credits</label>
                  <select
                    value={newSubjCredits}
                    onChange={(e) => setNewSubjCredits(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value={2}>2 Credits</option>
                    <option value={3}>3 Credits</option>
                    <option value={4}>4 Credits</option>
                    <option value={5}>5 Credits</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Curriculum Category</label>
                  <select
                    value={newSubjCategory}
                    onChange={(e) => setNewSubjCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {newSubjType === 'COMMON' ? (
                      <>
                        <option value="Essential / Common">Essential / Common</option>
                        <option value="Open Elective">Open Elective</option>
                        <option value="Laboratory">Laboratory</option>
                      </>
                    ) : (
                      <>
                        <option value="Specialization-Specific">Specialization-Specific</option>
                        <option value="Professional Elective">Professional Elective</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Permanent Syllabus Document & Outline */}
              <div className="space-y-2 p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Permanent Official Syllabus & Outline</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Syllabus PDF Document</label>
                    <input
                      type="text"
                      placeholder="e.g. 25MCAT301_Syllabus.pdf"
                      value={newSubjSyllabusPdfName}
                      onChange={(e) => setNewSubjSyllabusPdfName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">PDF Path / Asset URL</label>
                    <input
                      type="text"
                      value={newSubjSyllabusPdfUrl}
                      onChange={(e) => setNewSubjSyllabusPdfUrl(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono text-[11px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Syllabus Modules / Topics Outline (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Module 1: Title\n- Topic A\n- Topic B\n\nModule 2: Title..."
                    value={newSubjRawSyllabus}
                    onChange={(e) => setNewSubjRawSyllabus(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded text-[11px] font-mono bg-white leading-relaxed text-slate-800"
                  />
                  <p className="text-[10px] text-indigo-700 mt-0.5">
                    ✓ Syllabus stored permanently in database. Faculty will not need to re-upload syllabus when generating question papers.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddSubjectModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingSubject}
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAddingSubject ? 'Adding...' : 'Add Subject'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Subject Confirmation Modal */}
      {subjectToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-rose-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-200 shrink-0" />
                <h3 className="font-bold text-base">Delete Subject</h3>
              </div>
              <button
                type="button"
                onClick={() => setSubjectToDelete(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                Are you sure you want to delete <strong className="font-bold">{subjectToDelete.code} - {subjectToDelete.name}</strong> from the MCA Department?
              </div>

              <label className="flex items-start gap-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceDeleteSubject}
                  onChange={(e) => setForceDeleteSubject(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <span className="text-[11px] text-amber-900 leading-tight">
                  <strong>Force delete:</strong> Delete subject and revoke allocations even if questions exist in the question bank.
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSubjectToDelete(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteSubject}
                  disabled={isDeletingSubject}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingSubject ? 'Deleting...' : 'Confirm & Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Faculty Confirmation Modal */}
      {facultyToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-rose-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-200 shrink-0" />
                <h3 className="font-bold text-base">Delete Faculty Member</h3>
              </div>
              <button
                type="button"
                onClick={() => setFacultyToDelete(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                Are you sure you want to delete <strong className="font-bold">{facultyToDelete.name}</strong> ({facultyToDelete.designation || 'Faculty Member'}) from the MCA Department?
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-1">
                <p className="font-semibold">⚠️ Deletion Details & Impact:</p>
                <p>• Employee ID: <span className="font-mono font-bold">{facultyToDelete.employeeId || facultyToDelete.lecturerId}</span></p>
                <p>• Official Email: <span className="font-mono break-all">{facultyToDelete.email}</span></p>
                <p>• Department portal credentials and access privileges will be permanently revoked.</p>
                <p>• All active subject allocations will be cleanly unlinked.</p>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isDeletingFaculty}
                  onClick={() => setFacultyToDelete(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingFaculty}
                  onClick={() => handleDeleteFaculty(facultyToDelete.id)}
                  className="w-full sm:w-auto px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingFaculty ? 'Deleting...' : 'Confirm Delete Faculty'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload & Analyze Syllabus PDF Modal */}
      {uploadingSyllabusForSubj && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Upload className="w-5 h-5 text-indigo-400 shrink-0" />
                <h3 className="font-bold text-sm sm:text-base truncate">Upload & Analyze Syllabus ({uploadingSyllabusForSubj.code})</h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadingSyllabusForSubj(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSyllabusPdf} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="font-bold text-slate-900">{uploadingSyllabusForSubj.name}</div>
                <div className="text-[11px] font-mono text-slate-500">
                  Code: {uploadingSyllabusForSubj.code} · Sem {uploadingSyllabusForSubj.semester} · {uploadingSyllabusForSubj.specialization}
                </div>
                <p className="text-[11px] text-emerald-700 font-medium pt-1">
                  Uploaded syllabus PDFs are stored on the institutional server, automatically analyzed into 5 Curriculum Modules + 4 Course Outcomes (CO1–CO4), and reflected live in the Student Dashboard.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Syllabus Document Name
                </label>
                <input
                  type="text"
                  required
                  value={manualSyllabusPdfName}
                  onChange={(e) => setManualSyllabusPdfName(e.target.value)}
                  placeholder="e.g. SJBIT_MCA_Official_Syllabus_2025-2026.pdf"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Upload PDF File or Select Official Syllabus
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setManualSyllabusPdfName(file.name);
                      setHasSelectedNewPdfFile(true);
                      setManualSyllabusRawText('');
                      setIsReadingPdfFile(true);
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setManualSyllabusPdfUrl(reader.result);
                        }
                      };
                      reader.onloadend = () => {
                        setIsReadingPdfFile(false);
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="w-full p-2 border border-slate-300 rounded-md bg-slate-50 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Syllabus Text / Module Breakdown <span className="font-normal text-slate-400">(Optional — leave blank to auto-scan PDF)</span>
                </label>
                <textarea
                  rows={4}
                  value={manualSyllabusRawText}
                  onChange={(e) => setManualSyllabusRawText(e.target.value)}
                  placeholder="Paste full syllabus text (Module 1..5 & CO1..CO4) if uploading a scanned/image PDF so every topic & CO updates accurately in Curriculum Modules & Student Dashboard..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono text-[11px] bg-white"
                />
              </div>

              <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-lg space-y-2">
                <span className="font-bold text-indigo-950 block">Or Use Institutional Syllabus Archive:</span>
                <button
                  type="button"
                  onClick={() => {
                    setManualSyllabusPdfUrl('/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf');
                    setManualSyllabusPdfName('SJBIT_MCA_Second_Year_Syllabus_Book_2025.pdf');
                    setHasSelectedNewPdfFile(true);
                  }}
                  className="w-full text-left p-2 bg-white rounded border border-indigo-200 hover:border-indigo-400 transition-colors flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-mono text-[11px] text-slate-800">SJBIT MCA 2nd Year Syllabus Book (2025/2026)</span>
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-1.5 py-0.5 rounded shrink-0">Attach Official</span>
                </button>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadingSyllabusForSubj(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingSyllabusPdf || isReadingPdfFile}
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {isReadingPdfFile
                      ? 'Reading PDF File...'
                      : isSavingSyllabusPdf
                      ? 'Uploading & Analyzing...'
                      : 'Upload & Analyze Into Curriculum Modules'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Syllabus PDF Modal (Reliable Cross-Browser Preview) */}
      <PdfPreviewModal
        isOpen={Boolean(viewingSyllabusPdf)}
        url={viewingSyllabusPdf?.url || ''}
        title={viewingSyllabusPdf?.title || 'Official Syllabus PDF'}
        subtitle={viewingSyllabusPdf ? `Course: ${viewingSyllabusPdf.code}` : undefined}
        onClose={() => setViewingSyllabusPdf(null)}
      />

      {/* Revoke Assignment Confirmation Modal */}
      {assignmentToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-rose-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-200 shrink-0" />
                <h3 className="font-bold text-base">Revoke Course Assignment</h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignmentToDelete(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                Are you sure you want to revoke the course assignment for{' '}
                <strong className="font-bold">"{assignmentToDelete.subjectName}"</strong> ({assignmentToDelete.subjectCode}) currently allocated to{' '}
                <strong className="font-bold">{assignmentToDelete.facultyName}</strong>?
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssignmentToDelete(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRemoveAssignment}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Confirm Revoke</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Question Workflow Review & Version History Modal */}
      {reviewModalQuestion && (
        <WorkflowReviewModal
          question={reviewModalQuestion}
          userRole="HOD"
          onClose={() => setReviewModalQuestion(null)}
          onUpdated={(updatedQ) => {
            setQuestions((prev) => prev.map((item) => (item.id === updatedQ.id ? updatedQ : item)));
            setReviewModalQuestion(updatedQ);
            showNotification(`Workflow updated (${updatedQ.reviewStatus}) for v${updatedQ.version || 1}.`);
          }}
        />
      )}

      {/* In-App Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-4 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
      </div>
    </div>
  );
};
