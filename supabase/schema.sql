-- ============================================================================
-- PaperGenAI - Rearranged & Complete Supabase PostgreSQL Database Schema
-- Safe to run on BOTH fresh databases and existing PaperGenAI databases.
-- Preserves all existing data while creating new tables and adding missing columns.
-- Run this script in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- Remove deprecated legacy tables if present
DROP TABLE IF EXISTS public.appointments;

-- ============================================================================
-- GROUP A: INSTITUTIONAL STRUCTURE & USER ACCOUNTS
-- ============================================================================

-- 1. DEPARTMENTS
CREATE TABLE IF NOT EXISTS public.departments (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  program TEXT NOT NULL,
  hod_id TEXT,
  hod_name TEXT,
  hod_lecturer_id TEXT,
  total_faculty_count INTEGER DEFAULT 0,
  total_student_count INTEGER DEFAULT 0,
  established_year INTEGER,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. SPECIALIZATIONS
CREATE TABLE IF NOT EXISTS public.specializations (
  name TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. USERS (Admin, HOD, Faculty, Students)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'HOD', 'FACULTY', 'STUDENT')),
  designation TEXT,
  employee_id TEXT,
  lecturer_id TEXT,
  usn TEXT,
  department_id TEXT,
  department_name TEXT,
  department TEXT,
  program TEXT,
  semester INTEGER,
  specialization TEXT,
  academic_year TEXT,
  admission_year TEXT,
  status TEXT DEFAULT 'Active',
  phone TEXT,
  cabin TEXT,
  office TEXT,
  research_interests TEXT,
  bio TEXT,
  avatar TEXT,
  subjects JSONB DEFAULT '[]'::jsonb,
  password TEXT,
  temp_password TEXT,
  must_change_password BOOLEAN DEFAULT FALSE,
  email_verified BOOLEAN DEFAULT FALSE,
  supabase_user_id TEXT,
  pending_approval BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- GROUP B: CURRICULUM, SYLLABI & FACULTY SUBJECT ALLOCATIONS
-- ============================================================================

-- 4. SUBJECTS (Syllabus PDFs, Modules & Course Outcomes)
CREATE TABLE IF NOT EXISTS public.subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  program TEXT NOT NULL,
  department_id TEXT,
  department_name TEXT,
  specialization TEXT,
  subject_type TEXT,
  category TEXT,
  semester INTEGER NOT NULL,
  academic_year TEXT,
  credits NUMERIC,
  assigned_faculty_id TEXT,
  assigned_faculty_name TEXT,
  assigned_faculty_lecturer_id TEXT,
  question_bank_count INTEGER DEFAULT 0,
  syllabus_pdf_url TEXT,
  syllabus_pdf_name TEXT,
  syllabus_uploaded_at TEXT,
  raw_pasted_syllabus TEXT,
  syllabus_text TEXT,
  modules JSONB DEFAULT '[]'::jsonb,
  course_outcomes JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. FACULTY SUBJECT ASSIGNMENTS
CREATE TABLE IF NOT EXISTS public.faculty_assignments (
  id TEXT PRIMARY KEY,
  faculty_id TEXT NOT NULL,
  faculty_name TEXT NOT NULL,
  lecturer_id TEXT,
  faculty_lecturer_id TEXT,
  subject_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  semester INTEGER,
  academic_year TEXT,
  specialization TEXT,
  assigned_by_hod_id TEXT,
  assigned_by_hod TEXT,
  assigned_date TEXT,
  is_active BOOLEAN DEFAULT TRUE
);

-- ============================================================================
-- GROUP C: QUESTION BANK, BLUEPRINTS & EXAMINATION PAPERS
-- ============================================================================

-- 6. QUESTION BANK (Module Questions, RBT/Bloom Levels, COs, Solutions & AI Audits)
CREATE TABLE IF NOT EXISTS public.question_bank (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  module_id INTEGER NOT NULL,
  topic TEXT NOT NULL,
  course_outcome TEXT NOT NULL,
  co_description TEXT,
  question_text TEXT NOT NULL,
  blooms_level TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  marks INTEGER NOT NULL,
  solution TEXT NOT NULL,
  created_by TEXT,
  creator_lecturer_id TEXT,
  created_at TEXT,
  updated_at TEXT,
  usage_count INTEGER DEFAULT 0,
  review_status TEXT DEFAULT 'APPROVED',
  revision_feedback TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  version INTEGER DEFAULT 1,
  version_history JSONB DEFAULT '[]'::jsonb,
  ai_validation JSONB
);

-- 7. EXAM BLUEPRINTS (CIE, SEE Model & SEE Main Blueprints)
CREATE TABLE IF NOT EXISTS public.exam_blueprints (
  id TEXT PRIMARY KEY,
  type TEXT,
  exam_type TEXT,
  paper_category TEXT CHECK (paper_category IN ('CIE', 'SEE_MODEL', 'SEE_MAIN')),
  name TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  subject_code TEXT,
  subject_name TEXT,
  semester INTEGER,
  academic_year TEXT,
  description TEXT,
  maximum_marks INTEGER,
  total_marks INTEGER,
  duration_minutes INTEGER,
  total_full_questions INTEGER,
  questions_to_answer INTEGER,
  number_of_or_pairs INTEGER,
  marks_per_full_question INTEGER,
  sub_question_distribution JSONB DEFAULT '[]'::jsonb,
  instructions JSONB DEFAULT '[]'::jsonb,
  target_bloom_distribution JSONB DEFAULT '{}'::jsonb,
  target_difficulty_distribution JSONB DEFAULT '{}'::jsonb,
  difficulty_distribution JSONB DEFAULT '{}'::jsonb,
  co_target_distribution JSONB DEFAULT '{}'::jsonb,
  rbt_target_distribution JSONB DEFAULT '{}'::jsonb,
  slots JSONB DEFAULT '[]'::jsonb,
  modules JSONB DEFAULT '[]'::jsonb,
  is_custom_manual BOOLEAN DEFAULT FALSE,
  is_official BOOLEAN DEFAULT FALSE,
  raw_blueprint_text TEXT,
  blueprint_pdf_url TEXT,
  blueprint_pdf_name TEXT,
  created_at TEXT,
  updated_at TEXT
);

-- 8. GENERATED QUESTION PAPERS (CIE, SEE Model & Confidential SEE Main)
CREATE TABLE IF NOT EXISTS public.generated_papers (
  id TEXT PRIMARY KEY,
  batch_id TEXT,
  paper_set TEXT,
  paper_code TEXT NOT NULL,
  title TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  paper_category TEXT DEFAULT 'CIE' CHECK (paper_category IN ('CIE', 'SEE_MODEL', 'SEE_MAIN')),
  academic_year TEXT,
  semester INTEGER,
  duration_minutes INTEGER,
  maximum_marks INTEGER,
  instructions JSONB DEFAULT '[]'::jsonb,
  or_pairs JSONB DEFAULT '[]'::jsonb,
  scheme_of_valuation JSONB DEFAULT '[]'::jsonb,
  validation_report JSONB DEFAULT '{}'::jsonb,
  difficulty_analysis JSONB DEFAULT '{}'::jsonb,
  generated_by_lecturer_id TEXT,
  generated_by_name TEXT,
  generated_at TEXT,
  approved BOOLEAN DEFAULT FALSE,
  approved_at TEXT,
  approved_by_hod_name TEXT,
  workflow_status TEXT DEFAULT 'DRAFT',
  revision_notes TEXT,
  is_confidential BOOLEAN DEFAULT FALSE,
  released_to_faculty_after_exam BOOLEAN DEFAULT FALSE,
  exam_completed_at TEXT,
  passcode_hash TEXT,
  passcode_salt TEXT,
  passcode_version INTEGER DEFAULT 0,
  passcode_updated_at TEXT,
  passcode_set_by_name TEXT,
  shared_with_hod BOOLEAN DEFAULT FALSE,
  sent_to_hod_at TEXT,
  sent_to_hod_by_name TEXT,
  saved_to_collection BOOLEAN DEFAULT FALSE,
  saved_to_collection_at TEXT,
  version INTEGER DEFAULT 1,
  syllabus_snapshot TEXT,
  blueprint_snapshot JSONB DEFAULT '{}'::jsonb
);

-- ============================================================================
-- GROUP D: STUDENT EVALUATIONS, WORKFLOW COMMENTS & PROMOTION HISTORY
-- ============================================================================

-- 9. ALTERNATIVE STUDENT ANSWER EVALUATIONS (AI-assisted, Faculty Approved, Soft Delete)
CREATE TABLE IF NOT EXISTS public.answer_evaluations (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  question_id TEXT NOT NULL,
  question_text TEXT NOT NULL,
  model_answer_snapshot TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_usn TEXT NOT NULL,
  student_answer TEXT NOT NULL,
  max_marks INTEGER NOT NULL,
  ai_semantic_match_score NUMERIC NOT NULL,
  ai_recommended_marks NUMERIC NOT NULL,
  ai_explanation TEXT NOT NULL,
  matched_concepts JSONB DEFAULT '[]'::jsonb,
  missing_concepts JSONB DEFAULT '[]'::jsonb,
  is_alternative_valid_approach BOOLEAN DEFAULT FALSE,
  alternative_approach_notes TEXT,
  evaluation_mode TEXT NOT NULL,
  model_used TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING_FACULTY_REVIEW',
  faculty_approved_marks NUMERIC,
  faculty_comments TEXT,
  solution_updated_to_question BOOLEAN DEFAULT FALSE,
  reviewed_by_faculty_id TEXT,
  reviewed_by_faculty_name TEXT,
  reviewed_at TEXT,
  created_by_faculty_id TEXT,
  submitted_by_student_id TEXT,
  submitted_by_role TEXT,
  target_faculty_id TEXT,
  target_faculty_name TEXT,
  created_at TEXT NOT NULL,
  deleted BOOLEAN DEFAULT FALSE,
  deleted_at TEXT,
  deleted_by_faculty_id TEXT,
  deleted_by_faculty_name TEXT
);

-- 10. FACULTY <-> HOD WORKFLOW COMMENTS
CREATE TABLE IF NOT EXISTS public.workflow_comments (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  subject_id TEXT,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  action_type TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 11. STUDENT SEMESTER PROMOTION HISTORY
CREATE TABLE IF NOT EXISTS public.promotion_history (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  usn TEXT NOT NULL,
  previous_semester INTEGER NOT NULL,
  new_semester INTEGER NOT NULL,
  academic_year TEXT,
  promoted_at TEXT,
  promoted_by_admin_name TEXT,
  status TEXT NOT NULL
);

-- ============================================================================
-- GROUP E: ADMIN SEE MAIN SECURITY & GOVERNANCE AUDIT LOGS
-- ============================================================================

-- 12. ADMIN SEE MAIN SECURITY CODE CONFIG (Salted Scrypt Hash Only — Zero Plaintext)
CREATE TABLE IF NOT EXISTS public.see_security_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  code_hash TEXT NOT NULL,
  code_salt TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by_id TEXT NOT NULL,
  updated_by_name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

-- 13. EXPLAINABLE AI & SECURITY AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL,
  ai_involved BOOLEAN DEFAULT FALSE,
  human_override BOOLEAN DEFAULT FALSE
);

-- ============================================================================
-- NON-DESTRUCTIVE UPGRADE FOR PRE-EXISTING TABLES (Preserves All Existing Rows)
-- ============================================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS supabase_user_id TEXT,
  ADD COLUMN IF NOT EXISTS pending_approval BOOLEAN DEFAULT FALSE;

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS course_outcomes JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.question_bank
  ADD COLUMN IF NOT EXISTS review_status TEXT DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS revision_feedback TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TEXT,
  ADD COLUMN IF NOT EXISTS version INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS version_history JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS ai_validation JSONB;

ALTER TABLE public.exam_blueprints
  ADD COLUMN IF NOT EXISTS paper_category TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS target_bloom_distribution JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS target_difficulty_distribution JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS difficulty_distribution JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS co_target_distribution JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS rbt_target_distribution JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS raw_blueprint_text TEXT,
  ADD COLUMN IF NOT EXISTS blueprint_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS blueprint_pdf_name TEXT;

ALTER TABLE public.generated_papers
  ADD COLUMN IF NOT EXISTS scheme_of_valuation JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS paper_set TEXT,
  ADD COLUMN IF NOT EXISTS paper_category TEXT DEFAULT 'CIE',
  ADD COLUMN IF NOT EXISTS approved_by_hod_name TEXT,
  ADD COLUMN IF NOT EXISTS workflow_status TEXT DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS revision_notes TEXT,
  ADD COLUMN IF NOT EXISTS is_confidential BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS released_to_faculty_after_exam BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS exam_completed_at TEXT,
  ADD COLUMN IF NOT EXISTS passcode_hash TEXT,
  ADD COLUMN IF NOT EXISTS passcode_salt TEXT,
  ADD COLUMN IF NOT EXISTS passcode_version INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS passcode_updated_at TEXT,
  ADD COLUMN IF NOT EXISTS passcode_set_by_name TEXT,
  ADD COLUMN IF NOT EXISTS shared_with_hod BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sent_to_hod_at TEXT,
  ADD COLUMN IF NOT EXISTS sent_to_hod_by_name TEXT,
  ADD COLUMN IF NOT EXISTS saved_to_collection BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS saved_to_collection_at TEXT,
  ADD COLUMN IF NOT EXISTS version INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS difficulty_analysis JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.answer_evaluations
  ADD COLUMN IF NOT EXISTS solution_updated_to_question BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS submitted_by_student_id TEXT,
  ADD COLUMN IF NOT EXISTS submitted_by_role TEXT,
  ADD COLUMN IF NOT EXISTS target_faculty_id TEXT,
  ADD COLUMN IF NOT EXISTS target_faculty_name TEXT,
  ADD COLUMN IF NOT EXISTS deleted BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TEXT,
  ADD COLUMN IF NOT EXISTS deleted_by_faculty_id TEXT,
  ADD COLUMN IF NOT EXISTS deleted_by_faculty_name TEXT;

-- Backfill paper_category safely on any previously stored generated_papers rows
UPDATE public.generated_papers
SET paper_category = CASE
  WHEN blueprint_snapshot->>'paperCategory' IN ('CIE', 'SEE_MODEL', 'SEE_MAIN')
    THEN blueprint_snapshot->>'paperCategory'
  WHEN exam_type = 'CIE' THEN 'CIE'
  WHEN COALESCE(is_confidential, FALSE) = TRUE THEN 'SEE_MAIN'
  ELSE 'SEE_MODEL'
END
WHERE paper_category IS NULL
   OR paper_category = ''
   OR (paper_category = 'CIE' AND exam_type = 'SEE');

-- ============================================================================
-- PERFORMANCE INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_subjects_dept ON public.subjects(department_id);
CREATE INDEX IF NOT EXISTS idx_assignments_faculty ON public.faculty_assignments(faculty_id);
CREATE INDEX IF NOT EXISTS idx_assignments_subject ON public.faculty_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_subject ON public.question_bank(subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_review ON public.question_bank(review_status);
CREATE INDEX IF NOT EXISTS idx_papers_subject ON public.generated_papers(subject_id);
CREATE INDEX IF NOT EXISTS idx_papers_category ON public.generated_papers(paper_category);
CREATE INDEX IF NOT EXISTS idx_evaluations_student_usn ON public.answer_evaluations(student_usn);
CREATE INDEX IF NOT EXISTS idx_evaluations_subject ON public.answer_evaluations(subject_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_deleted ON public.answer_evaluations(deleted);
CREATE INDEX IF NOT EXISTS idx_workflow_comments_entity ON public.workflow_comments(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs(target_type, action);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES FOR ALL 13 TABLES
-- ============================================================================
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'departments',
    'specializations',
    'users',
    'subjects',
    'faculty_assignments',
    'question_bank',
    'exam_blueprints',
    'generated_papers',
    'answer_evaluations',
    'workflow_comments',
    'promotion_history',
    'see_security_config',
    'audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%1$I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow app read %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "Allow app read %1$s" ON public.%1$I FOR SELECT TO anon, authenticated USING (true)', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow app insert %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "Allow app insert %1$s" ON public.%1$I FOR INSERT TO anon, authenticated WITH CHECK (true)', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow app update %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "Allow app update %1$s" ON public.%1$I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true)', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow app delete %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "Allow app delete %1$s" ON public.%1$I FOR DELETE TO anon, authenticated USING (true)', t);
  END LOOP;
END $$;
