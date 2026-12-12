/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SupabaseClient } from '@supabase/supabase-js';
import {
  Department,
  User,
  Subject,
  FacultyAssignment,
  QuestionBankItem,
  ExamBlueprint,
  GeneratedQuestionPaper,
  OrQuestionPair,
  PaperFullQuestion,
  StudentPromotionRecord,
  StudentAnswerEvaluation,
  WorkflowComment,
  AuditLogEntry,
} from '../src/types/index.ts';
import { generateMarkingScheme } from '../src/utils/schemeUtils.ts';
import { computePaperDifficultyAnalysis } from '../src/utils/difficultyUtils.ts';

export interface SeeSecurityConfigRecord {
  codeHash: string;
  codeSalt: string;
  updatedAt: string;
  updatedById: string;
  updatedByName: string;
  version: number;
}

export interface SyncableAppState {
  departments: Department[];
  users: User[];
  specializations: string[];
  subjects: Subject[];
  facultyAssignments: FacultyAssignment[];
  questionBank: QuestionBankItem[];
  blueprints: ExamBlueprint[];
  promotionHistory: StudentPromotionRecord[];
  generatedPapers: GeneratedQuestionPaper[];
  answerEvaluations?: StudentAnswerEvaluation[];
  workflowComments?: WorkflowComment[];
  auditLogs?: AuditLogEntry[];
  seeSecurityConfig?: SeeSecurityConfigRecord;
}

// ==================== MAPPERS (TS <-> POSTGRESQL) ====================

const toDbDepartment = (d: Department) => ({
  id: d.id,
  code: d.code,
  name: d.name,
  program: d.program,
  hod_id: d.hodId || null,
  hod_name: d.hodName || null,
  hod_lecturer_id: d.hodLecturerId || null,
  total_faculty_count: d.totalFacultyCount ?? 0,
  total_student_count: d.totalStudentCount ?? 0,
  established_year: d.establishedYear ?? null,
  description: d.description || null,
});

const fromDbDepartment = (r: any): Department => ({
  id: r.id,
  code: r.code,
  name: r.name,
  program: r.program,
  hodId: r.hod_id || '',
  hodName: r.hod_name || 'Unassigned',
  hodLecturerId: r.hod_lecturer_id || '',
  totalFacultyCount: r.total_faculty_count ?? 0,
  totalStudentCount: r.total_student_count ?? 0,
  establishedYear: r.established_year ?? 2020,
  description: r.description || '',
});

const toDbUser = (u: User) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  designation: u.designation || null,
  employee_id: u.employeeId || null,
  lecturer_id: u.lecturerId || null,
  usn: u.usn || null,
  department_id: u.departmentId || '',
  department_name: u.departmentName || '',
  department: u.department || null,
  program: u.program || null,
  semester: u.semester ?? null,
  specialization: u.specialization || null,
  academic_year: u.academicYear || '2025-2026',
  admission_year: u.admissionYear || null,
  status: u.status || 'Active',
  phone: u.phone || null,
  cabin: u.cabin || null,
  office: u.office || null,
  research_interests: u.researchInterests || null,
  bio: u.bio || null,
  avatar: u.avatar || null,
  subjects: u.subjects || [],
  password: u.supabaseUserId ? null : u.password || null,
  temp_password: u.supabaseUserId ? null : u.tempPassword || null,
  must_change_password: Boolean(u.mustChangePassword),
  email_verified: Boolean(u.emailVerified),
  supabase_user_id: u.supabaseUserId || null,
  pending_approval: Boolean(u.pendingApproval),
});

const fromDbUser = (r: any): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  designation: r.designation || undefined,
  employeeId: r.employee_id || undefined,
  lecturerId: r.lecturer_id || undefined,
  usn: r.usn || undefined,
  departmentId: r.department_id || '',
  departmentName: r.department_name || '',
  department: r.department || undefined,
  program: r.program || undefined,
  semester: r.semester ?? undefined,
  specialization: r.specialization || undefined,
  academicYear: r.academic_year || '2025-2026',
  admissionYear: r.admission_year || undefined,
  status: r.status || 'Active',
  phone: r.phone || undefined,
  cabin: r.cabin || undefined,
  office: r.office || undefined,
  researchInterests: r.research_interests || undefined,
  bio: r.bio || undefined,
  avatar: r.avatar || undefined,
  subjects: Array.isArray(r.subjects) ? r.subjects : [],
  password: r.password || undefined,
  tempPassword: r.temp_password || undefined,
  mustChangePassword: Boolean(r.must_change_password),
  emailVerified: Boolean(r.email_verified),
  supabaseUserId: r.supabase_user_id || undefined,
  pendingApproval: Boolean(r.pending_approval),
});

const toDbSubject = (s: Subject) => ({
  id: s.id,
  code: s.code,
  name: s.name,
  program: s.program,
  department_id: s.departmentId || '',
  department_name: s.departmentName || '',
  specialization: s.specialization || null,
  subject_type: s.subjectType || null,
  category: s.category,
  semester: s.semester,
  academic_year: s.academicYear || '',
  credits: s.credits ?? 0,
  assigned_faculty_id: s.assignedFacultyId || null,
  assigned_faculty_name: s.assignedFacultyName || null,
  assigned_faculty_lecturer_id: s.assignedFacultyLecturerId || null,
  question_bank_count: s.questionBankCount ?? 0,
  syllabus_pdf_url: s.syllabusPdfUrl || null,
  syllabus_pdf_name: s.syllabusPdfName || null,
  syllabus_uploaded_at: s.syllabusUploadedAt || null,
  raw_pasted_syllabus: s.rawPastedSyllabus || null,
  syllabus_text: s.syllabusText || null,
  modules: s.modules || [],
  course_outcomes: s.courseOutcomes || [],
});

const fromDbSubject = (r: any): Subject => ({
  id: r.id,
  code: r.code,
  name: r.name,
  program: r.program,
  departmentId: r.department_id || '',
  departmentName: r.department_name || '',
  specialization: r.specialization || undefined,
  subjectType: r.subject_type || undefined,
  category: r.category,
  semester: r.semester,
  academicYear: r.academic_year || '',
  credits: Number(r.credits ?? 0),
  assignedFacultyId: r.assigned_faculty_id || undefined,
  assignedFacultyName: r.assigned_faculty_name || undefined,
  assignedFacultyLecturerId: r.assigned_faculty_lecturer_id || undefined,
  questionBankCount: r.question_bank_count ?? 0,
  syllabusPdfUrl: r.syllabus_pdf_url || undefined,
  syllabusPdfName: r.syllabus_pdf_name || undefined,
  syllabusUploadedAt: r.syllabus_uploaded_at || undefined,
  rawPastedSyllabus: r.raw_pasted_syllabus || undefined,
  syllabusText: r.syllabus_text || undefined,
  modules: Array.isArray(r.modules) ? r.modules : [],
  courseOutcomes: Array.isArray(r.course_outcomes) ? r.course_outcomes : undefined,
});

const toDbAssignment = (a: FacultyAssignment) => ({
  id: a.id,
  faculty_id: a.facultyId,
  faculty_name: a.facultyName,
  lecturer_id: a.lecturerId || null,
  faculty_lecturer_id: a.facultyLecturerId || null,
  subject_id: a.subjectId,
  subject_code: a.subjectCode,
  subject_name: a.subjectName,
  semester: a.semester ?? null,
  academic_year: a.academicYear || '',
  specialization: a.specialization || null,
  assigned_by_hod_id: a.assignedByHodId || null,
  assigned_by_hod: a.assignedByHOD || null,
  assigned_date: a.assignedDate || null,
  is_active: Boolean(a.isActive),
});

const fromDbAssignment = (r: any): FacultyAssignment => ({
  id: r.id,
  facultyId: r.faculty_id,
  facultyName: r.faculty_name,
  lecturerId: r.lecturer_id || '',
  facultyLecturerId: r.faculty_lecturer_id || undefined,
  subjectId: r.subject_id,
  subjectCode: r.subject_code,
  subjectName: r.subject_name,
  semester: r.semester ?? 1,
  academicYear: r.academic_year || '',
  specialization: r.specialization || undefined,
  assignedByHodId: r.assigned_by_hod_id || undefined,
  assignedByHOD: r.assigned_by_hod || undefined,
  assignedDate: r.assigned_date || '',
  isActive: Boolean(r.is_active),
});

const toDbQuestion = (q: QuestionBankItem) => ({
  id: q.id,
  subject_id: q.subjectId,
  subject_code: q.subjectCode,
  subject_name: q.subjectName,
  module_id: q.moduleId,
  topic: q.topic,
  course_outcome: q.courseOutcome,
  co_description: q.coDescription || null,
  question_text: q.questionText,
  blooms_level: q.bloomsLevel,
  difficulty: q.difficulty,
  marks: q.marks,
  solution: q.solution,
  created_by: q.createdBy || null,
  creator_lecturer_id: q.creatorLecturerId || null,
  created_at: q.createdAt || null,
  updated_at: q.updatedAt || null,
  usage_count: q.usageCount ?? 0,
  review_status: q.reviewStatus || 'APPROVED',
  revision_feedback: q.revisionFeedback || null,
  reviewed_by: q.reviewedBy || null,
  reviewed_at: q.reviewedAt || null,
  version: q.version ?? 1,
  version_history: q.versionHistory || [],
  ai_validation: q.aiValidation || null,
});

const fromDbQuestion = (r: any): QuestionBankItem => ({
  id: r.id,
  subjectId: r.subject_id,
  subjectCode: r.subject_code,
  subjectName: r.subject_name,
  moduleId: r.module_id,
  topic: r.topic,
  courseOutcome: r.course_outcome,
  coDescription: r.co_description || undefined,
  questionText: r.question_text,
  bloomsLevel: r.blooms_level,
  difficulty: r.difficulty,
  marks: r.marks,
  solution: r.solution,
  createdBy: r.created_by || '',
  creatorLecturerId: r.creator_lecturer_id || '',
  createdAt: r.created_at || '',
  updatedAt: r.updated_at || undefined,
  usageCount: r.usage_count ?? 0,
  reviewStatus: r.review_status || undefined,
  revisionFeedback: r.revision_feedback || undefined,
  reviewedBy: r.reviewed_by || undefined,
  reviewedAt: r.reviewed_at || undefined,
  version: r.version ?? undefined,
  versionHistory: Array.isArray(r.version_history) ? r.version_history : undefined,
  aiValidation: r.ai_validation || undefined,
});

const toDbBlueprint = (b: ExamBlueprint) => ({
  id: b.id,
  type: b.type || null,
  exam_type: b.examType || null,
  paper_category: b.paperCategory || null,
  name: b.name,
  subject_id: b.subjectId,
  subject_code: b.subjectCode || null,
  subject_name: b.subjectName || null,
  semester: b.semester ?? null,
  academic_year: b.academicYear || null,
  description: b.description || null,
  maximum_marks: b.maximumMarks ?? null,
  total_marks: b.totalMarks ?? null,
  duration_minutes: b.durationMinutes ?? 180,
  total_full_questions: b.totalFullQuestions ?? null,
  questions_to_answer: b.questionsToAnswer ?? null,
  number_of_or_pairs: b.numberOfOrPairs ?? null,
  marks_per_full_question: b.marksPerFullQuestion ?? null,
  sub_question_distribution: b.subQuestionDistribution || [],
  instructions: b.instructions || [],
  target_bloom_distribution: b.targetBloomDistribution || {},
  target_difficulty_distribution: b.targetDifficultyDistribution || {},
  difficulty_distribution: b.difficultyDistribution || {},
  co_target_distribution: b.coTargetDistribution || {},
  rbt_target_distribution: b.rbtTargetDistribution || {},
  slots: b.slots || [],
  modules: b.modules || [],
  is_custom_manual: Boolean(b.isCustomManual),
  is_official: Boolean(b.isOfficial),
  raw_blueprint_text: b.rawBlueprintText || null,
  blueprint_pdf_url: b.blueprintPdfUrl || null,
  blueprint_pdf_name: b.blueprintPdfName || null,
  created_at: b.createdAt || null,
  updated_at: b.updatedAt || null,
});

const fromDbBlueprint = (r: any): ExamBlueprint => ({
  id: r.id,
  type: r.type || undefined,
  examType: r.exam_type || undefined,
  paperCategory: r.paper_category || undefined,
  name: r.name,
  subjectId: r.subject_id,
  subjectCode: r.subject_code || undefined,
  subjectName: r.subject_name || undefined,
  semester: r.semester ?? undefined,
  academicYear: r.academic_year || undefined,
  description: r.description || undefined,
  maximumMarks: r.maximum_marks ?? undefined,
  totalMarks: r.total_marks ?? undefined,
  durationMinutes: r.duration_minutes ?? 180,
  totalFullQuestions: r.total_full_questions ?? undefined,
  questionsToAnswer: r.questions_to_answer ?? undefined,
  numberOfOrPairs: r.number_of_or_pairs ?? undefined,
  marksPerFullQuestion: r.marks_per_full_question ?? undefined,
  subQuestionDistribution: Array.isArray(r.sub_question_distribution) ? r.sub_question_distribution : undefined,
  instructions: Array.isArray(r.instructions) ? r.instructions : undefined,
  targetBloomDistribution: r.target_bloom_distribution || undefined,
  targetDifficultyDistribution: r.target_difficulty_distribution || undefined,
  difficultyDistribution: r.difficulty_distribution || undefined,
  coTargetDistribution: r.co_target_distribution || undefined,
  rbtTargetDistribution: r.rbt_target_distribution || undefined,
  slots: Array.isArray(r.slots) ? r.slots : undefined,
  modules: Array.isArray(r.modules) ? r.modules : undefined,
  isCustomManual: Boolean(r.is_custom_manual),
  isOfficial: Boolean(r.is_official),
  rawBlueprintText: r.raw_blueprint_text || undefined,
  blueprintPdfUrl: r.blueprint_pdf_url || undefined,
  blueprintPdfName: r.blueprint_pdf_name || undefined,
  createdAt: r.created_at || undefined,
  updatedAt: r.updated_at || undefined,
});

const buildSchemeOfValuation = (orPairs: OrQuestionPair[] = []) => {
  const entries: any[] = [];
  for (const pair of orPairs) {
    const branches: Array<{ branch: 'A' | 'B'; q?: PaperFullQuestion }> = [
      { branch: 'A', q: pair.questionA },
      { branch: 'B', q: pair.questionB },
    ];
    for (const { branch, q } of branches) {
      if (!q || !Array.isArray(q.subQuestions)) continue;
      for (const s of q.subQuestions) {
        entries.push({
          pairIndex: pair.pairIndex,
          moduleId: s.moduleId ?? pair.moduleId,
          moduleTitle: pair.moduleTitle,
          branch,
          questionNumber: q.questionNumber,
          subNumber: s.subNumber,
          questionId: s.questionId,
          questionText: s.text,
          topic: s.topic,
          marks: s.marks,
          courseOutcome: s.courseOutcome,
          bloomsLevel: s.bloomsLevel,
          difficulty: s.difficulty,
          source: s.source,
          markingScheme: generateMarkingScheme(s.marks, s.text, s.topic),
          modelSolution: s.solution,
        });
      }
    }
  }
  return entries;
};

const toDbPaper = (p: GeneratedQuestionPaper) => {
  const resolvedCategory =
    p.paperCategory ||
    p.blueprintSnapshot?.paperCategory ||
    (p.examType === 'CIE' ? 'CIE' : p.isConfidential ? 'SEE_MAIN' : 'SEE_MODEL');

  return {
    id: p.id,
    batch_id: p.batchId || null,
    paper_set: p.paperSet || null,
    paper_code: p.paperCode,
    title: p.title,
    subject_id: p.subjectId,
    subject_code: p.subjectCode,
    subject_name: p.subjectName,
    exam_type: p.examType,
    paper_category: resolvedCategory,
    academic_year: p.academicYear || '',
    semester: p.semester,
    duration_minutes: p.durationMinutes,
    maximum_marks: p.maximumMarks,
    instructions: p.instructions || [],
    or_pairs: p.orPairs || [],
    scheme_of_valuation:
      Array.isArray(p.schemeOfValuation) && p.schemeOfValuation.length > 0
        ? p.schemeOfValuation
        : buildSchemeOfValuation(p.orPairs || []),
    validation_report: p.validationReport || {},
    difficulty_analysis: p.difficultyAnalysis || computePaperDifficultyAnalysis(p.orPairs || []),
    generated_by_lecturer_id: p.generatedByLecturerId || '',
    generated_by_name: p.generatedByName || '',
    generated_at: p.generatedAt || '',
    approved: Boolean(p.approved),
    approved_at: p.approvedAt || null,
    approved_by_hod_name: p.approvedByHodName || null,
    workflow_status: p.workflowStatus || 'DRAFT',
    revision_notes: p.revisionNotes || null,
    is_confidential: Boolean(p.isConfidential ?? resolvedCategory === 'SEE_MAIN'),
    released_to_faculty_after_exam: Boolean(p.releasedToFacultyAfterExam),
    exam_completed_at: p.examCompletedAt || null,
    passcode_hash: p.passcodeHash || null,
    passcode_salt: p.passcodeSalt || null,
    passcode_version: p.passcodeVersion ?? 0,
    passcode_updated_at: p.passcodeUpdatedAt || null,
    passcode_set_by_name: p.passcodeSetByName || null,
    shared_with_hod: Boolean(p.sharedWithHod),
    sent_to_hod_at: p.sentToHodAt || null,
    sent_to_hod_by_name: p.sentToHodByName || null,
    saved_to_collection: Boolean(p.savedToCollection),
    saved_to_collection_at: p.savedToCollectionAt || null,
    version: p.version ?? 1,
    syllabus_snapshot: p.syllabusSnapshot || '',
    blueprint_snapshot: {
      ...(p.blueprintSnapshot || {}),
      paperCategory: resolvedCategory,
    },
  };
};

const fromDbPaper = (r: any): GeneratedQuestionPaper => ({
  id: r.id,
  batchId: r.batch_id || undefined,
  paperSet: r.paper_set || undefined,
  paperCode: r.paper_code,
  title: r.title,
  subjectId: r.subject_id,
  subjectCode: r.subject_code,
  subjectName: r.subject_name,
  examType: r.exam_type,
  paperCategory:
    r.paper_category ||
    r.blueprint_snapshot?.paperCategory ||
    (r.exam_type === 'CIE' ? 'CIE' : r.is_confidential ? 'SEE_MAIN' : 'SEE_MODEL'),
  academicYear: r.academic_year || '',
  semester: r.semester,
  durationMinutes: r.duration_minutes,
  maximumMarks: r.maximum_marks,
  instructions: Array.isArray(r.instructions) ? r.instructions : [],
  orPairs: Array.isArray(r.or_pairs) ? r.or_pairs : [],
  schemeOfValuation: Array.isArray(r.scheme_of_valuation) ? r.scheme_of_valuation : undefined,
  validationReport: r.validation_report || { isValid: false, score: 0, checks: [], overallSummary: '' },
  difficultyAnalysis:
    r.difficulty_analysis && Array.isArray(r.difficulty_analysis.breakdown)
      ? r.difficulty_analysis
      : computePaperDifficultyAnalysis(Array.isArray(r.or_pairs) ? r.or_pairs : []),
  generatedByLecturerId: r.generated_by_lecturer_id || '',
  generatedByName: r.generated_by_name || '',
  generatedAt: r.generated_at || '',
  approved: Boolean(r.approved),
  approvedAt: r.approved_at || undefined,
  approvedByHodName: r.approved_by_hod_name || undefined,
  workflowStatus: r.workflow_status || undefined,
  revisionNotes: r.revision_notes || undefined,
  isConfidential: Boolean(r.is_confidential),
  releasedToFacultyAfterExam: Boolean(r.released_to_faculty_after_exam),
  examCompletedAt: r.exam_completed_at || undefined,
  passcodeHash: r.passcode_hash || undefined,
  passcodeSalt: r.passcode_salt || undefined,
  passcodeVersion: r.passcode_version ?? undefined,
  passcodeUpdatedAt: r.passcode_updated_at || undefined,
  passcodeSetByName: r.passcode_set_by_name || undefined,
  sharedWithHod: Boolean(r.shared_with_hod),
  sentToHodAt: r.sent_to_hod_at || undefined,
  sentToHodByName: r.sent_to_hod_by_name || undefined,
  savedToCollection: Boolean(r.saved_to_collection),
  savedToCollectionAt: r.saved_to_collection_at || undefined,
  version: r.version ?? undefined,
  syllabusSnapshot: r.syllabus_snapshot || '',
  blueprintSnapshot: r.blueprint_snapshot || {},
});

const toDbPromotion = (r: StudentPromotionRecord) => ({
  id: r.id,
  student_id: r.studentId,
  student_name: r.studentName,
  usn: r.usn,
  previous_semester: r.previousSemester,
  new_semester: r.newSemester,
  academic_year: r.academicYear || '',
  promoted_at: r.promotedAt || '',
  promoted_by_admin_name: r.promotedByAdminName || '',
  status: r.status,
});

const fromDbPromotion = (r: any): StudentPromotionRecord => ({
  id: r.id,
  studentId: r.student_id,
  studentName: r.student_name,
  usn: r.usn,
  previousSemester: r.previous_semester,
  newSemester: r.new_semester,
  academicYear: r.academic_year || '',
  promotedAt: r.promoted_at || '',
  promotedByAdminName: r.promoted_by_admin_name || '',
  status: r.status,
});

const toDbEvaluation = (e: StudentAnswerEvaluation) => ({
  id: e.id,
  subject_id: e.subjectId,
  subject_code: e.subjectCode,
  subject_name: e.subjectName,
  question_id: e.questionId,
  question_text: e.questionText,
  model_answer_snapshot: e.modelAnswerSnapshot,
  student_name: e.studentName,
  student_usn: e.studentUsn,
  student_answer: e.studentAnswer,
  max_marks: e.maxMarks,
  ai_semantic_match_score: e.aiSemanticMatchScore,
  ai_recommended_marks: e.aiRecommendedMarks,
  ai_explanation: e.aiExplanation,
  matched_concepts: e.matchedConcepts || [],
  missing_concepts: e.missingConcepts || [],
  is_alternative_valid_approach: Boolean(e.isAlternativeValidApproach),
  alternative_approach_notes: e.alternativeApproachNotes || null,
  evaluation_mode: e.evaluationMode,
  model_used: e.modelUsed || null,
  status: e.status,
  faculty_approved_marks: e.facultyApprovedMarks ?? null,
  faculty_comments: e.facultyComments || null,
  solution_updated_to_question: Boolean(e.solutionUpdatedToQuestion),
  reviewed_by_faculty_id: e.reviewedByFacultyId || null,
  reviewed_by_faculty_name: e.reviewedByFacultyName || null,
  reviewed_at: e.reviewedAt || null,
  created_by_faculty_id: e.createdByFacultyId || null,
  submitted_by_student_id: e.submittedByStudentId || null,
  submitted_by_role: e.submittedByRole || null,
  target_faculty_id: e.targetFacultyId || null,
  target_faculty_name: e.targetFacultyName || null,
  created_at: e.createdAt,
  deleted: Boolean(e.deleted),
  deleted_at: e.deletedAt || null,
  deleted_by_faculty_id: e.deletedByFacultyId || null,
  deleted_by_faculty_name: e.deletedByFacultyName || null,
});

const fromDbEvaluation = (r: any): StudentAnswerEvaluation => ({
  id: r.id,
  subjectId: r.subject_id,
  subjectCode: r.subject_code,
  subjectName: r.subject_name,
  questionId: r.question_id,
  questionText: r.question_text,
  modelAnswerSnapshot: r.model_answer_snapshot,
  studentName: r.student_name,
  studentUsn: r.student_usn,
  studentAnswer: r.student_answer,
  maxMarks: Number(r.max_marks ?? 10),
  aiSemanticMatchScore: Number(r.ai_semantic_match_score ?? 0),
  aiRecommendedMarks: Number(r.ai_recommended_marks ?? 0),
  aiExplanation: r.ai_explanation || '',
  matchedConcepts: Array.isArray(r.matched_concepts) ? r.matched_concepts : [],
  missingConcepts: Array.isArray(r.missing_concepts) ? r.missing_concepts : [],
  isAlternativeValidApproach: Boolean(r.is_alternative_valid_approach),
  alternativeApproachNotes: r.alternative_approach_notes || '',
  evaluationMode: r.evaluation_mode || 'deterministic_semantic',
  modelUsed: r.model_used || undefined,
  status: r.status || 'PENDING_FACULTY_REVIEW',
  facultyApprovedMarks: r.faculty_approved_marks !== null && r.faculty_approved_marks !== undefined ? Number(r.faculty_approved_marks) : undefined,
  facultyComments: r.faculty_comments || undefined,
  solutionUpdatedToQuestion: Boolean(r.solution_updated_to_question),
  reviewedByFacultyId: r.reviewed_by_faculty_id || undefined,
  reviewedByFacultyName: r.reviewed_by_faculty_name || undefined,
  reviewedAt: r.reviewed_at || undefined,
  createdByFacultyId: r.created_by_faculty_id || undefined,
  submittedByStudentId: r.submitted_by_student_id || undefined,
  submittedByRole: r.submitted_by_role || undefined,
  targetFacultyId: r.target_faculty_id || undefined,
  targetFacultyName: r.target_faculty_name || undefined,
  createdAt: r.created_at || '',
  deleted: Boolean(r.deleted),
  deletedAt: r.deleted_at || undefined,
  deletedByFacultyId: r.deleted_by_faculty_id || undefined,
  deletedByFacultyName: r.deleted_by_faculty_name || undefined,
});

const toDbWorkflowComment = (c: WorkflowComment) => ({
  id: c.id,
  entity_type: c.entityType,
  entity_id: c.entityId,
  subject_id: c.subjectId || null,
  sender_id: c.senderId,
  sender_name: c.senderName,
  sender_role: c.senderRole,
  action_type: c.actionType,
  message: c.message,
  created_at: c.createdAt,
});

const fromDbWorkflowComment = (r: any): WorkflowComment => ({
  id: r.id,
  entityType: r.entity_type,
  entityId: r.entity_id,
  subjectId: r.subject_id || undefined,
  senderId: r.sender_id,
  senderName: r.sender_name,
  senderRole: r.sender_role,
  actionType: r.action_type,
  message: r.message,
  createdAt: r.created_at,
});

const toDbAuditLog = (a: AuditLogEntry) => ({
  id: a.id,
  timestamp: a.timestamp,
  actor_id: a.actorId,
  actor_name: a.actorName,
  actor_role: a.actorRole,
  action: a.action,
  target_type: a.targetType,
  target_id: a.targetId,
  details: a.details,
  ai_involved: Boolean(a.aiInvolved),
  human_override: Boolean(a.humanOverride),
});

const fromDbAuditLog = (r: any): AuditLogEntry => ({
  id: r.id,
  timestamp: r.timestamp,
  actorId: r.actor_id,
  actorName: r.actor_name,
  actorRole: r.actor_role,
  action: r.action,
  targetType: r.target_type,
  targetId: r.target_id,
  details: r.details,
  aiInvolved: Boolean(r.ai_involved),
  humanOverride: Boolean(r.human_override),
});

const toDbSeeSecurityConfig = (cfg: SeeSecurityConfigRecord) => ({
  id: 'default',
  code_hash: cfg.codeHash,
  code_salt: cfg.codeSalt,
  updated_at: cfg.updatedAt,
  updated_by_id: cfg.updatedById,
  updated_by_name: cfg.updatedByName,
  version: cfg.version ?? 1,
});

const fromDbSeeSecurityConfig = (r: any): SeeSecurityConfigRecord | undefined => {
  if (!r || !r.code_hash || !r.code_salt) return undefined;
  return {
    codeHash: r.code_hash,
    codeSalt: r.code_salt,
    updatedAt: r.updated_at || '',
    updatedById: r.updated_by_id || '',
    updatedByName: r.updated_by_name || 'Admin',
    version: r.version ?? 1,
  };
};

// ==================== SYNC & HYDRATION ENGINE ====================

function extractMissingColumnFromPgrst204(message?: string): string | null {
  if (!message) return null;
  const match = message.match(/Could not find the '([^']+)' column/i);
  return match ? match[1] : null;
}

async function syncCollection(
  supabase: SupabaseClient,
  table: string,
  rows: any[],
  pkField: string = 'id'
): Promise<{ ok: boolean; missingTable?: boolean; error?: string }> {
  let warning: string | undefined;
  let workingRows = rows;

  if (workingRows.length > 0) {
    const droppedCols: string[] = [];
    let upsertSuccess = false;

    for (let attempt = 0; attempt < 15; attempt++) {
      const { error: upsertErr } = await supabase
        .from(table)
        .upsert(workingRows, { onConflict: pkField });

      if (!upsertErr) {
        upsertSuccess = true;
        break;
      }

      if (upsertErr.code === 'PGRST205') {
        return { ok: false, missingTable: true };
      }

      if (upsertErr.code === 'PGRST204') {
        const missingCol = extractMissingColumnFromPgrst204(upsertErr.message);
        if (missingCol && Object.prototype.hasOwnProperty.call(workingRows[0], missingCol)) {
          droppedCols.push(missingCol);
          workingRows = workingRows.map((row) => {
            const copy = { ...row };
            delete copy[missingCol];
            return copy;
          });
          continue;
        }
      }

      return { ok: false, error: `${table}: ${upsertErr.message}` };
    }

    if (!upsertSuccess) {
      return { ok: false, error: `${table}: schema column mismatch (${droppedCols.join(', ')})` };
    }

    if (droppedCols.length > 0) {
      warning = `${table} synced without new column(s): ${droppedCols.join(', ')} (run supabase/schema.sql in Supabase SQL Editor to add them).`;
    }
  }

  // Delete rows removed from local state
  const { data: existingKeys, error: fetchErr } = await supabase
    .from(table)
    .select(pkField);
  if (fetchErr) {
    if (fetchErr.code === 'PGRST205') return { ok: false, missingTable: true };
    return { ok: false, error: `${table}: ${fetchErr.message}` };
  }

  const activeSet = new Set(workingRows.map((r) => r[pkField]));
  const toDelete = (existingKeys || [])
    .map((r: any) => r[pkField])
    .filter((k: any) => !activeSet.has(k));

  if (toDelete.length > 0) {
    const { error: delErr } = await supabase.from(table).delete().in(pkField, toDelete);
    if (delErr) {
      return { ok: false, error: `${table} delete: ${delErr.message}` };
    }
  }

  return warning ? { ok: true, error: warning } : { ok: true };
}

async function safeSelectTable(supabase: SupabaseClient, table: string): Promise<any[] | null> {
  const { data, error } = await supabase.from(table).select('*');
  if (error) {
    if (error.code === 'PGRST205') return null;
    return null;
  }
  return data || [];
}

export async function syncStateToSupabase(
  supabase: SupabaseClient,
  state: SyncableAppState
): Promise<{ synced: boolean; tablesCreated: boolean; errors: string[] }> {
  const errors: string[] = [];

  const coreTasks: Array<Promise<{ ok: boolean; missingTable?: boolean; error?: string }>> = [
    syncCollection(supabase, 'departments', state.departments.map(toDbDepartment)),
    syncCollection(
      supabase,
      'specializations',
      state.specializations.map((name) => ({ name })),
      'name'
    ),
    syncCollection(supabase, 'users', state.users.map(toDbUser)),
    syncCollection(supabase, 'subjects', state.subjects.map(toDbSubject)),
    syncCollection(supabase, 'faculty_assignments', state.facultyAssignments.map(toDbAssignment)),
    syncCollection(supabase, 'question_bank', state.questionBank.map(toDbQuestion)),
    syncCollection(supabase, 'exam_blueprints', state.blueprints.map(toDbBlueprint)),
    syncCollection(supabase, 'generated_papers', state.generatedPapers.map(toDbPaper)),
    syncCollection(supabase, 'promotion_history', state.promotionHistory.map(toDbPromotion)),
  ];

  const extendedTasks: Array<Promise<{ ok: boolean; missingTable?: boolean; error?: string }>> = [
    syncCollection(supabase, 'answer_evaluations', (state.answerEvaluations || []).map(toDbEvaluation)),
    syncCollection(supabase, 'workflow_comments', (state.workflowComments || []).map(toDbWorkflowComment)),
    syncCollection(supabase, 'audit_logs', (state.auditLogs || []).slice(0, 500).map(toDbAuditLog)),
    syncCollection(
      supabase,
      'see_security_config',
      state.seeSecurityConfig ? [toDbSeeSecurityConfig(state.seeSecurityConfig)] : []
    ),
  ];

  const [coreResults, extendedResults] = await Promise.all([
    Promise.all(coreTasks),
    Promise.all(extendedTasks),
  ]);

  const missingCore = coreResults.some((r) => r.missingTable);
  const missingExtended = extendedResults.some((r) => r.missingTable);

  coreResults.forEach((r) => {
    if (r.error) errors.push(r.error);
  });
  extendedResults.forEach((r) => {
    if (r.error) errors.push(r.error);
  });
  if (missingExtended && !missingCore) {
    errors.push('Some newer tables (answer_evaluations, workflow_comments, audit_logs, see_security_config) are not created yet in Supabase — run supabase/schema.sql.');
  }

  return {
    synced: !missingCore && !missingExtended && errors.length === 0,
    tablesCreated: !missingCore,
    errors,
  };
}

export async function hydrateStateFromSupabase(
  supabase: SupabaseClient,
  fallbackState: SyncableAppState
): Promise<{ state: SyncableAppState; source: 'supabase' | 'seeded_supabase' | 'local' }> {
  try {
    const [
      deptsRes,
      specsRes,
      usersRes,
      subjsRes,
      assignRes,
      qBankRes,
      bpRes,
      papersRes,
      promoRes,
      evalsData,
      commentsData,
      logsData,
      seeSecData,
    ] = await Promise.all([
      supabase.from('departments').select('*'),
      supabase.from('specializations').select('*'),
      supabase.from('users').select('*'),
      supabase.from('subjects').select('*'),
      supabase.from('faculty_assignments').select('*'),
      supabase.from('question_bank').select('*'),
      supabase.from('exam_blueprints').select('*'),
      supabase.from('generated_papers').select('*'),
      supabase.from('promotion_history').select('*'),
      safeSelectTable(supabase, 'answer_evaluations'),
      safeSelectTable(supabase, 'workflow_comments'),
      safeSelectTable(supabase, 'audit_logs'),
      safeSelectTable(supabase, 'see_security_config'),
    ]);

    // If core tables aren't created yet in Supabase SQL Editor, stay on local state silently
    if (
      deptsRes.error?.code === 'PGRST205' ||
      usersRes.error?.code === 'PGRST205' ||
      subjsRes.error?.code === 'PGRST205'
    ) {
      return { state: fallbackState, source: 'local' };
    }

    const dbUsers = usersRes.data || [];
    const dbSubjects = subjsRes.data || [];

    // Core tables exist and already contain data -> Supabase is authoritative
    if (dbUsers.length > 0 || dbSubjects.length > 0) {
      const hasLocalEvalsOnly =
        evalsData !== null && evalsData.length === 0 && (fallbackState.answerEvaluations?.length || 0) > 0;
      const hasLocalCommentsOnly =
        commentsData !== null && commentsData.length === 0 && (fallbackState.workflowComments?.length || 0) > 0;
      const hasLocalLogsOnly =
        logsData !== null && logsData.length === 0 && (fallbackState.auditLogs?.length || 0) > 0;
      const hasLocalSeeSecOnly =
        seeSecData !== null && seeSecData.length === 0 && Boolean(fallbackState.seeSecurityConfig);

      const resolvedEvals =
        evalsData === null || hasLocalEvalsOnly
          ? fallbackState.answerEvaluations
          : evalsData.map(fromDbEvaluation);
      const resolvedComments =
        commentsData === null || hasLocalCommentsOnly
          ? fallbackState.workflowComments
          : commentsData.map(fromDbWorkflowComment);
      const resolvedLogs =
        logsData === null || hasLocalLogsOnly
          ? fallbackState.auditLogs
          : logsData.map(fromDbAuditLog);
      const resolvedSeeSec =
        seeSecData === null || hasLocalSeeSecOnly
          ? fallbackState.seeSecurityConfig
          : fromDbSeeSecurityConfig(seeSecData[0]);

      const mergedState: SyncableAppState = {
        departments: (deptsRes.data || []).map(fromDbDepartment),
        specializations: (specsRes.data || []).map((s: any) => s.name),
        users: dbUsers.map(fromDbUser),
        subjects: dbSubjects.map(fromDbSubject),
        facultyAssignments: (assignRes.data || []).map(fromDbAssignment),
        questionBank: (qBankRes.data || []).map(fromDbQuestion),
        blueprints: (bpRes.data || []).map(fromDbBlueprint),
        generatedPapers: (papersRes.data || []).map(fromDbPaper),
        promotionHistory: (promoRes.data || []).map(fromDbPromotion),
        answerEvaluations: resolvedEvals,
        workflowComments: resolvedComments,
        auditLogs: resolvedLogs,
        seeSecurityConfig: resolvedSeeSec,
      };

      // If newly created extended tables were empty while local had records, push them once
      if (hasLocalEvalsOnly || hasLocalCommentsOnly || hasLocalLogsOnly || hasLocalSeeSecOnly) {
        syncStateToSupabase(supabase, mergedState).catch(() => {});
      }

      return {
        source: 'supabase',
        state: mergedState,
      };
    }

    // Tables exist in Supabase and are empty -> push initial PaperGenAI data into Supabase
    await syncStateToSupabase(supabase, fallbackState);
    return { state: fallbackState, source: 'seeded_supabase' };
  } catch (_err) {
    return { state: fallbackState, source: 'local' };
  }
}
