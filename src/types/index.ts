/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'ADMIN' | 'HOD' | 'FACULTY' | 'STUDENT';

export type MCASpecialization = 'AI & ML' | 'Cyber Security' | 'Full Stack' | 'Software Technology';

export type SubjectCategory = 'Essential / Common' | 'Specialization-Specific';

export type BloomsLevel =
  | 'L1 - Remember'
  | 'L2 - Understand'
  | 'L3 - Apply'
  | 'L4 - Analyze'
  | 'L5 - Evaluate'
  | 'L6 - Create';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type PaperDifficultyTier = 'Easy' | 'Medium' | 'Hard' | 'Very Hard';

export interface PaperDifficultyTierStats {
  level: PaperDifficultyTier;
  questionCount: number;
  marks: number;
  percentage: number;
}

export interface PaperDifficultyAnalysis {
  overallLevel: PaperDifficultyTier;
  averageDifficultyIndex: number;
  totalQuestions: number;
  totalMarksEvaluated: number;
  breakdown: PaperDifficultyTierStats[];
  summary: string;
}

export type ExamType = 'CIE' | 'SEE';

export type PaperCategory = 'CIE' | 'SEE_MODEL' | 'SEE_MAIN';

export interface SeeSecurityStatus {
  configured: boolean;
  updatedAt?: string;
  updatedByName?: string;
  version?: number;
  isUnlockedForSession?: boolean;
  unlockedUntil?: string | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  designation?: string; // e.g. 'Associate Professor & HOD', 'Asst. Professor'
  employeeId?: string; // Official Employee ID (e.g. 122301107)
  departmentId: string;
  departmentName: string;
  department?: string;
  subjects?: string[];
  lecturerId?: string; // ID / Employee ID for Faculty & HOD (e.g. 122401198)
  usn?: string; // University Seat Number for Students (e.g. 1JB25MC038)
  specialization?: string; // e.g. 'AI & ML', 'Cyber Security', 'Cloud Computing'
  semester?: number; // For Students (1, 2, 3, 4, 5, 6, 7, 8)
  academicYear: string; // e.g. '2025-2026', '2026-2027'
  admissionYear?: string; // e.g. '2023', '2024', '2025'
  program?: string; // e.g. 'MCA', 'B.E. Computer Science'
  status: 'Active' | 'Inactive' | 'Graduated' | 'Pending Approval';
  avatar?: string;
  phone?: string;
  cabin?: string;
  office?: string;
  researchInterests?: string;
  bio?: string;
  mustChangePassword?: boolean;
  tempPassword?: string;
  password?: string;
  emailVerified?: boolean;
  supabaseUserId?: string;
  pendingApproval?: boolean;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  program: string; // 'MCA'
  hodId: string;
  hodName: string;
  hodLecturerId: string;
  totalFacultyCount: number;
  totalStudentCount: number;
  establishedYear: number;
  description: string;
}

export interface CourseOutcome {
  code: string; // e.g. 'CO1', 'CO2'
  moduleId: number;
  description: string;
  rbtLevel: string; // 'Understand', 'Apply', 'Analyze'
}

export interface ModuleDefinition {
  moduleNumber: number;
  title: string;
  plannedHours: number;
  officialTopics: string[];
  courseOutcomes: CourseOutcome[];
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  program: string; // 'MCA'
  departmentId: string;
  departmentName: string;
  specialization?: string; // 'Common', 'AI & ML', 'Cyber Security', etc.
  subjectType?: 'COMMON' | 'SPECIALIZATION';
  category: SubjectCategory;
  semester: number;
  academicYear: string;
  credits: number;
  modules: ModuleDefinition[];
  assignedFacultyId?: string;
  assignedFacultyName?: string;
  assignedFacultyLecturerId?: string;
  questionBankCount?: number;
  syllabusPdfUrl?: string;
  syllabusPdfName?: string;
  syllabusUploadedAt?: string;
  rawPastedSyllabus?: string;
  syllabusText?: string;
  courseOutcomes?: CourseOutcome[];
}

export interface FacultyAssignment {
  id: string;
  facultyId: string;
  facultyName: string;
  lecturerId: string;
  facultyLecturerId?: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  academicYear: string;
  specialization?: string;
  assignedByHodId?: string;
  assignedByHOD?: string;
  assignedDate: string;
  isActive: boolean;
}

export type QuestionReviewStatus =
  | 'DRAFT'
  | 'PENDING_HOD_REVIEW'
  | 'REVISION_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export type PaperWorkflowStatus =
  | 'DRAFT'
  | 'SUBMITTED_FOR_HOD'
  | 'REVISION_REQUESTED'
  | 'HOD_APPROVED'
  | 'EXAM_COMPLETED_RELEASED';

export interface QuestionValidationAssessment {
  isValid: boolean;
  overallScore: number; // 0 - 100
  syllabusAligned: boolean;
  syllabusRelevanceScore: number; // 0 - 100
  matchedModuleNumber?: number;
  matchedTopic?: string;
  pgSuitabilityScore: number; // 0 - 100
  technicalCorrectnessScore: number; // 0 - 100
  clarityScore: number; // 0 - 100
  marksSuitability: 'Appropriate' | 'Under-marked' | 'Over-marked';
  conceptualDepth: 'Surface' | 'Moderate' | 'Deep Postgraduate';
  suggestedBloomsLevel: BloomsLevel;
  suggestedDifficulty: Difficulty;
  suggestedCO: string;
  duplicateRisk: 'none' | 'possible' | 'duplicate';
  duplicateOfId?: string;
  duplicateOfText?: string;
  similarityScore: number; // 0 - 100
  issuesDetected: Array<{
    code: 'IRRELEVANT' | 'INCORRECT' | 'INCOMPLETE' | 'DUPLICATE' | 'REPEATED' | 'MARKS_MISMATCH' | 'BLOOM_MISMATCH' | 'SHALLOW_PG_DEPTH';
    severity: 'info' | 'warning' | 'error';
    message: string;
  }>;
  explainableReasoning: string;
  validationMode: 'hybrid_gemini_deterministic' | 'deterministic_rule_engine';
  modelUsed?: string;
  validatedAt: string;
}

export interface QuestionVersionEntry {
  version: number;
  questionText: string;
  solution: string;
  marks: number;
  bloomsLevel: BloomsLevel;
  difficulty: Difficulty;
  courseOutcome: string;
  topic: string;
  editedBy: string;
  editedAt: string;
  changeNote: string;
}

export interface QuestionBankItem {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  moduleId: number;
  topic: string;
  courseOutcome: string; // e.g. 'CO1'
  coDescription?: string;
  questionText: string;
  bloomsLevel: BloomsLevel;
  difficulty: Difficulty;
  marks: number;
  solution: string; // Mandatory answer/solution
  createdBy: string; // Faculty Name
  creatorLecturerId: string;
  createdAt: string;
  updatedAt?: string;
  usageCount?: number;
  reviewStatus?: QuestionReviewStatus;
  revisionFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  version?: number;
  versionHistory?: QuestionVersionEntry[];
  aiValidation?: QuestionValidationAssessment;
}

export interface AnalyzedTopic {
  name: string;
  concepts: string[];
  isCovered: boolean;
  questionCount: number;
}

export interface AnalyzedModule {
  moduleNumber: number;
  title: string;
  isPartial: boolean;
  coverageNote: string;
  coveredTopics: AnalyzedTopic[];
  availableQuestions: number;
  coDistribution: Record<string, number>;
  bloomDistribution: Record<string, number>;
  difficultyDistribution: Record<string, number>;
  status: 'sufficient' | 'warning' | 'insufficient';
}

export interface SyllabusAnalysisResult {
  subjectId: string;
  subjectName: string;
  rawPastedSyllabus: string;
  analyzedAt: string;
  modules: AnalyzedModule[];
  totalCoveredTopics: number;
  totalAvailableQuestions: number;
  uncoveredModules: number[];
  courseOutcomes?: CourseOutcome[];
  recommendation: string;
  canProceedToBlueprint: boolean;
  suggestedCie?: {
    cieNumber: 1 | 2;
    shortLabel: 'CIE-1' | 'CIE-2';
    displayLabel: '1st CIE' | '2nd CIE';
    moduleRangeLabel: string;
    reason: string;
  };
}

export interface BlueprintSubQuestionConfig {
  label: string; // 'a', 'b', 'c'
  marks: number;
  recommendedBloom: BloomsLevel;
}

export interface BlueprintQuestionSlot {
  id: string;
  questionNumber: string; // e.g. '1.a', '1.b', '1.c', '2.a', etc.
  marks: number;
  moduleId: number;
  courseOutcome: string;
  bloomsLevel: BloomsLevel;
  questionType: string; // 'Descriptive', 'Analytical', 'Algorithmic', 'Derivation', 'Numerical'
  orGroup?: string; // Grouping identifier (e.g. 'Group-1', 'Group-2')
  isOrAlternative: boolean; // true if this is an OR alternative
  requestedDescription?: string; // Faculty specified question description or prompt
}

export interface ExamBlueprintModuleConfig {
  moduleNumber: number;
  allocatedMarks: number;
  topics: string[];
  targetCOs: string[];
  targetBlooms: string[];
}

export interface ExamBlueprint {
  id: string;
  type?: ExamType;
  examType?: ExamType;
  paperCategory?: PaperCategory;
  name: string;
  subjectId: string;
  subjectCode?: string;
  subjectName?: string;
  maximumMarks?: number;
  totalMarks?: number;
  durationMinutes: number;
  academicYear?: string;
  semester?: number;
  description?: string;
  totalFullQuestions?: number; // e.g. 4 for CIE, 10 for SEE
  questionsToAnswer?: number; // e.g. 2 for CIE, 5 for SEE
  numberOfOrPairs?: number; // e.g. 2 for CIE, 5 for SEE
  marksPerFullQuestion?: number; // e.g. 25 for CIE, 20 for SEE
  subQuestionDistribution?: number[]; // e.g. [10, 10, 5] or [10, 10]
  instructions?: string[];
  targetBloomDistribution?: Partial<Record<BloomsLevel, number>>; // percentage target
  targetDifficultyDistribution?: Partial<Record<Difficulty, number>>; // percentage target
  difficultyDistribution?: { easy: number; medium: number; hard: number };
  coTargetDistribution?: Record<string, number>;
  rbtTargetDistribution?: Record<string, number>;
  modules?: ExamBlueprintModuleConfig[];
  selectedModules?: number[];
  slots?: BlueprintQuestionSlot[]; // Dynamic manual question slots
  isCustomManual?: boolean;
  isOfficial?: boolean;
  rawBlueprintText?: string;
  blueprintPdfUrl?: string;
  blueprintPdfName?: string;
  cieNumber?: 1 | 2;
  cieLabel?: '1st CIE' | '2nd CIE';
  moduleRangeLabel?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaperSubQuestion {
  subNumber: string; // 'a', 'b', 'c'
  questionId: string;
  text: string;
  marks: number;
  moduleId: number;
  topic: string;
  courseOutcome: string;
  courseOutcomes?: string[];
  rbtLevel?: string;
  bloomsLevel: BloomsLevel;
  difficulty: Difficulty;
  solution: string;
  source: 'QuestionBank' | 'AI_Synthesized';
}

export interface PaperFullQuestion {
  questionNumber: number; // 1, 2, 3, etc.
  moduleId: number;
  subQuestions: PaperSubQuestion[];
  totalMarks: number;
}

export interface OrQuestionPair {
  pairIndex: number; // 1, 2, ...
  moduleId: number;
  moduleTitle: string;
  questionA: PaperFullQuestion;
  questionB: PaperFullQuestion;
}

export interface ValidationCheckResult {
  code: string;
  title: string;
  passed: boolean;
  message: string;
  details?: string[];
}

export interface DeterministicValidationReport {
  isValid: boolean;
  score: number; // 0 - 100
  checks: ValidationCheckResult[];
  overallSummary: string;
}

export interface GeneratedQuestionPaper {
  id: string;
  batchId?: string;
  paperSet?: 'Set A' | 'Set B' | 'Set C';
  paperCode: string; // e.g. 'QP-2026-MCA301-CIE2-A'
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  examType: ExamType;
  paperCategory?: PaperCategory;
  cieNumber?: 1 | 2;
  cieLabel?: '1st CIE' | '2nd CIE';
  moduleRangeLabel?: string;
  academicYear: string;
  semester: number;
  durationMinutes: number;
  maximumMarks: number;
  instructions: string[];
  orPairs: OrQuestionPair[];
  schemeOfValuation?: Array<{
    pairIndex: number;
    moduleId: number;
    questionNumber: number;
    subNumber: string;
    marks: number;
    topic: string;
    courseOutcome: string;
    bloomsLevel: string;
    markingScheme: Array<{ criterion: string; marks: number }>;
    modelSolution: string;
  }>;
  validationReport: DeterministicValidationReport;
  difficultyAnalysis?: PaperDifficultyAnalysis;
  generatedByLecturerId: string;
  generatedByName: string;
  generatedAt: string;
  approved: boolean;
  approvedAt?: string;
  approvedByHodName?: string;
  workflowStatus?: PaperWorkflowStatus;
  revisionNotes?: string;
  isConfidential?: boolean;
  confidentialLocked?: boolean;
  releasedToFacultyAfterExam?: boolean;
  examCompletedAt?: string;
  passcodeConfigured?: boolean;
  passcodeVersion?: number;
  passcodeUpdatedAt?: string;
  passcodeSetByName?: string;
  passcodeHash?: string;
  passcodeSalt?: string;
  sharedWithHod?: boolean;
  sentToHodAt?: string;
  sentToHodByName?: string;
  savedToCollection?: boolean;
  savedToCollectionAt?: string;
  version?: number;
  syllabusSnapshot: string;
  blueprintSnapshot: ExamBlueprint;
}

export interface StudentAnswerEvaluation {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  questionId: string;
  questionText: string;
  modelAnswerSnapshot: string;
  studentName: string;
  studentUsn: string;
  studentAnswer: string;
  maxMarks: number;
  aiSemanticMatchScore: number; // 0 - 100
  aiRecommendedMarks: number;
  aiExplanation: string;
  matchedConcepts: string[];
  missingConcepts: string[];
  isAlternativeValidApproach: boolean;
  alternativeApproachNotes: string;
  evaluationMode: 'hybrid_gemini_semantic' | 'deterministic_semantic';
  modelUsed?: string;
  status: 'PENDING_FACULTY_REVIEW' | 'FACULTY_APPROVED' | 'MARKS_ADJUSTED' | 'REJECTED';
  facultyApprovedMarks?: number;
  facultyComments?: string;
  solutionUpdatedToQuestion?: boolean;
  reviewedByFacultyId?: string;
  reviewedByFacultyName?: string;
  reviewedAt?: string;
  createdByFacultyId?: string;
  submittedByStudentId?: string;
  submittedByRole?: 'STUDENT' | 'FACULTY' | 'HOD' | 'ADMIN';
  targetFacultyId?: string;
  targetFacultyName?: string;
  createdAt: string;
  deleted?: boolean;
  deletedAt?: string;
  deletedByFacultyId?: string;
  deletedByFacultyName?: string;
}

export interface WorkflowComment {
  id: string;
  entityType: 'QUESTION' | 'PAPER' | 'SUBJECT';
  entityId: string;
  subjectId?: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  actionType: 'COMMENT' | 'SUBMIT' | 'REQUEST_CORRECTION' | 'RESUBMIT' | 'APPROVE' | 'REJECT' | 'RELEASE_CONFIDENTIAL';
  message: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'SYSTEM';
  action: string;
  targetType: 'QUESTION' | 'PAPER' | 'EVALUATION' | 'SYLLABUS' | 'SECURITY' | 'USER';
  targetId: string;
  details: string;
  aiInvolved: boolean;
  humanOverride?: boolean;
}

export interface StudentPromotionRecord {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  previousSemester: number;
  newSemester: number;
  academicYear: string;
  promotedAt: string;
  promotedByAdminName: string;
  status: 'Promoted' | 'Graduated';
}
