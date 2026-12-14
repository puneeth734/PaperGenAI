/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Department,
  User,
  Subject,
  StudentPromotionRecord,
  FacultyAssignment,
  ModuleDefinition,
  CourseOutcome,
  GeneratedQuestionPaper,
  QuestionBankItem,
  ExamBlueprint,
} from '../../types/index.ts';
import {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Search,
  Filter,
  Plus,
  Edit3,
  Trash2,
  Eye,
  Check,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  X,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  Lock,
  KeyRound,
  UserPlus,
  FolderTree,
  BookMarked,
  Phone,
  Mail,
  Calendar,
  History,
  SlidersHorizontal,
  Power,
  RotateCcw,
  UserCheck,
  FileText,
  BarChart3,
  Scale,
  Sparkles,
  Layers,
} from 'lucide-react';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { getPaperCieInfo } from '../../utils/cieUtils.ts';
import { PdfPreviewModal } from '../common/PdfPreviewModal.tsx';
import { OfficialPaperPrintView } from '../faculty/OfficialPaperPrintView.tsx';
import { GeneratePaperWorkflow } from '../faculty/GeneratePaperWorkflow.tsx';
import { HODBatchSEEPaperGen } from '../hod/HODBatchSEEPaperGen.tsx';
import { QuestionBankAnalyticsPanel } from '../analytics/QuestionBankAnalyticsPanel.tsx';
import { getSeparateCourseOutcomes, resolvePreviewPdfUrl } from '../../utils/syllabusUtils.ts';

interface Props {
  currentUser: User;
}

interface AdminSummary {
  totalDepartments: number;
  totalStudents: number;
  totalActiveStudents: number;
  totalFaculty: number;
  totalHODs: number;
  totalSubjects: number;
  departmentStudentCounts: {
    departmentId: string;
    departmentCode: string;
    departmentName: string;
    count: number;
    activeCount: number;
  }[];
  departmentFacultyCounts: {
    departmentId: string;
    departmentCode: string;
    departmentName: string;
    count: number;
  }[];
  semesterStudentCounts: Record<number, number>;
  departmentSubjectCounts: {
    departmentId: string;
    departmentCode: string;
    departmentName: string;
    count: number;
  }[];
}

type AdminSection =
  | 'overview'
  | 'generatePaper'
  | 'paperSecurity'
  | 'analytics'
  | 'departments'
  | 'students'
  | 'faculty'
  | 'subjects'
  | 'assignments'
  | 'academic'
  | 'promotion';

export const AdminDashboard: React.FC<Props> = ({ currentUser }) => {
  // Navigation State
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [adminPaperGenMode, setAdminPaperGenMode] = useState<'blueprint' | 'batch'>('blueprint');

  // Core Data State
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assignments, setAssignments] = useState<FacultyAssignment[]>([]);
  const [promotionHistory, setPromotionHistory] = useState<StudentPromotionRecord[]>([]);
  const [paperHistory, setPaperHistory] = useState<GeneratedQuestionPaper[]>([]);
  const [blueprints, setBlueprints] = useState<ExamBlueprint[]>([]);
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [viewingAdminPaper, setViewingAdminPaper] = useState<GeneratedQuestionPaper | null>(null);
  const [paperActionBusyId, setPaperActionBusyId] = useState<string | null>(null);
  const [paperFeedbackNote, setPaperFeedbackNote] = useState<Record<string, string>>({});
  const [perPaperPasscodeInputs, setPerPaperPasscodeInputs] = useState<Record<string, string>>({});
  const [openPasscodeEditorId, setOpenPasscodeEditorId] = useState<string | null>(null);
  const [savingPasscodePaperId, setSavingPasscodePaperId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Global Notification Messages
  const [successToast, setSuccessToast] = useState('');
  const [errorToast, setErrorToast] = useState('');

  const showSuccess = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(''), 4500);
  };

  const showError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(''), 5500);
  };

  // ==========================================
  // 1. DATA REFRESH FROM DATABASE
  // ==========================================
  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [sumRes, deptsRes, usersRes, subjsRes, faRes, promoRes, papersRes, qRes, bpRes] = await Promise.all([
        fetch('/api/admin/summary', { credentials: 'include' }),
        fetch('/api/departments', { credentials: 'include' }),
        fetch('/api/users', { credentials: 'include' }),
        fetch('/api/subjects', { credentials: 'include' }),
        fetch('/api/faculty-assignments', { credentials: 'include' }),
        fetch('/api/promotion-history', { credentials: 'include' }),
        fetch('/api/paper/history?collectionOnly=true', { credentials: 'include' }),
        fetch('/api/questions', { credentials: 'include' }),
        fetch('/api/blueprints', { credentials: 'include' }),
      ]);

      const [sumData, deptsData, usersData, subjsData, faData, promoData, papersData, qData, bpData] = await Promise.all([
        sumRes.ok ? sumRes.json() : null,
        deptsRes.ok ? deptsRes.json() : [],
        usersRes.ok ? usersRes.json() : [],
        subjsRes.ok ? subjsRes.json() : [],
        faRes.ok ? faRes.json() : [],
        promoRes.ok ? promoRes.json() : [],
        papersRes.ok ? papersRes.json() : [],
        qRes.ok ? qRes.json() : [],
        bpRes.ok ? bpRes.json() : [],
      ]);

      setSummary(sumData);
      setDepartments(Array.isArray(deptsData) ? deptsData : []);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setSubjects(Array.isArray(subjsData) ? subjsData : []);
      setAssignments(Array.isArray(faData) ? faData : []);
      setPromotionHistory(Array.isArray(promoData) ? promoData : []);
      setPaperHistory(Array.isArray(papersData) ? papersData : []);
      setQuestions(Array.isArray(qData) ? qData : []);
      setBlueprints(Array.isArray(bpData) ? bpData : []);

      if (!sumRes.ok || !usersRes.ok) {
        showError('Unable to load protected administrative records. Please sign in again.');
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
      showError('Failed to synchronize data from database.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePerPaperPasscode = async (paperId: string) => {
    const trimmed = (perPaperPasscodeInputs[paperId] || '').trim();
    if (trimmed.length < 6 || trimmed.length > 64) {
      showError('Confidential passcode must be between 6 and 64 characters.');
      return;
    }
    setSavingPasscodePaperId(paperId);
    try {
      const res = await fetch(`/api/admin/paper/${paperId}/passcode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.error || 'Failed to set confidential passcode.');
        return;
      }
      if (data.paper) {
        setPaperHistory((prev) => prev.map((p) => (p.id === paperId ? data.paper : p)));
      }
      setPerPaperPasscodeInputs((prev) => ({ ...prev, [paperId]: '' }));
      setOpenPasscodeEditorId(null);
      showSuccess(data.message || 'Confidential passcode saved and paper locked in Admin Vault.');
      await loadAllData();
    } catch {
      showError('Network error saving per-paper passcode.');
    } finally {
      setSavingPasscodePaperId(null);
    }
  };

  const handleLockPaperVault = async (paperId: string, silent = false) => {
    try {
      const res = await fetch(`/api/paper/${paperId}/lock`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.paper) {
        setPaperHistory((prev) => prev.map((p) => (p.id === paperId ? data.paper : p)));
        if (!silent) {
          showSuccess(`Locked ${data.paper.paperCode}. Passcode will be asked next time you open it.`);
        }
      }
    } catch {
      if (!silent) showError('Failed to lock paper vault.');
    }
  };

  const handleOpenCollectionPaper = async (paper: GeneratedQuestionPaper) => {
    try {
      await fetch(`/api/paper/${paper.id}/lock`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // best-effort lock before opening so passcode is always requested
    }
    setViewingAdminPaper({ ...paper, confidentialLocked: true });
  };

  const handleCloseViewingAdminPaper = async () => {
    const current = viewingAdminPaper;
    setViewingAdminPaper(null);
    if (
      current &&
      (current.isConfidential ||
        current.passcodeConfigured ||
        current.savedToCollection ||
        current.paperCategory === 'SEE_MAIN' ||
        current.examType === 'SEE')
    ) {
      await handleLockPaperVault(current.id, true);
      await loadAllData();
    }
  };

  const handleAdminPaperWorkflow = async (
    paperId: string,
    action: 'APPROVE_CONFIDENTIAL' | 'REQUEST_CORRECTION'
  ) => {
    setPaperActionBusyId(paperId);
    try {
      const res = await fetch(`/api/paper/${paperId}/workflow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action,
          notes: paperFeedbackNote[paperId] || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const updatedPaper: GeneratedQuestionPaper | undefined = data.paper || (data.id ? data : undefined);
      if (res.ok && updatedPaper) {
        setPaperHistory((prev) => prev.map((p) => (p.id === paperId ? updatedPaper : p)));
        showSuccess(`Paper status updated to ${updatedPaper.workflowStatus}`);
        await loadAllData();
      } else {
        showError(data.error || 'Failed to update paper security state.');
      }
    } catch {
      showError('Network error updating paper workflow.');
    } finally {
      setPaperActionBusyId(null);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // ==========================================
  // 2. DEPARTMENT MANAGEMENT STATE
  // ==========================================
  const [deptSearch, setDeptSearch] = useState('');
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [viewingDeptDetail, setViewingDeptDetail] = useState<Department | null>(null);
  const [viewingSyllabusPdf, setViewingSyllabusPdf] = useState<{ url: string; title: string; code: string } | null>(null);
  const [deletingDept, setDeletingDept] = useState<Department | null>(null);
  const [deleteDeptError, setDeleteDeptError] = useState('');

  // Add Department Form State
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptProgram, setNewDeptProgram] = useState('');
  const [newDeptEstYear, setNewDeptEstYear] = useState('2024');
  const [newDeptDesc, setNewDeptDesc] = useState('');
  const [isSubmittingDept, setIsSubmittingDept] = useState(false);

  // Filtered Departments
  const filteredDepartments = useMemo(() => {
    return departments.filter((d) => {
      if (!deptSearch) return true;
      const q = deptSearch.toLowerCase();
      return (
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.program && d.program.toLowerCase().includes(q)) ||
        (d.hodName && d.hodName.toLowerCase().includes(q))
      );
    });
  }, [departments, deptSearch]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptCode.trim() || !newDeptName.trim()) {
      showError('Please provide both Department Code and Department Name.');
      return;
    }
    setIsSubmittingDept(true);
    try {
      const res = await fetch('/api/departments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newDeptCode.trim(),
          name: newDeptName.trim(),
          program: newDeptProgram.trim() || newDeptCode.trim(),
          establishedYear: parseInt(newDeptEstYear, 10) || 2024,
          description: newDeptDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to create department.');
      } else {
        showSuccess(`Department "${newDeptName}" created successfully.`);
        setShowAddDeptModal(false);
        setNewDeptCode('');
        setNewDeptName('');
        setNewDeptProgram('');
        setNewDeptDesc('');
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error creating department.');
    } finally {
      setIsSubmittingDept(false);
    }
  };

  const handleUpdateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;
    try {
      const res = await fetch(`/api/departments/${editingDept.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingDept),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to update department.');
      } else {
        showSuccess(`Department "${editingDept.name}" updated successfully.`);
        setEditingDept(null);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error updating department.');
    }
  };

  const handleDeleteDepartment = async (dept: Department, force = false) => {
    try {
      const res = await fetch(`/api/departments/${dept.id}${force ? '?force=true' : ''}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteDeptError(data.error || 'Failed to delete department.');
      } else {
        showSuccess(`Department "${dept.name}" removed successfully.`);
        setDeletingDept(null);
        setDeleteDeptError('');
        loadAllData();
      }
    } catch (err: any) {
      setDeleteDeptError(err.message || 'Network error deleting department.');
    }
  };

  // ==========================================
  // 3. STUDENT MANAGEMENT STATE
  // ==========================================
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDeptFilter, setStudentDeptFilter] = useState('all');
  const [studentSpecFilter, setStudentSpecFilter] = useState('all');
  const [studentSemFilter, setStudentSemFilter] = useState('all');
  const [studentYearFilter, setStudentYearFilter] = useState('all');
  const [studentAdmYearFilter, setStudentAdmYearFilter] = useState('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState('all');
  const [studentPage, setStudentPage] = useState(1);
  const studentsPerPage = 10;

  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<User | null>(null);
  const [viewingStudentProfile, setViewingStudentProfile] = useState<User | null>(null);

  // New Student Form State
  const [newStuName, setNewStuName] = useState('');
  const [newStuEmail, setNewStuEmail] = useState('');
  const [newStuUSN, setNewStuUSN] = useState('');
  const [newStuDeptId, setNewStuDeptId] = useState('dept-mca-01');
  const [newStuSpec, setNewStuSpec] = useState('Common');
  const [newStuSem, setNewStuSem] = useState(1);
  const [newStuAcadYear, setNewStuAcadYear] = useState('2026-2027');
  const [newStuAdmYear, setNewStuAdmYear] = useState('2025');
  const [newStuPhone, setNewStuPhone] = useState('');
  const [isSubmittingStu, setIsSubmittingStu] = useState(false);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    return users.filter((u) => {
      if (u.role !== 'STUDENT') return false;
      if (studentDeptFilter !== 'all' && u.departmentId !== studentDeptFilter) return false;
      if (studentSpecFilter !== 'all' && u.specialization !== studentSpecFilter) return false;
      if (studentSemFilter !== 'all' && u.semester !== parseInt(studentSemFilter, 10)) return false;
      if (studentYearFilter !== 'all' && u.academicYear !== studentYearFilter) return false;
      if (studentAdmYearFilter !== 'all' && u.admissionYear !== studentAdmYearFilter) return false;
      if (studentStatusFilter !== 'all' && u.status !== studentStatusFilter) return false;

      if (studentSearch) {
        const q = studentSearch.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.usn && u.usn.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [
    users,
    studentDeptFilter,
    studentSpecFilter,
    studentSemFilter,
    studentYearFilter,
    studentAdmYearFilter,
    studentStatusFilter,
    studentSearch,
  ]);

  const totalStudentPages = Math.ceil(filteredStudents.length / studentsPerPage) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (studentPage - 1) * studentsPerPage;
    return filteredStudents.slice(start, start + studentsPerPage);
  }, [filteredStudents, studentPage]);

  const handleClearStudentFilters = () => {
    setStudentSearch('');
    setStudentDeptFilter('all');
    setStudentSpecFilter('all');
    setStudentSemFilter('all');
    setStudentYearFilter('all');
    setStudentAdmYearFilter('all');
    setStudentStatusFilter('all');
    setStudentPage(1);
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingStu(true);
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newStuName.trim(),
          email: newStuEmail.trim(),
          usn: newStuUSN.trim(),
          departmentId: newStuDeptId,
          specialization: newStuSpec,
          semester: newStuSem,
          academicYear: newStuAcadYear,
          admissionYear: newStuAdmYear,
          phone: newStuPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to create student.');
      } else {
        showSuccess(`Student ${newStuName} (${newStuUSN}) enrolled successfully.`);
        setShowAddStudentModal(false);
        setNewStuName('');
        setNewStuEmail('');
        setNewStuUSN('');
        setNewStuPhone('');
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error creating student.');
    } finally {
      setIsSubmittingStu(false);
    }
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      const res = await fetch(`/api/students/${editingStudent.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingStudent),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to update student.');
      } else {
        showSuccess(`Student ${editingStudent.name} updated.`);
        setEditingStudent(null);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error updating student.');
    }
  };

  const handleDeleteStudent = async (student: User) => {
    try {
      const res = await fetch(`/api/students/${student.id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to delete student.');
      } else {
        showSuccess(`Student record for ${student.name} deleted.`);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error deleting student.');
    }
  };

  // ==========================================
  // 4. FACULTY & HOD MANAGEMENT STATE
  // ==========================================
  const [facSearch, setFacSearch] = useState('');
  const [facDeptFilter, setFacDeptFilter] = useState('all');
  const [facDesignationFilter, setFacDesignationFilter] = useState('all');
  const [facStatusFilter, setFacStatusFilter] = useState('all');

  const [showAddFacModal, setShowAddFacModal] = useState(false);
  const [newFacName, setNewFacName] = useState('');
  const [newFacEmail, setNewFacEmail] = useState('');
  const [newFacEmpId, setNewFacEmpId] = useState('');
  const [newFacDeptId, setNewFacDeptId] = useState('dept-mca-01');
  const [newFacDesignation, setNewFacDesignation] = useState('Asst. Professor');
  const [newFacPhone, setNewFacPhone] = useState('');
  const [isSubmittingFac, setIsSubmittingFac] = useState(false);
  const [createdFacPasswordModal, setCreatedFacPasswordModal] = useState<{
    name: string;
    empId: string;
    email: string;
    deptName: string;
    tempPass: string;
  } | null>(null);

  const [editingFaculty, setEditingFaculty] = useState<User | null>(null);
  const [editFacNewPassword, setEditFacNewPassword] = useState('');
  const [editFacGenerateTempPass, setEditFacGenerateTempPass] = useState(false);
  const [isUpdatingFac, setIsUpdatingFac] = useState(false);
  const [viewingFacultyProfile, setViewingFacultyProfile] = useState<User | null>(null);
  const [facultyToDelete, setFacultyToDelete] = useState<User | null>(null);
  const [forceDeleteFaculty, setForceDeleteFaculty] = useState(false);
  const [isDeletingFaculty, setIsDeletingFaculty] = useState(false);

  // HOD Assignment Modal
  const [showAssignHodModal, setShowAssignHodModal] = useState(false);
  const [assignHodDeptId, setAssignHodDeptId] = useState('dept-mca-01');
  const [assignHodFacultyId, setAssignHodFacultyId] = useState('');

  // Filtered Faculty Members (Including HODs)
  const filteredFaculty = useMemo(() => {
    return users.filter((u) => {
      if (u.role !== 'FACULTY' && u.role !== 'HOD') return false;
      if (facDeptFilter !== 'all' && u.departmentId !== facDeptFilter) return false;
      if (facDesignationFilter !== 'all' && u.designation !== facDesignationFilter) return false;
      if (facStatusFilter !== 'all' && u.status !== facStatusFilter) return false;

      if (facSearch) {
        const q = facSearch.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.employeeId && u.employeeId.includes(q)) ||
          (u.lecturerId && u.lecturerId.includes(q))
        );
      }
      return true;
    });
  }, [users, facDeptFilter, facDesignationFilter, facStatusFilter, facSearch]);

  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingFac(true);
    try {
      const res = await fetch('/api/faculty', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFacName.trim(),
          email: newFacEmail.trim(),
          employeeId: newFacEmpId.trim(),
          departmentId: newFacDeptId,
          designation: newFacDesignation,
          phone: newFacPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to add faculty member.');
      } else {
        setShowAddFacModal(false);
        const dept = departments.find((d) => d.id === newFacDeptId);
        setCreatedFacPasswordModal({
          name: newFacName.trim(),
          empId: newFacEmpId.trim(),
          email: newFacEmail.trim(),
          deptName: dept ? dept.name : 'Selected Department',
          tempPass: data.temporaryPassword,
        });
        setNewFacName('');
        setNewFacEmail('');
        setNewFacEmpId('');
        setNewFacPhone('');
        showSuccess(`Faculty ${data.faculty.name} added successfully.`);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error adding faculty.');
    } finally {
      setIsSubmittingFac(false);
    }
  };

  const handleUpdateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaculty) return;
    setIsUpdatingFac(true);
    try {
      const payload: Record<string, any> = {
        name: editingFaculty.name,
        email: editingFaculty.email,
        employeeId: editingFaculty.employeeId || editingFaculty.lecturerId || '',
        lecturerId: editingFaculty.employeeId || editingFaculty.lecturerId || '',
        designation: editingFaculty.designation || 'Asst. Professor',
        departmentId: editingFaculty.departmentId,
        role: editingFaculty.role,
        status: editingFaculty.status,
        phone: editingFaculty.phone || '',
        cabin: editingFaculty.cabin || '',
        office: editingFaculty.office || '',
        academicYear: editingFaculty.academicYear || '2026-2027',
        researchInterests: editingFaculty.researchInterests || '',
        bio: editingFaculty.bio || '',
      };

      if (editFacGenerateTempPass) {
        payload.generateTempPassword = true;
      } else if (editFacNewPassword.trim()) {
        payload.newPassword = editFacNewPassword.trim();
        payload.mustChangePassword = editingFaculty.mustChangePassword;
      }

      const res = await fetch(`/api/faculty/${editingFaculty.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to update faculty.');
      } else {
        const updatedFac: User = data.faculty || editingFaculty;
        const dept = departments.find((d) => d.id === updatedFac.departmentId);
        showSuccess(`Faculty member ${updatedFac.name} updated.`);
        setEditingFaculty(null);
        setEditFacNewPassword('');
        setEditFacGenerateTempPass(false);
        if (data.temporaryPassword) {
          setCreatedFacPasswordModal({
            name: updatedFac.name,
            empId: updatedFac.employeeId || updatedFac.lecturerId || '',
            email: updatedFac.email,
            deptName: dept ? dept.name : updatedFac.departmentName,
            tempPass: data.temporaryPassword,
          });
        }
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error updating faculty.');
    } finally {
      setIsUpdatingFac(false);
    }
  };

  const handleToggleFacultyStatus = async (faculty: User) => {
    const nextStatus = faculty.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await fetch(`/api/faculty/${faculty.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        showSuccess(`${faculty.name} is now ${nextStatus}.`);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error toggling faculty status.');
    }
  };

  const handleDeleteFaculty = (faculty: User) => {
    setFacultyToDelete(faculty);
    setForceDeleteFaculty(false);
  };

  const confirmDeleteFaculty = async () => {
    if (!facultyToDelete) return;
    setIsDeletingFaculty(true);
    try {
      const url = `/api/faculty/${facultyToDelete.id}${forceDeleteFaculty ? '?force=true' : ''}`;
      const res = await fetch(url, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to delete faculty member.');
      } else {
        showSuccess(`Faculty member ${facultyToDelete.name} deleted successfully.`);
        setFacultyToDelete(null);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error deleting faculty.');
    } finally {
      setIsDeletingFaculty(false);
    }
  };

  const handleAssignDepartmentHod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignHodDeptId || !assignHodFacultyId) {
      showError('Please select both a Department and a Faculty member to designate as HOD.');
      return;
    }
    try {
      const res = await fetch(`/api/departments/${assignHodDeptId}/hod`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hodId: assignHodFacultyId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to assign Department Head.');
      } else {
        showSuccess(`HOD updated for ${data.department.name}: ${data.hod.name}.`);
        setShowAssignHodModal(false);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error updating HOD.');
    }
  };

  // ==========================================
  // 5. SUBJECT MANAGEMENT STATE
  // ==========================================
  const [subjSearch, setSubjSearch] = useState('');
  const [subjDeptFilter, setSubjDeptFilter] = useState('all');
  const [subjSemFilter, setSubjSemFilter] = useState('all');
  const [subjSpecFilter, setSubjSpecFilter] = useState('all');

  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [viewingSubjectDetail, setViewingSubjectDetail] = useState<Subject | null>(null);

  // New Subject Form State
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjDeptId, setNewSubjDeptId] = useState('dept-mca-01');
  const [newSubjCategory, setNewSubjCategory] = useState<'Essential / Common' | 'Specialization-Specific'>('Essential / Common');
  const [newSubjSpec, setNewSubjSpec] = useState('Common');
  const [newSubjSem, setNewSubjSem] = useState(1);
  const [newSubjCredits, setNewSubjCredits] = useState(4);
  const [newSubjAcadYear, setNewSubjAcadYear] = useState('2026-2027');
  const [isSubmittingSubj, setIsSubmittingSubj] = useState(false);

  // Filtered Subjects
  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (subjDeptFilter !== 'all' && s.departmentId !== subjDeptFilter) return false;
      if (subjSemFilter !== 'all' && s.semester !== parseInt(subjSemFilter, 10)) return false;
      if (subjSpecFilter !== 'all') {
        if (subjSpecFilter === 'Common') {
          if (s.specialization !== 'All' && s.specialization !== 'Common' && s.category !== 'Essential / Common' && s.subjectType !== 'COMMON') return false;
        } else if (s.specialization !== subjSpecFilter) {
          return false;
        }
      }

      if (subjSearch) {
        const q = subjSearch.toLowerCase();
        return s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
      }
      return true;
    });
  }, [subjects, subjDeptFilter, subjSemFilter, subjSpecFilter, subjSearch]);

  // Faculty Assignments Filter & Management State
  const [faSearch, setFaSearch] = useState('');
  const [faDeptFilter, setFaDeptFilter] = useState('all');
  const [faSemFilter, setFaSemFilter] = useState('all');
  const [faSpecFilter, setFaSpecFilter] = useState('all');

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedSubjectForAssign, setSelectedSubjectForAssign] = useState<Subject | null>(null);
  const [assignFacultyId, setAssignFacultyId] = useState('');
  const [assignSubjectId, setAssignSubjectId] = useState('');
  const [assignSemester, setAssignSemester] = useState(3);
  const [assignAcademicYear, setAssignAcademicYear] = useState('2026-2027');
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);

  const [assignmentToRevoke, setAssignmentToRevoke] = useState<FacultyAssignment | null>(null);
  const [isRevokingAssign, setIsRevokingAssign] = useState(false);

  // Filtered Assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter((fa) => {
      if (faSemFilter !== 'all' && fa.semester !== parseInt(faSemFilter, 10)) return false;
      if (faSpecFilter !== 'all' && fa.specialization !== faSpecFilter) return false;
      if (faDeptFilter !== 'all') {
        const sub = subjects.find((s) => s.id === fa.subjectId || s.code === fa.subjectCode);
        if (sub && sub.departmentId !== faDeptFilter) return false;
      }
      if (faSearch) {
        const q = faSearch.toLowerCase();
        return (
          fa.facultyName.toLowerCase().includes(q) ||
          fa.subjectName.toLowerCase().includes(q) ||
          fa.subjectCode.toLowerCase().includes(q) ||
          (fa.lecturerId && fa.lecturerId.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [assignments, subjects, faDeptFilter, faSemFilter, faSpecFilter, faSearch]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignFacultyId || !assignSubjectId) {
      showError('Faculty member and Subject are required.');
      return;
    }
    setIsSubmittingAssign(true);
    try {
      const subj = subjects.find((s) => s.id === assignSubjectId);
      const res = await fetch('/api/faculty-assignments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          facultyId: assignFacultyId,
          subjectId: assignSubjectId,
          semester: assignSemester,
          academicYear: assignAcademicYear,
          specialization: subj?.specialization || 'Common',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to allocate subject.');
      } else {
        showSuccess('Faculty member assigned successfully.');
        setShowAssignModal(false);
        setSelectedSubjectForAssign(null);
        setAssignFacultyId('');
        setAssignSubjectId('');
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error assigning faculty.');
    } finally {
      setIsSubmittingAssign(false);
    }
  };

  const handleRevokeAssignment = async () => {
    if (!assignmentToRevoke) return;
    setIsRevokingAssign(true);
    try {
      const res = await fetch(`/api/faculty-assignments/${assignmentToRevoke.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to revoke assignment.');
      } else {
        showSuccess(`Allocation for ${assignmentToRevoke.facultyName} on ${assignmentToRevoke.subjectCode} revoked.`);
        setAssignmentToRevoke(null);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error revoking assignment.');
    } finally {
      setIsRevokingAssign(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjCode.trim() || !newSubjName.trim()) {
      showError('Subject Code and Subject Name are required.');
      return;
    }
    setIsSubmittingSubj(true);
    try {
      const dept = departments.find((d) => d.id === newSubjDeptId);
      const res = await fetch('/api/subjects', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newSubjCode.trim(),
          name: newSubjName.trim(),
          departmentId: newSubjDeptId,
          program: dept ? dept.program : 'MCA',
          category: newSubjCategory,
          specialization: newSubjSpec,
          semester: newSubjSem,
          credits: newSubjCredits,
          academicYear: newSubjAcadYear,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to add subject.');
      } else {
        showSuccess(`Subject ${newSubjCode} (${newSubjName}) created.`);
        setShowAddSubjectModal(false);
        setNewSubjCode('');
        setNewSubjName('');
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error creating subject.');
    } finally {
      setIsSubmittingSubj(false);
    }
  };

  const handleUpdateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;
    try {
      const res = await fetch(`/api/subjects/${editingSubject.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSubject),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to update subject.');
      } else {
        showSuccess(`Subject ${editingSubject.code} updated.`);
        setEditingSubject(null);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error updating subject.');
    }
  };

  const handleDeleteSubject = async (subject: Subject) => {
    try {
      const res = await fetch(`/api/subjects/${subject.id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to delete subject.');
      } else {
        showSuccess(`Subject ${subject.code} removed.`);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error deleting subject.');
    }
  };

  // ==========================================
  // 6. ACADEMIC EXPLORER STATE (Section 6)
  // ==========================================
  const [explorerDeptId, setExplorerDeptId] = useState('dept-mca-01');
  const [explorerSem, setExplorerSem] = useState(3);
  const [explorerSubjectId, setExplorerSubjectId] = useState('');

  const selectedExplorerDept = useMemo(() => {
    return departments.find((d) => d.id === explorerDeptId) || departments[0] || null;
  }, [departments, explorerDeptId]);

  const explorerSubjects = useMemo(() => {
    return subjects.filter(
      (s) => s.departmentId === explorerDeptId && s.semester === explorerSem
    );
  }, [subjects, explorerDeptId, explorerSem]);

  const selectedExplorerSubject = useMemo(() => {
    if (explorerSubjectId) {
      const found = explorerSubjects.find((s) => s.id === explorerSubjectId);
      if (found) return found;
    }
    return explorerSubjects[0] || null;
  }, [explorerSubjects, explorerSubjectId]);

  // ==========================================
  // 7. SEMESTER PROMOTION STATE
  // ==========================================
  const [promoDeptFilter, setPromoDeptFilter] = useState('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isPromoting, setIsPromoting] = useState(false);

  const eligiblePromotionStudents = useMemo(() => {
    return users.filter((u) => {
      if (u.role !== 'STUDENT' || u.status !== 'Active') return false;
      if (promoDeptFilter !== 'all' && u.departmentId !== promoDeptFilter) return false;
      return true;
    });
  }, [users, promoDeptFilter]);

  const handlePromoteStudents = async () => {
    if (selectedStudentIds.length === 0) {
      showError('Please select at least one student to promote.');
      return;
    }
    setIsPromoting(true);
    try {
      const res = await fetch('/api/students/promote', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: selectedStudentIds,
          adminName: currentUser.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Promotion failed.');
      } else {
        showSuccess(`Successfully processed promotion for ${data.promotedCount} student(s).`);
        setSelectedStudentIds([]);
        loadAllData();
      }
    } catch (err: any) {
      showError(err.message || 'Network error executing student promotion.');
    } finally {
      setIsPromoting(false);
    }
  };

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <div className={viewingAdminPaper ? 'space-y-6 print:hidden' : 'space-y-6'}>
      {/* Toast Messages */}
      {successToast && (
        <div className="no-print fixed top-16 sm:top-20 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-emerald-900 text-white px-4 py-3 rounded-lg shadow-xl border border-emerald-700 flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-top-2 sm:max-w-md">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium break-words">{successToast}</span>
        </div>
      )}

      {errorToast && (
        <div className="no-print fixed top-16 sm:top-20 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-rose-950 text-white px-4 py-3 rounded-lg shadow-xl border border-rose-700 flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-top-2 sm:max-w-md">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="font-medium break-words">{errorToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-2 border-b border-slate-200 w-full min-w-0">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] sm:text-xs font-mono uppercase tracking-wider text-slate-500 block">
            Institution-Wide Administrative Control Center · {currentUser.name}
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight break-words">
            Academic Operations & Institutional Governance
          </h2>
          <p className="text-xs text-slate-500 break-words">
            SJB Institute of Technology (SJBIT) · Centralized Department, Student, Faculty, and Curriculum Management
          </p>
        </div>

        {/* Global Refresh & Status */}
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            onClick={loadAllData}
            disabled={isLoading}
            className="w-full sm:w-auto px-3 py-2 sm:py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
            title="Refresh all records from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoading ? 'animate-spin text-orange-600' : 'text-slate-500'}`} />
            <span>Sync Database</span>
          </button>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <HorizontalScrollNav
        activeKey={activeSection}
        ariaLabel="Administrator dashboard sections"
        className="no-print bg-slate-100 rounded-xl p-1.5 w-full max-w-full"
        trackClassName="gap-1.5"
      >
        <button
          type="button"
          onClick={() => setActiveSection('overview')}
          data-nav-active={activeSection === 'overview' ? 'true' : undefined}
          aria-selected={activeSection === 'overview'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'overview'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 text-orange-600 shrink-0" />
          <span>Dashboard Overview</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('departments')}
          data-nav-active={activeSection === 'departments' ? 'true' : undefined}
          aria-selected={activeSection === 'departments'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'departments'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Departments ({departments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('students')}
          data-nav-active={activeSection === 'students' ? 'true' : undefined}
          aria-selected={activeSection === 'students'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'students'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Students ({users.filter((u) => u.role === 'STUDENT').length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('faculty')}
          data-nav-active={activeSection === 'faculty' ? 'true' : undefined}
          aria-selected={activeSection === 'faculty'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'faculty'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <Users className="w-4 h-4 text-blue-600 shrink-0" />
          <span>Faculty & HODs ({users.filter((u) => u.role === 'FACULTY' || u.role === 'HOD').length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('subjects')}
          data-nav-active={activeSection === 'subjects' ? 'true' : undefined}
          aria-selected={activeSection === 'subjects'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'subjects'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Subjects & Curriculum ({subjects.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('assignments')}
          data-nav-active={activeSection === 'assignments' ? 'true' : undefined}
          aria-selected={activeSection === 'assignments'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'assignments'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
          <span>Faculty Assignments ({assignments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('academic')}
          data-nav-active={activeSection === 'academic' ? 'true' : undefined}
          aria-selected={activeSection === 'academic'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'academic'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <FolderTree className="w-4 h-4 text-purple-600 shrink-0" />
          <span>Academic Explorer</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('promotion')}
          data-nav-active={activeSection === 'promotion' ? 'true' : undefined}
          aria-selected={activeSection === 'promotion'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'promotion'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <ArrowUpRight className="w-4 h-4 text-rose-600 shrink-0" />
          <span>Student Promotion</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('generatePaper')}
          data-nav-active={activeSection === 'generatePaper' ? 'true' : undefined}
          aria-selected={activeSection === 'generatePaper'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'generatePaper'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Paper Generation</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('paperSecurity')}
          data-nav-active={activeSection === 'paperSecurity' ? 'true' : undefined}
          aria-selected={activeSection === 'paperSecurity'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'paperSecurity'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Paper Collection ({paperHistory.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('analytics')}
          data-nav-active={activeSection === 'analytics' ? 'true' : undefined}
          aria-selected={activeSection === 'analytics'}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
            activeSection === 'analytics'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>QB Analytics</span>
        </button>
      </HorizontalScrollNav>

      {/* =========================================================================
          SECTION 1: DASHBOARD OVERVIEW & INSTITUTION SUMMARY
      ========================================================================= */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* Key Metric Tiles (Tabular numerals, database-driven) */}
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Departments</span>
              <div className="text-3xl font-black font-mono tabular-nums text-slate-900 mt-1">
                {summary ? summary.totalDepartments : departments.length}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Across Engineering & MCA
              </p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Department HODs</span>
              <div className="text-3xl font-black font-mono tabular-nums text-indigo-700 mt-1">
                {summary ? summary.totalHODs : departments.filter((d) => d.hodId).length}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Designated academic leaders
              </p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Faculty Members</span>
              <div className="text-3xl font-black font-mono tabular-nums text-blue-700 mt-1">
                {summary ? summary.totalFaculty : users.filter((u) => u.role === 'FACULTY').length}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Active teaching staff
              </p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Enrolled Students</span>
              <div className="text-3xl font-black font-mono tabular-nums text-emerald-700 mt-1">
                {summary ? summary.totalStudents : users.filter((u) => u.role === 'STUDENT').length}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {summary ? summary.totalActiveStudents : users.filter((u) => u.role === 'STUDENT' && u.status === 'Active').length} active in cohorts
              </p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Curriculum Subjects</span>
              <div className="text-3xl font-black font-mono tabular-nums text-amber-700 mt-1">
                {summary ? summary.totalSubjects : subjects.length}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Essential & Specialization
              </p>
            </div>

            <div
              onClick={() => setActiveSection('assignments')}
              className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs hover:border-teal-400 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">Allocations</span>
                <span className="w-2 h-2 rounded-full bg-teal-500"></span>
              </div>
              <div className="text-3xl font-black font-mono tabular-nums text-teal-700 mt-1">
                {assignments.length}
              </div>
              <p className="text-[11px] text-teal-600 mt-1">
                Faculty mappings active
              </p>
            </div>
          </div>

          {/* Department Breakdown Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-w-0">
            <div className="lg:col-span-2 min-w-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    Department-Wise Academic Distribution
                  </h3>
                  <p className="text-xs text-slate-500">
                    Live breakdown of student enrollments, faculty counts, and curriculum courses by department.
                  </p>
                </div>
                <button
                  onClick={() => setActiveSection('departments')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span>Manage Departments</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Code & Department</th>
                      <th className="py-2.5 px-3">Head of Department</th>
                      <th className="py-2.5 px-3 text-center">Faculty</th>
                      <th className="py-2.5 px-3 text-center">Students</th>
                      <th className="py-2.5 px-3 text-center">Subjects</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {departments.map((dept) => {
                      const facCount = users.filter((u) => u.departmentId === dept.id && u.role === 'FACULTY').length;
                      const stuCount = users.filter((u) => u.departmentId === dept.id && u.role === 'STUDENT').length;
                      const subCount = subjects.filter((s) => s.departmentId === dept.id).length;
                      const hodUser = users.find((u) => u.id === dept.hodId);

                      return (
                        <tr key={dept.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3">
                            <span className="font-mono font-bold text-indigo-700 mr-1.5">{dept.code}</span>
                            <span className="font-semibold text-slate-900">{dept.name}</span>
                            <span className="block text-[11px] text-slate-500 font-mono mt-0.5">{dept.program}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-800">
                              {hodUser ? hodUser.name : dept.hodName || 'Unassigned'}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {hodUser?.employeeId || dept.hodLecturerId ? `ID: ${hodUser?.employeeId || dept.hodLecturerId}` : '—'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-700">
                            {facCount}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                            {stuCount}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700">
                            {subCount}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => {
                                setViewingDeptDetail(dept);
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded transition-colors text-xs cursor-pointer inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3 text-indigo-600" />
                              <span>Details</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Semester-wise Distribution and Quick Actions */}
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Semester-Wise Active Students
                </h3>
                <div className="space-y-2 text-xs">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                    const count = users.filter((u) => u.role === 'STUDENT' && u.status === 'Active' && u.semester === sem).length;
                    if (count === 0 && sem > 4) return null; // Show populated semesters
                    return (
                      <div key={sem} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="font-medium text-slate-700">Semester {sem}</span>
                        <span className="font-mono font-bold text-emerald-700 tabular-nums">{count} Students</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Administrative Quick Actions */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Institutional Quick Actions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => {
                      setShowAddDeptModal(true);
                    }}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-left font-medium text-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>+ New Dept</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowAssignHodModal(true);
                    }}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-left font-medium text-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                    <span>Assign HOD</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowAddStudentModal(true);
                    }}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-left font-medium text-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Enroll Student</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowAddSubjectModal(true);
                    }}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-left font-medium text-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Add Subject</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 2: DEPARTMENT MANAGEMENT
      ========================================================================= */}
      {activeSection === 'departments' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 min-w-0">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900">
                  Institution Departments Directory
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Section 2: Manage academic departments, assign HODs, configure programs, and inspect department-specific academic records.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => setShowAssignHodModal(true)}
                  className="w-full sm:w-auto px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                  <span>Assign / Replace HOD</span>
                </button>

                <button
                  onClick={() => setShowAddDeptModal(true)}
                  className="w-full sm:w-auto px-3.5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Create Department</span>
                </button>
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative max-w-md w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search departments by code, name, or program..."
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Departments Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
              {filteredDepartments.map((dept) => {
                const facCount = users.filter((u) => u.departmentId === dept.id && u.role === 'FACULTY').length;
                const stuCount = users.filter((u) => u.departmentId === dept.id && u.role === 'STUDENT').length;
                const subCount = subjects.filter((s) => s.departmentId === dept.id).length;
                const hodUser = users.find((u) => u.id === dept.hodId);

                return (
                  <div
                    key={dept.id}
                    className="border border-slate-200 bg-white hover:border-slate-300 rounded-xl p-4 sm:p-5 shadow-xs transition-all flex flex-col justify-between space-y-4 min-w-0 overflow-hidden"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 inline-block">
                            {dept.code} · Est. {dept.establishedYear}
                          </span>
                          <h4 className="font-bold text-slate-900 text-sm mt-1.5 break-words">{dept.name}</h4>
                          <p className="text-xs text-slate-500 font-mono break-words">{dept.program}</p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 line-clamp-2 pt-1 break-words">{dept.description}</p>

                      {/* HOD Cardlet */}
                      <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs min-w-0">
                        <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                          Department Head (HOD):
                        </span>
                        <div className="font-semibold text-slate-900 mt-0.5 flex flex-wrap items-center justify-between gap-1">
                          <span className="break-words">{hodUser ? hodUser.name : dept.hodName || 'Not Assigned'}</span>
                          {hodUser?.employeeId && (
                            <span className="font-mono text-[11px] text-slate-500">ID: {hodUser.employeeId}</span>
                          )}
                        </div>
                      </div>

                      {/* Counts Bar */}
                      <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                        <div className="p-2 bg-slate-50 rounded border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">Faculty</span>
                          <span className="font-mono font-bold text-blue-700 text-sm">{facCount}</span>
                        </div>
                        <div className="p-2 bg-slate-50 rounded border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">Students</span>
                          <span className="font-mono font-bold text-emerald-700 text-sm">{stuCount}</span>
                        </div>
                        <div className="p-2 bg-slate-50 rounded border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">Subjects</span>
                          <span className="font-mono font-bold text-amber-700 text-sm">{subCount}</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        onClick={() => setViewingDeptDetail(dept)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium rounded-md transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-indigo-600" />
                        <span>View Details</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditingDept({ ...dept })}
                          className="p-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-md transition-colors cursor-pointer"
                          title="Edit department details"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                        </button>

                        <button
                          onClick={() => {
                            setDeleteDeptError('');
                            setDeletingDept(dept);
                          }}
                          className="p-1.5 bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-rose-600 rounded-md transition-colors cursor-pointer"
                          title="Delete department"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
          SECTION 3: STUDENT MANAGEMENT
      ========================================================================= */}
      {activeSection === 'students' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Institution Student Directory
                  </h3>
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-50 text-emerald-700 rounded border border-emerald-200">
                    {filteredStudents.length} Students Matching
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Section 3: View, enroll, filter, edit, and inspect student records across all academic departments.
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => setShowAddStudentModal(true)}
                  className="w-full sm:w-auto px-3.5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>+ Enroll New Student</span>
                </button>
              </div>
            </div>

            {/* Search & Multi-Filter Bar */}
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by student name, USN, or email..."
                    value={studentSearch}
                    onChange={(e) => {
                      setStudentSearch(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <button
                  onClick={handleClearStudentFilters}
                  className="px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-900 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All Filters</span>
                </button>
              </div>

              {/* Multi-Filters Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-xs min-w-0">
                <div className="min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Department</label>
                  <select
                    value={studentDeptFilter}
                    onChange={(e) => {
                      setStudentDeptFilter(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="all">All Departments</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Semester</label>
                  <select
                    value={studentSemFilter}
                    onChange={(e) => {
                      setStudentSemFilter(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="all">All Semesters</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Specialization</label>
                  <select
                    value={studentSpecFilter}
                    onChange={(e) => {
                      setStudentSpecFilter(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="all">All Specs</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Cloud Computing">Cloud Computing</option>
                    <option value="Data Science">Data Science</option>
                    <option value="Common">Common</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Academic Year</label>
                  <select
                    value={studentYearFilter}
                    onChange={(e) => {
                      setStudentYearFilter(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-300 rounded bg-white font-mono"
                  >
                    <option value="all">All Years</option>
                    <option value="2026-2027">2026–2027</option>
                    <option value="2025-2026">2025–2026</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Admission Year</label>
                  <select
                    value={studentAdmYearFilter}
                    onChange={(e) => {
                      setStudentAdmYearFilter(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-300 rounded bg-white font-mono"
                  >
                    <option value="all">All Admn</option>
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                    <option value="2023">2023</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Status</label>
                  <select
                    value={studentStatusFilter}
                    onChange={(e) => {
                      setStudentStatusFilter(e.target.value);
                      setStudentPage(1);
                    }}
                    className="w-full max-w-full min-w-0 px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Graduated">Graduated</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Students Table */}
            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">USN / Reg No</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Sem & Spec</th>
                    <th className="py-2.5 px-3">Cohort Term</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 italic">
                        No student records match the active search and filter criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedStudents.map((st) => {
                      const dept = departments.find((d) => d.id === st.departmentId);
                      return (
                        <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{st.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{st.email}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                            {st.usn || 'N/A'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-800">{dept?.code || st.departmentId}</span>
                            <span className="block text-[11px] text-slate-500 truncate max-w-[160px]">
                              {dept?.name || st.departmentName}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-slate-800 font-semibold">Sem {st.semester}</span>
                            <span className="block text-[11px] text-slate-500">{st.specialization || 'General'}</span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 text-[11px]">
                            <div>AY: {st.academicYear}</div>
                            <div>Adm: {st.admissionYear || '—'}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                st.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : st.status === 'Graduated'
                                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              {st.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setViewingStudentProfile(st)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded transition-colors"
                                title="View Student Profile"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingStudent({ ...st })}
                                className="p-1.5 text-slate-500 hover:text-slate-800 rounded transition-colors"
                                title="Edit Student Record"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteStudent(st)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                                title="Delete Student"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-600">
              <div>
                Showing {filteredStudents.length > 0 ? (studentPage - 1) * studentsPerPage + 1 : 0} to{' '}
                {Math.min(studentPage * studentsPerPage, filteredStudents.length)} of {filteredStudents.length} students
              </div>

              <div className="flex items-center gap-1">
                <button
                  disabled={studentPage <= 1}
                  onClick={() => setStudentPage((p) => Math.max(p - 1, 1))}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-2 font-mono font-bold text-slate-800">
                  {studentPage} / {totalStudentPages}
                </span>
                <button
                  disabled={studentPage >= totalStudentPages}
                  onClick={() => setStudentPage((p) => Math.min(p + 1, totalStudentPages))}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 4: FACULTY & HOD MANAGEMENT
      ========================================================================= */}
      {activeSection === 'faculty' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Institution Faculty & HOD Roll
                  </h3>
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-blue-50 text-blue-700 rounded border border-blue-200">
                    {filteredFaculty.length} Academic Staff
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Section 4: Department-wise faculty members, designation management, HOD appointments, and account activations.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => setShowAssignHodModal(true)}
                  className="w-full sm:w-auto px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                  <span>Assign / Replace HOD</span>
                </button>

                <button
                  onClick={() => setShowAddFacModal(true)}
                  className="w-full sm:w-auto px-3.5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Add Faculty Member</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs min-w-0">
              <div className="relative w-full lg:flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search faculty by name, employee ID, or email..."
                  value={facSearch}
                  onChange={(e) => setFacSearch(e.target.value)}
                  className="w-full min-w-0 pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-auto min-w-0">
                <select
                  value={facDeptFilter}
                  onChange={(e) => setFacDeptFilter(e.target.value)}
                  className="w-full lg:max-w-[210px] max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>

                <select
                  value={facDesignationFilter}
                  onChange={(e) => setFacDesignationFilter(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Designations</option>
                  <option value="Professor & HOD">Professor & HOD</option>
                  <option value="Associate Professor & HOD">Associate Professor & HOD</option>
                  <option value="Associate Professor">Associate Professor</option>
                  <option value="Asst. Professor">Asst. Professor</option>
                  <option value="Professor">Professor</option>
                </select>

                <select
                  value={facStatusFilter}
                  onChange={(e) => setFacStatusFilter(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            {/* Faculty Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
              {filteredFaculty.map((fac) => {
                const isHod = fac.role === 'HOD';
                const dept = departments.find((d) => d.id === fac.departmentId);
                const facAssignments = assignments.filter((a) => a.facultyId === fac.id);

                return (
                  <div
                    key={fac.id}
                    className={`border rounded-xl p-4 sm:p-5 shadow-xs transition-all flex flex-col justify-between space-y-3 min-w-0 overflow-hidden ${
                      fac.status === 'Inactive'
                        ? 'border-slate-300 bg-slate-50/60 opacity-75'
                        : isHod
                        ? 'border-amber-300 bg-amber-50/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 text-sm break-words">{fac.name}</span>
                            {isHod && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                                Department HOD
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-slate-600 block mt-0.5 break-words">
                            {fac.designation || 'Faculty Member'}
                          </span>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                            fac.status === 'Inactive'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {fac.status}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-slate-600 border-t border-slate-100 pt-2 font-mono min-w-0">
                        <div>Emp ID: <span className="font-bold text-indigo-700">{fac.employeeId || fac.lecturerId}</span></div>
                        <div className="break-all" title={fac.email}>Email: {fac.email}</div>
                        <div className="break-words">Dept: <span className="font-sans font-semibold text-slate-800">{dept?.code} - {dept?.name}</span></div>
                      </div>

                      {/* Course Assignments Count */}
                      <div className="p-2 bg-slate-50 rounded border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-1">
                        <span className="text-slate-600 font-medium">Assigned Courses:</span>
                        <span className="font-mono font-bold text-indigo-700">{facAssignments.length} Courses</span>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        onClick={() => setViewingFacultyProfile(fac)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium rounded transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Profile</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleToggleFacultyStatus(fac)}
                          className={`px-2 py-1.5 rounded transition-colors cursor-pointer text-xs font-medium ${
                            fac.status === 'Inactive'
                              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                          }`}
                          title="Toggle Active / Inactive"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            setEditFacNewPassword('');
                            setEditFacGenerateTempPass(false);
                            setEditingFaculty({ ...fac });
                          }}
                          className="p-1.5 bg-white hover:bg-indigo-50 border border-slate-300 hover:border-indigo-300 text-slate-700 rounded transition-colors cursor-pointer"
                          title="Edit Faculty Details"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
                        </button>

                        <button
                          onClick={() => handleDeleteFaculty(fac)}
                          className="p-1.5 bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-rose-600 rounded transition-colors cursor-pointer"
                          title="Delete Faculty Member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
          SECTION 5: SUBJECT MANAGEMENT
      ========================================================================= */}
      {activeSection === 'subjects' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Institution Curriculum & Subject Catalog
                  </h3>
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-amber-50 text-amber-700 rounded border border-amber-200">
                    {filteredSubjects.length} Courses
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Section 5: Department-specific courses, syllabus modules, course outcomes, credits, and faculty allocations.
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => setShowAddSubjectModal(true)}
                  className="w-full sm:w-auto px-3.5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>+ Add New Subject</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs min-w-0">
              <div className="relative w-full lg:flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search subjects by code or course name..."
                  value={subjSearch}
                  onChange={(e) => setSubjSearch(e.target.value)}
                  className="w-full min-w-0 pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-auto min-w-0">
                <select
                  value={subjDeptFilter}
                  onChange={(e) => setSubjDeptFilter(e.target.value)}
                  className="w-full lg:max-w-[210px] max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>

                <select
                  value={subjSemFilter}
                  onChange={(e) => setSubjSemFilter(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Semesters</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>

                <select
                  value={subjSpecFilter}
                  onChange={(e) => setSubjSpecFilter(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Types</option>
                  <option value="Common">Common</option>
                  <option value="AI & ML">AI & ML</option>
                  <option value="Cyber Security">Cyber Security</option>
                </select>
              </div>
            </div>

            {/* Subjects Table */}
            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Course Code</th>
                    <th className="py-2.5 px-3">Course Name</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Sem & Spec</th>
                    <th className="py-2.5 px-3 text-center">Credits</th>
                    <th className="py-2.5 px-3">Assigned Faculty</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubjects.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 italic">
                        No subjects match the selected department and semester filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSubjects.map((s) => {
                      const dept = departments.find((d) => d.id === s.departmentId);
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                            {s.code}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {s.name}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-800">{dept?.code}</span>
                            <span className="block text-[11px] text-slate-500 truncate max-w-[150px]">
                              {dept?.name || s.departmentName}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-slate-800">Sem {s.semester}</span>
                            <span className="block text-[11px] text-slate-500">{s.specialization || s.category}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                            {s.credits}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {(() => {
                              const subAssigned = assignments.filter(
                                (a) => (a.subjectId === s.id || a.subjectCode === s.code) && a.isActive
                              );
                              if (subAssigned.length > 0) {
                                return (
                                  <div className="space-y-1">
                                    {subAssigned.map((a) => (
                                      <div key={a.id} className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0"></span>
                                        <span className="font-semibold text-slate-900">{a.facultyName}</span>
                                        <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1 py-0.5 rounded border border-slate-200">
                                          ID: {a.lecturerId}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                );
                              }
                              return s.assignedFacultyName ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0"></span>
                                  <span className="font-semibold text-slate-900">{s.assignedFacultyName}</span>
                                  {s.assignedFacultyLecturerId && (
                                    <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1 py-0.5 rounded border border-slate-200">
                                      ID: {s.assignedFacultyLecturerId}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-amber-600 italic">Unassigned</span>
                              );
                            })()}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => {
                                  setSelectedSubjectForAssign(s);
                                  setAssignSubjectId(s.id);
                                  setAssignSemester(s.semester || 3);
                                  setShowAssignModal(true);
                                }}
                                className="p-1.5 text-slate-500 hover:text-teal-600 rounded transition-colors cursor-pointer"
                                title="Assign Faculty to this Course"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setViewingSubjectDetail(s)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded transition-colors cursor-pointer"
                                title="View Syllabus & COs"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingSubject({ ...s })}
                                className="p-1.5 text-slate-500 hover:text-slate-800 rounded transition-colors cursor-pointer"
                                title="Edit Subject Details"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteSubject(s)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                title="Delete Subject"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 5B: FACULTY SUBJECT ALLOCATIONS & ASSIGNMENT WORKLOAD
      ========================================================================= */}
      {activeSection === 'assignments' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Faculty Subject Allocations & Workload Matrix
                  </h3>
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-teal-50 text-teal-700 rounded border border-teal-200">
                    {filteredAssignments.length} Active Allocations
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Institutional course-to-teacher mappings, HOD authorization audit, semester cohorts, and workload assignments.
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => {
                    setSelectedSubjectForAssign(null);
                    setAssignSubjectId(subjects[0]?.id || '');
                    setAssignFacultyId('');
                    setShowAssignModal(true);
                  }}
                  className="w-full sm:w-auto px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>+ Assign Faculty to Course</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs min-w-0">
              <div className="relative w-full lg:flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search allocations by course, faculty, or lecturer ID..."
                  value={faSearch}
                  onChange={(e) => setFaSearch(e.target.value)}
                  className="w-full min-w-0 pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-auto min-w-0">
                <select
                  value={faDeptFilter}
                  onChange={(e) => setFaDeptFilter(e.target.value)}
                  className="w-full lg:max-w-[210px] max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>

                <select
                  value={faSemFilter}
                  onChange={(e) => setFaSemFilter(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Semesters</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>

                <select
                  value={faSpecFilter}
                  onChange={(e) => setFaSpecFilter(e.target.value)}
                  className="w-full max-w-full min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                >
                  <option value="all">All Specializations</option>
                  <option value="Common">Common</option>
                  <option value="All">All / Core</option>
                  <option value="AI & ML">AI & ML</option>
                  <option value="Cyber Security">Cyber Security</option>
                </select>
              </div>
            </div>

            {/* Assignments Table */}
            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Course Code</th>
                    <th className="py-2.5 px-3">Course Name</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Sem & Track</th>
                    <th className="py-2.5 px-3">Assigned Faculty</th>
                    <th className="py-2.5 px-3">Assigned By</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssignments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 italic">
                        No faculty assignments match the current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredAssignments.map((a) => {
                      const subj = subjects.find((s) => s.id === a.subjectId || s.code === a.subjectCode);
                      const dept = departments.find((d) => d.id === subj?.departmentId);
                      const fac = users.find((u) => u.id === a.facultyId);
                      return (
                        <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-teal-700">
                            {a.subjectCode}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {a.subjectName}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-800">{dept?.code || 'MCA'}</span>
                            <span className="block text-[11px] text-slate-500 truncate max-w-[150px]">
                              {dept?.name || 'Department of MCA'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-slate-800">Sem {a.semester}</span>
                            <span className="block text-[11px] text-slate-500">{a.specialization}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                              <span>{a.facultyName}</span>
                              <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-mono border border-slate-200">
                                ID: {a.lecturerId}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500">
                              {fac?.designation || 'Faculty Member'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="text-slate-800 font-medium">{a.assignedByHOD || 'Dr. Nagamani S'}</span>
                            <span className="block text-[10px] text-slate-400 font-mono">
                              {a.assignedDate || '2026-08-01'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {a.isActive ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Active
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              onClick={() => setAssignmentToRevoke(a)}
                              className="px-2 py-1 text-[11px] font-semibold text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 rounded transition-colors cursor-pointer"
                              title="Revoke Assignment"
                            >
                              Revoke
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 6: DEPARTMENT-WISE ACADEMIC EXPLORER
      ========================================================================= */}
      {activeSection === 'academic' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="border-b border-slate-100 pb-4 min-w-0">
              <h3 className="text-base font-bold text-slate-900">
                Department-Wise Academic Hierarchy Explorer
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 break-words">
                Section 6: Interactive multi-level academic drill-down:
                <strong className="text-slate-700"> Department → HOD → Faculty → Students → Academic Year → Program → Semester → Subjects → Modules & Topics</strong>.
              </p>
            </div>

            {/* Department Selector Pills */}
            <HorizontalScrollNav
              activeKey={explorerDeptId}
              ariaLabel="Department selector"
              className="w-full max-w-full text-xs"
              trackClassName="gap-2 py-0.5"
            >
              {departments.map((d) => (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => {
                    setExplorerDeptId(d.id);
                    setExplorerSubjectId('');
                  }}
                  data-nav-active={explorerDeptId === d.id ? 'true' : undefined}
                  aria-selected={explorerDeptId === d.id}
                  className={`shrink-0 whitespace-nowrap px-3 py-2 rounded-lg font-semibold transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                    explorerDeptId === d.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{d.code}</span> · <span className="font-normal">{d.name}</span>
                </button>
              ))}
            </HorizontalScrollNav>

            {/* Selected Department Overview Bar */}
            {selectedExplorerDept && (
              <div className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs min-w-0">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Department</span>
                  <div className="font-bold text-slate-900 mt-0.5 break-words">{selectedExplorerDept.name} ({selectedExplorerDept.code})</div>
                  <div className="text-[11px] font-mono text-indigo-700 break-words">{selectedExplorerDept.program}</div>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Head of Department</span>
                  <div className="font-bold text-slate-900 mt-0.5 break-words">{selectedExplorerDept.hodName || 'Unassigned'}</div>
                  <div className="text-[11px] font-mono text-slate-600">ID: {selectedExplorerDept.hodLecturerId || '—'}</div>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Department Faculty</span>
                  <div className="font-mono font-bold text-blue-700 text-base mt-0.5">
                    {users.filter((u) => u.departmentId === selectedExplorerDept.id && u.role === 'FACULTY').length} Faculty
                  </div>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Active Students</span>
                  <div className="font-mono font-bold text-emerald-700 text-base mt-0.5">
                    {users.filter((u) => u.departmentId === selectedExplorerDept.id && u.role === 'STUDENT' && u.status === 'Active').length} Enrolled
                  </div>
                </div>
              </div>
            )}

            {/* Semester Filter Tabs */}
            <div className="border-b border-slate-200 pb-3 text-xs space-y-2 w-full min-w-0">
              <span className="text-slate-500 font-semibold block">Semester:</span>
              <HorizontalScrollNav
                activeKey={explorerSem}
                ariaLabel="Academic explorer semesters"
                className="w-full max-w-full"
                trackClassName="gap-1.5 py-0.5"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <button
                    type="button"
                    key={sem}
                    onClick={() => {
                      setExplorerSem(sem);
                      setExplorerSubjectId('');
                    }}
                    data-nav-active={explorerSem === sem ? 'true' : undefined}
                    aria-selected={explorerSem === sem}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      explorerSem === sem
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Sem {sem}
                  </button>
                ))}
              </HorizontalScrollNav>
            </div>

            {/* Subjects and Syllabus Explorer Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 min-w-0">
              {/* Left Column: Subjects List */}
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2 min-w-0">
                <div className="font-bold text-xs text-slate-900 uppercase tracking-wider px-1">
                  Sem {explorerSem} Courses ({explorerSubjects.length})
                </div>

                {explorerSubjects.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 italic">
                    No subjects defined for Sem {explorerSem} in {selectedExplorerDept?.code}.
                  </div>
                ) : (
                  explorerSubjects.map((s) => {
                    const isSelected = selectedExplorerSubject?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => setExplorerSubjectId(s.id)}
                        className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer min-w-0 ${
                          isSelected
                            ? 'bg-white border-indigo-600 shadow-xs'
                            : 'bg-white/70 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-mono font-bold text-indigo-700 text-xs">{s.code}</span>
                          <span className="font-mono text-[11px] text-slate-500">{s.credits} Credits</span>
                        </div>
                        <div className="font-semibold text-slate-900 text-xs mt-1 break-words">{s.name}</div>
                        <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center justify-between gap-1">
                          <span>{s.category}</span>
                          <span className="font-medium text-slate-700 break-words">{s.assignedFacultyName || 'Unassigned'}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Column: Full Module & Topic Breakdown */}
              <div className="lg:col-span-2 border border-slate-200 rounded-lg p-4 sm:p-5 bg-white space-y-4 min-w-0 overflow-hidden">
                {selectedExplorerSubject ? (
                  <div className="space-y-4 min-w-0">
                    <div className="border-b border-slate-100 pb-3 flex flex-wrap items-start justify-between gap-3 min-w-0">
                      <div className="min-w-0 flex-1">
                        <span className="font-mono font-bold text-indigo-700 text-xs">
                          {selectedExplorerSubject.code} · {selectedExplorerSubject.program}
                        </span>
                        <h4 className="text-base font-bold text-slate-900 mt-0.5 break-words">
                          {selectedExplorerSubject.name}
                        </h4>
                        <p className="text-xs text-slate-500 break-words">
                          {selectedExplorerSubject.departmentName} · Semester {selectedExplorerSubject.semester} · {selectedExplorerSubject.credits} Credits
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {selectedExplorerSubject.syllabusPdfUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingSyllabusPdf({
                                url: resolvePreviewPdfUrl(selectedExplorerSubject.syllabusPdfUrl!),
                                title: selectedExplorerSubject.syllabusPdfName || `${selectedExplorerSubject.code} Official Syllabus PDF`,
                                code: selectedExplorerSubject.code,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[11px] font-semibold border border-indigo-200 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Preview Syllabus PDF</span>
                          </button>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {selectedExplorerSubject.category}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 min-w-0">
                      <div className="font-bold text-xs uppercase tracking-wider text-slate-800">
                        Curriculum Modules ({selectedExplorerSubject.modules.length} Modules):
                      </div>

                      {selectedExplorerSubject.modules.map((m) => (
                        <div key={m.moduleNumber} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 break-words">
                              Module {m.moduleNumber}: {m.title}
                            </span>
                            <span className="font-mono text-slate-500 text-[11px] shrink-0">{m.plannedHours} Hours</span>
                          </div>

                          <div className="text-slate-700 space-y-1">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                              Prescribed Syllabus Topics:
                            </span>
                            <ul className="list-disc pl-5 space-y-0.5 text-[11px] break-words">
                              {m.officialTopics.map((top, idx) => (
                                <li key={idx}>{top}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Separate Course Outcomes Group (4 COs: CO1–CO4) */}
                    {(() => {
                      const separateCOs = getSeparateCourseOutcomes(selectedExplorerSubject);
                      return (
                        <div className="p-3.5 bg-indigo-50/50 rounded-lg border border-indigo-200 space-y-2.5 text-xs min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-xs uppercase tracking-wider text-indigo-950">
                              Course Outcomes ({separateCOs.length} COs — Separate Group):
                            </span>
                            <span className="text-[10px] font-mono font-bold bg-white text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                              CO1–CO4
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {separateCOs.map((co) => (
                              <div key={co.code} className="p-2.5 bg-white rounded border border-indigo-100 flex items-start gap-2 min-w-0">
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
                  </div>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-500 italic">
                    Select a subject from the left panel to explore its modules, topics, and course outcomes.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 7: STUDENT PROMOTION & AUDIT TRAIL
      ========================================================================= */}
      {activeSection === 'promotion' && (
        <div className="space-y-6 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-100 pb-4 min-w-0">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900">
                  Student Semester Progression Engine
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 break-words">
                  Promote students by cohort. Semester 4 MCA students graduate into alumni status with archival tracking.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto min-w-0 shrink-0">
                <select
                  value={promoDeptFilter}
                  onChange={(e) => setPromoDeptFilter(e.target.value)}
                  className="w-full sm:w-auto sm:max-w-[260px] max-w-full min-w-0 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>

                <button
                  onClick={handlePromoteStudents}
                  disabled={selectedStudentIds.length === 0 || isPromoting}
                  className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {isPromoting ? <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>Promote Selected ({selectedStudentIds.length})</span>
                </button>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto max-w-full text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 w-10">
                      <input
                        type="checkbox"
                        checked={
                          selectedStudentIds.length === eligiblePromotionStudents.length &&
                          eligiblePromotionStudents.length > 0
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStudentIds(eligiblePromotionStudents.map((s) => s.id));
                          } else {
                            setSelectedStudentIds([]);
                          }
                        }}
                      />
                    </th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">USN</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Current Sem</th>
                    <th className="py-2.5 px-3">Next Action on Promotion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {eligiblePromotionStudents.map((st) => {
                    const isSelected = selectedStudentIds.includes(st.id);
                    const currentSem = st.semester || 1;
                    const nextSemText =
                      currentSem >= 4 ? 'Graduate (Transition to Alumni)' : `Advance to Semester ${currentSem + 1}`;

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedStudentIds([...selectedStudentIds, st.id]);
                              } else {
                                setSelectedStudentIds(selectedStudentIds.filter((id) => id !== st.id));
                              }
                            }}
                          />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{st.name}</td>
                        <td className="py-2.5 px-3 font-mono text-indigo-700 font-bold">{st.usn}</td>
                        <td className="py-2.5 px-3 text-slate-700">{st.departmentName}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800">Sem {currentSem}</td>
                        <td className="py-2.5 px-3 text-emerald-700 font-medium">{nextSemText}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Promotion Audit Trail */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-3 min-w-0">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <History className="w-4 h-4 text-slate-500 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                Official Promotion Audit Trail ({promotionHistory.length} Recorded Actions)
              </h3>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {promotionHistory.length === 0 ? (
                <div className="py-4 text-slate-500 italic">No historical promotion entries recorded yet.</div>
              ) : (
                promotionHistory.map((pr) => (
                  <div key={pr.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div className="break-words">
                      <span className="font-semibold text-slate-900">{pr.studentName}</span>{' '}
                      <span className="font-mono text-slate-500">({pr.usn})</span>{' '}
                      <span className="text-slate-600">
                        promoted from <strong>Sem {pr.previousSemester}</strong> to{' '}
                        <strong className="text-indigo-700">Sem {pr.newSemester}</strong>
                      </span>
                    </div>
                    <div className="sm:text-right text-[11px] text-slate-500 font-mono">
                      <span>{pr.promotedAt}</span> · <span>By: {pr.promotedByAdminName}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 8B: FULL EXAMINATION PAPER GENERATION SYSTEM (ADMIN / CONTROLLER)
      ========================================================================= */}
      {activeSection === 'generatePaper' && (
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4 print:border-none print:shadow-none print:p-0">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-bold">
                  Controller of Examinations · SEE &amp; CIE Paper Suite
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                  Examination Question Paper Generator (SEE &amp; CIE)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generate single or custom multi-set (Set A, B, C, ... N papers in one click) CIE, SEE Model, and confidential SEE Main papers from verified Question Bank records, or run multi-subject batch SEE generation. Set a passcode and save generated papers to your Paper Collection to inspect or print copies anytime.
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setAdminPaperGenMode('blueprint')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    adminPaperGenMode === 'blueprint'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Blueprint, CIE &amp; Multi-Set</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminPaperGenMode('batch')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    adminPaperGenMode === 'batch'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Batch Multi-Subject SEE</span>
                </button>
              </div>
            </div>

            <div className="no-print p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-slate-700">
                  <strong>Paper Collection &amp; Security:</strong>{' '}
                  {paperHistory.length > 0 ? (
                    <span className="font-mono text-emerald-700 font-semibold">
                      {paperHistory.length} passcode-protected paper(s) saved in Paper Collection.
                    </span>
                  ) : (
                    <span className="text-slate-600">
                      Review generated papers in Official Print and click &ldquo;Save to Paper Collection&rdquo; with your chosen passcode.
                    </span>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('paperSecurity')}
                className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 rounded-md text-xs font-semibold cursor-pointer shrink-0"
              >
                Open Paper Collection ({paperHistory.length})
              </button>
            </div>

            {adminPaperGenMode === 'blueprint' ? (
              <GeneratePaperWorkflow
                currentUser={currentUser}
                assignedSubjects={subjects}
                blueprints={blueprints}
                onPaperApproved={() => {
                  loadAllData();
                  showSuccess('Question paper saved & locked in Paper Collection.');
                  setActiveSection('paperSecurity');
                }}
              />
            ) : (
              <HODBatchSEEPaperGen
                currentUser={currentUser}
                subjects={subjects}
                onPaperApproved={() => {
                  loadAllData();
                  showSuccess('Batch SEE question papers saved & locked in Paper Collection.');
                  setActiveSection('paperSecurity');
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 9: ADMIN PAPER COLLECTION & PASSCODE SECURITY VAULT
      ========================================================================= */}
      {activeSection === 'paperSecurity' && (
        <div className="space-y-4 min-w-0">
          {/* Saved Paper Collection (Always prompts for passcode on open) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 font-bold">
                  Confidential Admin Repository · Passcode Required Every Open
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span>Admin Paper Collection (Saved SEE &amp; CIE Papers)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All saved examination papers (SEE Main, SEE Model, and CIE) and their Scheme &amp; Solutions live exclusively here. Papers are never shared inside the app with HODs or faculty — enter your set passcode to open, inspect, and download Question Paper &amp; Scheme PDFs when needed.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAllData}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {paperHistory.length === 0 ? (
              <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500 space-y-2">
                <Lock className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="font-semibold text-slate-700">No Papers Saved in Paper Collection Yet</div>
                <p>
                  Generate a SEE or CIE paper in <strong>Paper Generation</strong>, review it in Official Print, and click <strong>Save to Paper Collection</strong> with a confidential passcode.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {paperHistory.map((paper) => {
                  const status = paper.workflowStatus || 'DRAFT';
                  const category = paper.paperCategory || (paper.examType === 'CIE' ? 'CIE' : paper.isConfidential ? 'SEE_MAIN' : 'SEE_MODEL');
                  const cieMeta = category === 'CIE' ? getPaperCieInfo(paper) : null;
                  const hasPasscode = Boolean(paper.passcodeConfigured);
                  const isEditorOpen = openPasscodeEditorId === paper.id;

                  return (
                    <div key={paper.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                              {paper.subjectCode}
                            </span>
                            <span className="font-bold text-slate-900 text-sm">{paper.subjectName}</span>
                            <span
                              className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${
                                category === 'SEE_MAIN'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : category === 'CIE'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            >
                              {category === 'SEE_MAIN'
                                ? 'SEE MAIN · CONFIDENTIAL'
                                : category === 'CIE'
                                ? `${cieMeta?.displayLabel?.toUpperCase() || 'CIE'} · INTERNAL`
                                : 'SEE MODEL'}
                            </span>
                            {paper.paperSet && (
                              <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                {paper.paperSet}
                              </span>
                            )}
                            <span
                              className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${
                                hasPasscode
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {hasPasscode ? `Passcode Locked v${paper.passcodeVersion || 1}` : 'Passcode Required'}
                            </span>
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded border bg-slate-100 text-slate-700 border-slate-300">
                              Admin Vault Only
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {paper.paperCode} · {cieMeta ? `${cieMeta.displayLabel} (${cieMeta.moduleRangeLabel})` : paper.examType} ({paper.maximumMarks}M) · Author: {paper.generatedByName} · Saved: {paper.savedToCollectionAt || paper.generatedAt}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setOpenPasscodeEditorId(isEditorOpen ? null : paper.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border bg-white hover:bg-slate-100 text-slate-800 border-slate-300"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-rose-600" />
                            <span>{hasPasscode ? 'Change Passcode' : 'Set Passcode'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenCollectionPaper(paper)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300"
                          >
                            <Lock className="w-3.5 h-3.5 text-rose-600" />
                            <span>Open Paper (Passcode Required)</span>
                          </button>
                        </div>
                      </div>

                      {isEditorOpen && (
                        <div className="p-3 bg-white border border-rose-200 rounded-lg flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                          <div className="flex items-center gap-1.5 text-rose-900 font-semibold shrink-0">
                            <KeyRound className="w-3.5 h-3.5 text-rose-600" />
                            <span>{hasPasscode ? 'New Confidential Passcode:' : 'Create Confidential Passcode:'}</span>
                          </div>
                          <input
                            type="password"
                            value={perPaperPasscodeInputs[paper.id] || ''}
                            onChange={(e) =>
                              setPerPaperPasscodeInputs((prev) => ({ ...prev, [paper.id]: e.target.value }))
                            }
                            placeholder="Min 6 characters (hashed securely)..."
                            className="flex-1 px-3 py-1.5 border border-slate-300 rounded-md font-mono text-xs"
                            autoComplete="new-password"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={savingPasscodePaperId === paper.id}
                              onClick={() => handleSavePerPaperPasscode(paper.id)}
                              className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded-md cursor-pointer"
                            >
                              {savingPasscodePaperId === paper.id ? 'Sealing...' : 'Save Passcode & Lock'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenPasscodeEditorId(null)}
                              className="px-2.5 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-md cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200">
                        <input
                          type="text"
                          value={paperFeedbackNote[paper.id] || ''}
                          onChange={(e) => setPaperFeedbackNote((prev) => ({ ...prev, [paper.id]: e.target.value }))}
                          placeholder="Controller / Admin audit remark..."
                          className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          {status !== 'HOD_APPROVED' && (
                            <button
                              type="button"
                              disabled={paperActionBusyId === paper.id}
                              onClick={() => handleAdminPaperWorkflow(paper.id, 'APPROVE_CONFIDENTIAL')}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Seal Confidentially</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={paperActionBusyId === paper.id}
                            onClick={() => handleAdminPaperWorkflow(paper.id, 'REQUEST_CORRECTION')}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Return for Revision
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 10: INSTITUTIONAL QUESTION BANK ANALYTICS
      ========================================================================= */}
      {activeSection === 'analytics' && (
        <QuestionBankAnalyticsPanel
          subjects={subjects}
          questions={questions}
          onQuestionsUpdated={loadAllData}
        />
      )}

      {/* =========================================================================
          MODALS & DIALOGS
      ========================================================================= */}

      {/* 1. Create Department Modal */}
      {showAddDeptModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Create New Academic Department</h3>
              </div>
              <button onClick={() => setShowAddDeptModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Department Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ME, CV, EEE"
                    value={newDeptCode}
                    onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Established Year
                  </label>
                  <input
                    type="number"
                    value={newDeptEstYear}
                    onChange={(e) => setNewDeptEstYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Department Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Department of Mechanical Engineering"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Program Degree Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. B.E. Mechanical Engineering"
                  value={newDeptProgram}
                  onChange={(e) => setNewDeptProgram(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Institutional Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Brief description of department scope, labs, and accreditation..."
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDept}
                  className="w-full sm:w-auto px-5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingDept ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Create Department</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Edit Department Modal */}
      {editingDept && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Edit Department: {editingDept.code}</h3>
              </div>
              <button onClick={() => setEditingDept(null)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateDepartment} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department Code</label>
                  <input
                    type="text"
                    required
                    value={editingDept.code}
                    onChange={(e) => setEditingDept({ ...editingDept, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Established Year</label>
                  <input
                    type="number"
                    value={editingDept.establishedYear}
                    onChange={(e) => setEditingDept({ ...editingDept, establishedYear: parseInt(e.target.value, 10) || 2001 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  value={editingDept.name}
                  onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Program</label>
                <input
                  type="text"
                  value={editingDept.program}
                  onChange={(e) => setEditingDept({ ...editingDept, program: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editingDept.description}
                  onChange={(e) => setEditingDept({ ...editingDept, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingDept(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Delete Department Warning Modal */}
      {deletingDept && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-rose-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-200 shrink-0" />
                <h3 className="font-bold text-sm">Delete Department Confirmation</h3>
              </div>
              <button onClick={() => setDeletingDept(null)} className="text-slate-300 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to delete <strong>{deletingDept.name} ({deletingDept.code})</strong>?
              </p>

              {deleteDeptError ? (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg space-y-2">
                  <div className="font-bold">Validation Warning:</div>
                  <p>{deleteDeptError}</p>
                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => handleDeleteDepartment(deletingDept, true)}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded text-xs cursor-pointer"
                    >
                      Force Delete All Dependent Records
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500">
                  This action validates whether active faculty, students, or curriculum subjects are linked to this department before proceeding.
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setDeletingDept(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteDepartment(deletingDept, false)}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Confirm Delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Assign / Replace HOD Modal */}
      {showAssignHodModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Assign Head of Department (HOD)</h3>
              </div>
              <button onClick={() => setShowAssignHodModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignDepartmentHod} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Department</label>
                <select
                  value={assignHodDeptId}
                  onChange={(e) => {
                    setAssignHodDeptId(e.target.value);
                    setAssignHodFacultyId('');
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} - {d.name} {d.hodName ? `(Current HOD: ${d.hodName})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Faculty Member</label>
                <select
                  value={assignHodFacultyId}
                  onChange={(e) => setAssignHodFacultyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  <option value="">-- Choose faculty member --</option>
                  {users
                    .filter((u) => u.departmentId === assignHodDeptId && (u.role === 'FACULTY' || u.role === 'HOD'))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.designation} · ID: {f.employeeId || f.lecturerId})
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
                Designating this faculty member will promote their account role to <strong>HOD</strong> and grant them full governance rights over this department's syllabus, faculty allocations, and question bank.
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignHodModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!assignHodFacultyId}
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Confirm HOD Assignment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Add Student Modal */}
      {showAddStudentModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Enroll New Student</h3>
              </div>
              <button onClick={() => setShowAddStudentModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Student Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={newStuName}
                    onChange={(e) => setNewStuName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    USN / Register Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1JB25MC045"
                    value={newStuUSN}
                    onChange={(e) => setNewStuUSN(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Official Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. student@college.edu"
                    value={newStuEmail}
                    onChange={(e) => setNewStuEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={newStuPhone}
                    onChange={(e) => setNewStuPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Department <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newStuDeptId}
                  onChange={(e) => setNewStuDeptId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={newStuSem}
                    onChange={(e) => setNewStuSem(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Specialization</label>
                  <select
                    value={newStuSpec}
                    onChange={(e) => setNewStuSpec(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Common">Common</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Cloud Computing">Cloud Computing</option>
                    <option value="Data Science">Data Science</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Admission Year</label>
                  <input
                    type="text"
                    value={newStuAdmYear}
                    onChange={(e) => setNewStuAdmYear(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddStudentModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStu}
                  className="w-full sm:w-auto px-5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingStu ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Enroll Student</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Edit Student Modal */}
      {editingStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm truncate">Edit Student: {editingStudent.name}</h3>
              </div>
              <button onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStudent} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.name}
                    onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">USN</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.usn || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, usn: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={editingStudent.email}
                    onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editingStudent.status}
                    onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Graduated">Graduated</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={editingStudent.departmentId}
                  onChange={(e) => setEditingStudent({ ...editingStudent, departmentId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={editingStudent.semester || 1}
                    onChange={(e) => setEditingStudent({ ...editingStudent, semester: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Specialization</label>
                  <input
                    type="text"
                    value={editingStudent.specialization || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, specialization: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Student Profile Modal */}
      {viewingStudentProfile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-400 shrink-0" />
                <h3 className="font-bold text-sm">Student Academic Profile</h3>
              </div>
              <button onClick={() => setViewingStudentProfile(null)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="min-w-0">
                  <h4 className="text-base font-bold text-slate-900 truncate">{viewingStudentProfile.name}</h4>
                  <span className="font-mono text-indigo-700 font-bold text-xs">{viewingStudentProfile.usn}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                    viewingStudentProfile.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {viewingStudentProfile.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 block">Department:</span>
                  <span className="font-bold text-slate-900">{viewingStudentProfile.departmentName}</span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 block">Semester & Spec:</span>
                  <span className="font-bold text-slate-900">
                    Sem {viewingStudentProfile.semester} · {viewingStudentProfile.specialization || 'General'}
                  </span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 font-mono">
                  <span className="text-[10px] font-semibold text-slate-500 block">Academic Year:</span>
                  <span>{viewingStudentProfile.academicYear}</span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 font-mono">
                  <span className="text-[10px] font-semibold text-slate-500 block">Admission Year:</span>
                  <span>{viewingStudentProfile.admissionYear || '2025'}</span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 sm:col-span-2 font-mono break-all">
                  <span className="text-[10px] font-semibold text-slate-500 block">Email & Phone:</span>
                  <div>{viewingStudentProfile.email}</div>
                  <div>{viewingStudentProfile.phone || 'Phone not provided'}</div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setViewingStudentProfile(null)}
                  className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg cursor-pointer"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Add Faculty Modal */}
      {showAddFacModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm">Add New Faculty Member</h3>
              </div>
              <button onClick={() => setShowAddFacModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateFaculty} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Rajesh Kumar"
                    value={newFacName}
                    onChange={(e) => setNewFacName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Employee ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 110500120"
                    value={newFacEmpId}
                    onChange={(e) => setNewFacEmpId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Official Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. rajeshkumar@sjbit.edu.in"
                    value={newFacEmail}
                    onChange={(e) => setNewFacEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <select
                    value={newFacDesignation}
                    onChange={(e) => setNewFacDesignation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Asst. Professor">Asst. Professor</option>
                    <option value="Associate Professor">Associate Professor</option>
                    <option value="Professor">Professor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Department <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newFacDeptId}
                  onChange={(e) => setNewFacDeptId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  placeholder="+91 98450 12345"
                  value={newFacPhone}
                  onChange={(e) => setNewFacPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
                A random 6-digit temporary password will be generated automatically and displayed to you upon creation.
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddFacModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingFac}
                  className="w-full sm:w-auto px-5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingFac ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Add Faculty Member</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8B. Edit Faculty Details Modal */}
      {editingFaculty && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Edit3 className="w-5 h-5 text-orange-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base truncate">
                    Edit Faculty Details: {editingFaculty.name}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-300 truncate">
                    Update profile, designation, department, role permissions, and credentials
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingFaculty(null);
                  setEditFacNewPassword('');
                  setEditFacGenerateTempPass(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer p-1 shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateFaculty} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingFaculty.name}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Employee / Lecturer ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingFaculty.employeeId || editingFaculty.lecturerId || ''}
                    onChange={(e) =>
                      setEditingFaculty({
                        ...editingFaculty,
                        employeeId: e.target.value,
                        lecturerId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Official Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={editingFaculty.email}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+91 98450 12345"
                    value={editingFaculty.phone || ''}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={editingFaculty.departmentId}
                    onChange={(e) => {
                      const dept = departments.find((d) => d.id === e.target.value);
                      setEditingFaculty({
                        ...editingFaculty,
                        departmentId: e.target.value,
                        departmentName: dept?.name || editingFaculty.departmentName,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} - {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <select
                    value={editingFaculty.designation || 'Asst. Professor'}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, designation: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Asst. Professor">Asst. Professor</option>
                    <option value="Associate Professor">Associate Professor</option>
                    <option value="Professor">Professor</option>
                    <option value="Associate Professor & HOD">Associate Professor & HOD</option>
                    <option value="Professor & HOD">Professor & HOD</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Portal Role</label>
                  <select
                    value={editingFaculty.role}
                    onChange={(e) =>
                      setEditingFaculty({
                        ...editingFaculty,
                        role: e.target.value as 'FACULTY' | 'HOD',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-semibold"
                  >
                    <option value="FACULTY">FACULTY</option>
                    <option value="HOD">HOD (Dept Head)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Status</label>
                  <select
                    value={editingFaculty.status}
                    onChange={(e) =>
                      setEditingFaculty({
                        ...editingFaculty,
                        status: e.target.value as 'Active' | 'Inactive',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={editingFaculty.academicYear || '2026-2027'}
                    onChange={(e) => setEditingFaculty({ ...editingFaculty, academicYear: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cabin / Office Location</label>
                  <input
                    type="text"
                    placeholder="e.g. MCA Block - Room 204"
                    value={editingFaculty.cabin || editingFaculty.office || ''}
                    onChange={(e) =>
                      setEditingFaculty({
                        ...editingFaculty,
                        cabin: e.target.value,
                        office: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Research Interests</label>
                  <input
                    type="text"
                    placeholder="e.g. Machine Learning, Cloud Security"
                    value={editingFaculty.researchInterests || ''}
                    onChange={(e) =>
                      setEditingFaculty({ ...editingFaculty, researchInterests: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Faculty Bio / Academic Summary</label>
                <textarea
                  rows={2}
                  placeholder="Optional short academic profile or specialization notes..."
                  value={editingFaculty.bio || ''}
                  onChange={(e) => setEditingFaculty({ ...editingFaculty, bio: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              {/* Optional Credentials & Password Controls */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Password & Credential Management (Optional)</span>
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editFacGenerateTempPass}
                      onChange={(e) => {
                        setEditFacGenerateTempPass(e.target.checked);
                        if (e.target.checked) setEditFacNewPassword('');
                      }}
                      className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                    />
                    <span>Generate New 6-Digit Temp Password</span>
                  </label>
                </div>

                {!editFacGenerateTempPass ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Set New Password (leave blank to keep unchanged)
                      </label>
                      <input
                        type="text"
                        placeholder="Optional new password"
                        value={editFacNewPassword}
                        onChange={(e) => setEditFacNewPassword(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-md font-mono bg-white"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 pb-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingFaculty.mustChangePassword)}
                        onChange={(e) =>
                          setEditingFaculty({ ...editingFaculty, mustChangePassword: e.target.checked })
                        }
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Require password change on next login</span>
                    </label>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                    A fresh 6-digit temporary password will be generated on save and shown so you can share it with the faculty member.
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingFaculty(null);
                    setEditFacNewPassword('');
                    setEditFacGenerateTempPass(false);
                  }}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingFac}
                  className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isUpdatingFac ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>{isUpdatingFac ? 'Saving...' : 'Save Faculty Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8C. View Faculty Profile Modal */}
      {viewingFacultyProfile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400 shrink-0" />
                <h3 className="font-bold text-sm">Faculty Member Profile</h3>
              </div>
              <button
                onClick={() => setViewingFacultyProfile(null)}
                className="text-slate-400 hover:text-white cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-bold text-slate-900">{viewingFacultyProfile.name}</h4>
                    {viewingFacultyProfile.role === 'HOD' && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                        Department HOD
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 font-medium mt-0.5">
                    {viewingFacultyProfile.designation || 'Faculty Member'}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                    viewingFacultyProfile.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-100 text-rose-800 border border-rose-200'
                  }`}
                >
                  {viewingFacultyProfile.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 font-mono">
                  <span className="text-[10px] font-semibold text-slate-500 block font-sans">Employee ID:</span>
                  <span className="font-bold text-indigo-700">
                    {viewingFacultyProfile.employeeId || viewingFacultyProfile.lecturerId || 'N/A'}
                  </span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 block">Department:</span>
                  <span className="font-bold text-slate-900">
                    {departments.find((d) => d.id === viewingFacultyProfile.departmentId)?.name ||
                      viewingFacultyProfile.departmentName}
                  </span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 font-mono break-all sm:col-span-2">
                  <span className="text-[10px] font-semibold text-slate-500 block font-sans">Email & Contact:</span>
                  <div>{viewingFacultyProfile.email}</div>
                  <div>{viewingFacultyProfile.phone || 'Phone not provided'}</div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 block">Office / Cabin:</span>
                  <span>{viewingFacultyProfile.cabin || viewingFacultyProfile.office || 'Not specified'}</span>
                </div>

                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 font-mono">
                  <span className="text-[10px] font-semibold text-slate-500 block font-sans">Academic Year:</span>
                  <span>{viewingFacultyProfile.academicYear || '2026-2027'}</span>
                </div>

                {viewingFacultyProfile.researchInterests && (
                  <div className="p-2.5 bg-slate-50 rounded border border-slate-200 sm:col-span-2">
                    <span className="text-[10px] font-semibold text-slate-500 block">Research Interests:</span>
                    <span>{viewingFacultyProfile.researchInterests}</span>
                  </div>
                )}

                {viewingFacultyProfile.bio && (
                  <div className="p-2.5 bg-slate-50 rounded border border-slate-200 sm:col-span-2">
                    <span className="text-[10px] font-semibold text-slate-500 block">Academic Bio:</span>
                    <p className="text-slate-700 mt-0.5 leading-relaxed">{viewingFacultyProfile.bio}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingFacultyProfile(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingFacultyProfile;
                    setViewingFacultyProfile(null);
                    setEditFacNewPassword('');
                    setEditFacGenerateTempPass(false);
                    setEditingFaculty({ ...target });
                  }}
                  className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Faculty Details</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. Temporary Password Credentials Modal */}
      {createdFacPasswordModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-emerald-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
                <h3 className="font-bold text-sm">Faculty Account Credentials</h3>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">Faculty Name:</span>
                  <span className="font-bold text-sm text-slate-900">{createdFacPasswordModal.name}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Employee ID:</span>
                    <span className="font-bold text-indigo-700">{createdFacPasswordModal.empId}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Email:</span>
                    <span className="text-slate-800 truncate block">{createdFacPasswordModal.email}</span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Department:</span>
                  <span className="text-slate-800 font-medium">{createdFacPasswordModal.deptName}</span>
                </div>
              </div>

              {/* 6-Digit Password Box */}
              <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl space-y-2 text-center">
                <span className="text-xs font-semibold text-amber-900 uppercase tracking-wider block">
                  6-Digit Temporary Password
                </span>
                <div className="font-mono font-black text-3xl tracking-widest text-slate-900 py-1">
                  {createdFacPasswordModal.tempPass}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = `SJBIT PaperGenAI Faculty Credentials:\nName: ${createdFacPasswordModal.name}\nEmployee ID: ${createdFacPasswordModal.empId}\nEmail: ${createdFacPasswordModal.email}\nTemp Password: ${createdFacPasswordModal.tempPass}`;
                    navigator.clipboard.writeText(text);
                    showSuccess('Credentials copied to clipboard!');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-900 font-semibold rounded-md transition-colors text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Login Credentials</span>
                </button>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setCreatedFacPasswordModal(null)}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs cursor-pointer"
                >
                  Done & Dismiss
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
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-rose-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-200 shrink-0" />
                <h3 className="font-bold text-base">Delete Faculty Member</h3>
              </div>
              <button
                onClick={() => setFacultyToDelete(null)}
                className="text-rose-200 hover:text-white cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                Are you sure you want to permanently delete the faculty record for{' '}
                <strong className="font-bold">{facultyToDelete.name}</strong>?
              </div>

              <div className="space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-700 break-all">
                <div>Employee ID: <strong>{facultyToDelete.employeeId || facultyToDelete.lecturerId}</strong></div>
                <div>Designation: <strong>{facultyToDelete.designation || 'Faculty'}</strong></div>
                <div>Official Email: <strong>{facultyToDelete.email}</strong></div>
                <div>Department: <strong>{facultyToDelete.departmentName || facultyToDelete.departmentId}</strong></div>
              </div>

              <label className="flex items-start gap-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceDeleteFaculty}
                  onChange={(e) => setForceDeleteFaculty(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <span className="text-[11px] text-amber-900 leading-tight">
                  <strong>Force delete & revoke course allocations:</strong> Check this if this instructor has active subject assignments or question bank contributions that need to be detached.
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFacultyToDelete(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteFaculty}
                  disabled={isDeletingFaculty}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingFaculty ? 'Deleting...' : 'Confirm & Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 10. Add Subject Modal */}
      {showAddSubjectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm sm:text-base">Add New Curriculum Subject</h3>
              </div>
              <button onClick={() => setShowAddSubjectModal(false)} className="text-slate-400 hover:text-white cursor-pointer p-1" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubject} className="p-4 sm:p-6 space-y-3 sm:space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Subject Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 21CS51, 25MCAT301"
                    value={newSubjCode}
                    onChange={(e) => setNewSubjCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Credits</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={newSubjCredits}
                    onChange={(e) => setNewSubjCredits(parseInt(e.target.value, 10) || 4)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Subject Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Artificial Intelligence & Machine Learning"
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Department <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newSubjDeptId}
                  onChange={(e) => setNewSubjDeptId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={newSubjSem}
                    onChange={(e) => setNewSubjSem(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={newSubjCategory}
                    onChange={(e) => setNewSubjCategory(e.target.value as any)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Essential / Common">Essential / Common</option>
                    <option value="Specialization-Specific">Specialization-Specific</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Specialization</label>
                  <select
                    value={newSubjSpec}
                    onChange={(e) => setNewSubjSpec(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Common">Common</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Cloud Computing">Cloud Computing</option>
                    <option value="Data Science">Data Science</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-[11px]">
                Upon creation, 5 official syllabus modules and standard Course Outcome mappings will be initialized for this subject.
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddSubjectModal(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSubj}
                  className="w-full sm:w-auto px-5 py-2 bg-[#D9531E] hover:bg-[#b84214] text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingSubj ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Create Subject</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 11. View Subject Details & Full Syllabus Modal */}
      {viewingSubjectDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm truncate">
                  {viewingSubjectDetail.code}: {viewingSubjectDetail.name}
                </h3>
              </div>
              <button onClick={() => setViewingSubjectDetail(null)} className="text-slate-400 hover:text-white cursor-pointer p-1 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-slate-700">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Department:</span>
                  <span className="font-bold text-slate-900 break-words">{viewingSubjectDetail.departmentName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Semester:</span>
                  <span className="font-bold text-slate-900">Sem {viewingSubjectDetail.semester}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Credits:</span>
                  <span className="font-bold text-slate-900">{viewingSubjectDetail.credits} Credits</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Category:</span>
                  <span className="font-medium text-slate-800 break-words">{viewingSubjectDetail.category}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900 uppercase tracking-wider text-xs">
                    Curriculum Modules & Topics ({viewingSubjectDetail.modules.length} Modules):
                  </h4>
                  {viewingSubjectDetail.syllabusPdfUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setViewingSyllabusPdf({
                          url: resolvePreviewPdfUrl(viewingSubjectDetail.syllabusPdfUrl!),
                          title: viewingSubjectDetail.syllabusPdfName || `${viewingSubjectDetail.code} Official Syllabus PDF`,
                          code: viewingSubjectDetail.code,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[11px] font-semibold border border-indigo-200 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Preview Syllabus PDF</span>
                    </button>
                  )}
                </div>

                {viewingSubjectDetail.modules.map((m) => (
                  <div key={m.moduleNumber} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-900">
                      <span className="break-words">Module {m.moduleNumber}: {m.title}</span>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">{m.plannedHours} Hours</span>
                    </div>

                    <ul className="list-disc pl-5 space-y-0.5 text-slate-700 text-[11px] break-words">
                      {m.officialTopics.map((top, idx) => (
                        <li key={idx}>{top}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Separate Course Outcomes Group (4 COs: CO1–CO4) */}
              {(() => {
                const separateCOs = getSeparateCourseOutcomes(viewingSubjectDetail);
                return (
                  <div className="p-3.5 bg-indigo-50/50 rounded-lg border border-indigo-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-indigo-950 uppercase tracking-wider text-xs">
                        Course Outcomes ({separateCOs.length} COs — Separate Group):
                      </h4>
                      <span className="text-[10px] font-mono font-bold bg-white text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                        CO1–CO4
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {separateCOs.map((co) => (
                        <div key={co.code} className="p-2.5 bg-white rounded border border-indigo-100 flex items-start gap-2 min-w-0">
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

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setViewingSubjectDetail(null)}
                  className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reliable Syllabus PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={Boolean(viewingSyllabusPdf)}
        url={viewingSyllabusPdf?.url || ''}
        title={viewingSyllabusPdf?.title || 'Official Syllabus PDF'}
        subtitle={viewingSyllabusPdf ? `Course: ${viewingSyllabusPdf.code}` : undefined}
        onClose={() => setViewingSyllabusPdf(null)}
      />

      {/* 12. View Department Details Modal */}
      {viewingDeptDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-5 h-5 text-orange-400 shrink-0" />
                <h3 className="font-bold text-sm truncate">
                  {viewingDeptDetail.code} · {viewingDeptDetail.name}
                </h3>
              </div>
              <button onClick={() => setViewingDeptDetail(null)} className="text-slate-400 hover:text-white cursor-pointer p-1 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed break-words">{viewingDeptDetail.description}</p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Established</span>
                  <span className="font-bold text-sm text-slate-900">{viewingDeptDetail.establishedYear}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Faculty Members</span>
                  <span className="font-bold text-sm text-blue-700">
                    {users.filter((u) => u.departmentId === viewingDeptDetail.id && u.role === 'FACULTY').length}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Enrolled Students</span>
                  <span className="font-bold text-sm text-emerald-700">
                    {users.filter((u) => u.departmentId === viewingDeptDetail.id && u.role === 'STUDENT').length}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Subjects</span>
                  <span className="font-bold text-sm text-amber-700">
                    {subjects.filter((s) => s.departmentId === viewingDeptDetail.id).length}
                  </span>
                </div>
              </div>

              {/* HOD Card */}
              <div className="p-3.5 bg-amber-50/50 border border-amber-200 rounded-lg text-xs space-y-1">
                <span className="text-[10px] uppercase font-bold text-amber-800 tracking-wider">
                  Head of Department (HOD):
                </span>
                <div className="font-bold text-slate-900 text-sm break-words">
                  {users.find((u) => u.id === viewingDeptDetail.hodId)?.name || viewingDeptDetail.hodName || 'Unassigned'}
                </div>
                <div className="text-[11px] font-mono text-slate-600 break-all">
                  ID: {users.find((u) => u.id === viewingDeptDetail.hodId)?.employeeId || viewingDeptDetail.hodLecturerId || '—'} ·{' '}
                  Email: {users.find((u) => u.id === viewingDeptDetail.hodId)?.email || '—'}
                </div>
              </div>

              {/* Roster Previews */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>Assigned Department Faculty:</span>
                  <span className="text-slate-500 font-mono text-[11px]">
                    {users.filter((u) => u.departmentId === viewingDeptDetail.id && u.role === 'FACULTY').length} Staff
                  </span>
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-48 overflow-y-auto">
                  {users
                    .filter((u) => u.departmentId === viewingDeptDetail.id && u.role === 'FACULTY')
                    .map((fac) => (
                      <div key={fac.id} className="p-2.5 flex flex-wrap items-center justify-between gap-1 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900">{fac.name}</span>
                          <span className="text-[11px] text-slate-500 ml-1.5">({fac.designation})</span>
                        </div>
                        <span className="font-mono text-slate-500 text-[11px] break-all">{fac.email}</span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setViewingDeptDetail(null)}
                  className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 13. Edit Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Edit Subject: {editingSubject.code}</h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-300">Update curriculum metadata, credits, and specialization track</p>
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

            <form onSubmit={handleUpdateSubject} className="p-4 sm:p-6 space-y-3 sm:space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Course Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingSubject.code}
                    onChange={(e) =>
                      setEditingSubject({ ...editingSubject, code: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Credits <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={editingSubject.credits}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        credits: parseInt(e.target.value, 10) || 4,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Course Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingSubject.name}
                  onChange={(e) =>
                    setEditingSubject({ ...editingSubject, name: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={editingSubject.departmentId}
                  onChange={(e) => {
                    const dept = departments.find((d) => d.id === e.target.value);
                    setEditingSubject({
                      ...editingSubject,
                      departmentId: e.target.value,
                      departmentName: dept?.name || editingSubject.departmentName,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={editingSubject.semester}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        semester: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Specialization</label>
                  <select
                    value={editingSubject.specialization || 'Common'}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        specialization: e.target.value,
                        category:
                          e.target.value === 'Common' || e.target.value === 'All'
                            ? 'Essential / Common'
                            : 'Specialization-Specific',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Common">Common</option>
                    <option value="All">All / Core</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Cloud Computing">Cloud Computing</option>
                    <option value="Data Science">Data Science</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 14. Assign Faculty to Course Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-teal-800 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-teal-300 shrink-0" />
                <div>
                  <h3 className="font-bold text-sm">Assign Faculty to Subject</h3>
                  <p className="text-[11px] text-teal-200">Map instructor workload and course teaching responsibility</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAssignModal(false);
                  setSelectedSubjectForAssign(null);
                }}
                className="text-teal-200 hover:text-white cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Select Subject <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={assignSubjectId}
                  onChange={(e) => {
                    setAssignSubjectId(e.target.value);
                    const sub = subjects.find((s) => s.id === e.target.value);
                    if (sub) {
                      setAssignSemester(sub.semester || 3);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-medium"
                >
                  <option value="">-- Choose a Course --</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name} (Sem {s.semester} - {s.specialization || s.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Select Faculty Member <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={assignFacultyId}
                  onChange={(e) => setAssignFacultyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-medium"
                >
                  <option value="">-- Choose Faculty Member --</option>
                  {users
                    .filter((u) => u.role === 'FACULTY' || u.role === 'HOD')
                    .map((fac) => (
                      <option key={fac.id} value={fac.id}>
                        {fac.name} ({fac.designation || fac.role}) - Lecturer ID: {fac.employeeId || fac.lecturerId || 'N/A'} - {fac.departmentName || 'MCA'}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={assignSemester}
                    onChange={(e) => setAssignSemester(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={assignAcademicYear}
                    onChange={(e) => setAssignAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-teal-800 text-[11px] leading-relaxed">
                <strong>Authorization Note:</strong> This allocation will assign the instructor to the course question bank, syllabus delivery, and internal assessment modules for this semester cohort.
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAssignModal(false);
                    setSelectedSubjectForAssign(null);
                  }}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAssign}
                  className="w-full sm:w-auto px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingAssign ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Confirm Allocation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 15. Revoke Assignment Confirmation Modal */}
      {assignmentToRevoke && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-in fade-in max-h-[92vh] flex flex-col">
            <div className="px-4 sm:px-6 py-3 sm:py-4 bg-rose-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-200 shrink-0" />
                <h3 className="font-bold text-base">Revoke Course Allocation</h3>
              </div>
              <button
                onClick={() => setAssignmentToRevoke(null)}
                className="text-rose-200 hover:text-white cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                Are you sure you want to revoke the course allocation for{' '}
                <strong className="font-bold">{assignmentToRevoke.facultyName}</strong> on{' '}
                <strong className="font-bold">{assignmentToRevoke.subjectCode} ({assignmentToRevoke.subjectName})</strong>?
              </div>

              <div className="space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-700">
                <div>Faculty: <strong>{assignmentToRevoke.facultyName}</strong> (Lecturer ID: {assignmentToRevoke.lecturerId})</div>
                <div>Course: <strong>{assignmentToRevoke.subjectCode} - {assignmentToRevoke.subjectName}</strong></div>
                <div>Semester & Year: <strong>Sem {assignmentToRevoke.semester} ({assignmentToRevoke.academicYear})</strong></div>
                <div>Assigned By: <strong>{assignmentToRevoke.assignedByHOD || 'Dr. Nagamani S'}</strong></div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignmentToRevoke(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRevokeAssignment}
                  disabled={isRevokingAssign}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isRevokingAssign ? 'Revoking...' : 'Confirm Revoke'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      </div>

      {viewingAdminPaper && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-50 overflow-y-auto p-3 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible">
          <div className="max-w-5xl mx-auto print:max-w-none">
            <OfficialPaperPrintView
              paper={viewingAdminPaper}
              currentUserRole={currentUser.role}
              collectionMode={true}
              onPaperUnlocked={(unlocked) => {
                setViewingAdminPaper(unlocked);
                setPaperHistory((prev) => prev.map((p) => (p.id === unlocked.id ? unlocked : p)));
                loadAllData();
              }}
              onBack={handleCloseViewingAdminPaper}
            />
          </div>
        </div>
      )}
    </div>
  );
};
