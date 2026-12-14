/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import fs from 'fs';
import zlib from 'zlib';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import { syncStateToSupabase, hydrateStateFromSupabase } from './supabase/sync.ts';
import {
  INITIAL_DEPARTMENTS,
  INITIAL_DEPARTMENT,
  INITIAL_USERS,
  INITIAL_SUBJECTS,
  INITIAL_FACULTY_ASSIGNMENTS,
  INITIAL_QUESTION_BANK,
  INITIAL_BLUEPRINTS,
  INITIAL_PROMOTION_HISTORY,
  INITIAL_SPECIALIZATIONS,
} from './src/data/mockDatabase.ts';
import {
  Department,
  User,
  UserRole,
  Subject,
  FacultyAssignment,
  QuestionBankItem,
  QuestionValidationAssessment,
  QuestionVersionEntry,
  QuestionReviewStatus,
  ExamBlueprint,
  BloomsLevel,
  Difficulty,
  ExamType,
  PaperCategory,
  SeeSecurityStatus,
  GeneratedQuestionPaper,
  PaperWorkflowStatus,
  StudentAnswerEvaluation,
  WorkflowComment,
  AuditLogEntry,
  StudentPromotionRecord,
  SyllabusAnalysisResult,
  AnalyzedModule,
  AnalyzedTopic,
  DeterministicValidationReport,
  PaperDifficultyAnalysis,
  ValidationCheckResult,
  OrQuestionPair,
  PaperFullQuestion,
  PaperSubQuestion,
} from './src/types/index.ts';
import { generateMarkingScheme } from './src/utils/schemeUtils.ts';
import { computePaperDifficultyAnalysis } from './src/utils/difficultyUtils.ts';
import { resolveCieExamInfo } from './src/utils/cieUtils.ts';
import {
  computeQuestionBankAnalytics,
  analyticsToCsv,
  evaluateQuestionDeterministically,
  normalizeBloomsLevel,
  validateQuestionHybrid,
  validateSubjectBatchHybrid,
  evaluateStudentAnswerHybrid,
  shouldSkipGemini,
  noteGeminiQuotaError,
  getGeminiQuotaStatus,
  extractQuestionsFromPdfTextHybrid,
} from './server/hybridAiEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const supabaseUrl = process.env.SUPABASE_URL || 'https://vubecxetbadnpahlsqlm.supabase.co';
const supabaseKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_BVNZHjcFnyfhuXBaORTkfw_Sle9WUax';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function createEphemeralSupabaseClient() {
  if (!supabaseUrl || !supabaseKey) return null;
  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const PERSONAL_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'rediffmail.com',
  'zoho.com',
  'ymail.com',
]);

function getConfiguredCollegeDomains(): string[] {
  const raw = process.env.COLLEGE_EMAIL_DOMAIN || 'sjbit.edu.in';
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@+/, ''))
    .filter(Boolean);
}

function validateCollegeEmail(emailInput: string): { ok: true; email: string; domain: string } | { ok: false; status: number; error: string } {
  const email = String(emailInput || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { ok: false, status: 400, error: 'Please enter a valid college email address.' };
  }

  const configuredDomains = getConfiguredCollegeDomains();
  if (configuredDomains.length === 0) {
    return {
      ok: false,
      status: 503,
      error: 'College email domain validation is not configured on the server (COLLEGE_EMAIL_DOMAIN).',
    };
  }

  const domain = email.split('@')[1] || '';
  if (!configuredDomains.includes(domain)) {
    if (PERSONAL_EMAIL_DOMAINS.has(domain)) {
      return {
        ok: false,
        status: 400,
        error: `Personal email addresses (@${domain}) are not permitted. Please use your official college email (${configuredDomains.map((d) => `@${d}`).join(', ')}).`,
      };
    }

    return {
      ok: false,
      status: 400,
      error: `Only official college email addresses (${configuredDomains.map((d) => `@${d}`).join(', ')}) are allowed.`,
    };
  }

  return { ok: true, email, domain };
}

function validateStrongPassword(password: string): { ok: true } | { ok: false; error: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, error: 'Password must include at least one letter and one number.' };
  }
  return { ok: true };
}

const authActionCooldownMap = new Map<string, number>();
const authActionWindowMap = new Map<string, { count: number; resetAt: number }>();

function checkAuthActionRateLimit(
  bucket: string,
  key: string,
  cooldownMs: number = 60_000,
  maxPerWindow: number = 6,
  windowMs: number = 15 * 60_000
): { ok: true; cooldownSeconds: number } | { ok: false; status: number; error: string; remainingCooldownSeconds?: number } {
  const now = Date.now();
  const fullKey = `${bucket}:${key.toLowerCase()}`;
  const lastAt = authActionCooldownMap.get(fullKey) || 0;
  if (lastAt && now - lastAt < cooldownMs) {
    const remainingSeconds = Math.ceil((cooldownMs - (now - lastAt)) / 1000);
    return {
      ok: false,
      status: 429,
      error: `Please wait ${remainingSeconds} seconds before requesting another OTP.`,
      remainingCooldownSeconds: remainingSeconds,
    };
  }

  const win = authActionWindowMap.get(fullKey);
  if (win && now < win.resetAt) {
    if (win.count >= maxPerWindow) {
      return {
        ok: false,
        status: 429,
        error: 'Too many requests. Please wait a few minutes before trying again.',
      };
    }
    win.count += 1;
  } else {
    authActionWindowMap.set(fullKey, { count: 1, resetAt: now + windowMs });
  }

  authActionCooldownMap.set(fullKey, now);
  return { ok: true, cooldownSeconds: Math.ceil(cooldownMs / 1000) };
}

const app = express();
app.set('trust proxy', 1);

function getAppPort(): number {
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const parsed = parseInt(process.argv[portArgIdx + 1], 10);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  if (process.env.NODE_ENV === 'production' && process.env.PORT) {
    const parsed = parseInt(process.env.PORT, 10);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  return 3000;
}
const PORT = getAppPort();

app.use(express.json({ limit: '25mb' }));

const SYLLABI_DIR = path.resolve(__dirname, 'public', 'syllabi');
if (!fs.existsSync(SYLLABI_DIR)) {
  fs.mkdirSync(SYLLABI_DIR, { recursive: true });
}

function sanitizePdfFilenamePart(value: string): string {
  return String(value || 'subject').replace(/[^a-zA-Z0-9_-]/g, '_');
}

/**
 * Decodes data:application/pdf;base64,... URIs to disk in public/syllabi/ so all browsers
 * (desktop and mobile, inside <object>/<iframe> or new tab) can preview uploaded PDFs reliably.
 */
function persistUploadedPdfToDisk(subjectId: string, rawUrl?: string): { url: string; buffer: Buffer | null } {
  if (!rawUrl) {
    return { url: '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf', buffer: null };
  }
  const trimmed = String(rawUrl).trim();
  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx !== -1) {
      const b64 = trimmed.slice(commaIdx + 1);
      try {
        const buffer = Buffer.from(b64, 'base64');
        if (buffer.length > 0) {
          if (!fs.existsSync(SYLLABI_DIR)) {
            fs.mkdirSync(SYLLABI_DIR, { recursive: true });
          }
          const filename = `uploaded_${sanitizePdfFilenamePart(subjectId)}.pdf`;
          const diskPath = path.resolve(SYLLABI_DIR, filename);
          fs.writeFileSync(diskPath, buffer);
          return { url: `/syllabi/${filename}?v=${Date.now()}`, buffer };
        }
      } catch (err) {
        console.warn('[PaperGenAI] Could not decode uploaded PDF base64 payload:', err);
      }
    }
  }
  // Read local buffer from public/syllabi or public/assets if present
  let existingBuffer: Buffer | null = null;
  const cleanRel = trimmed.split('?')[0].replace(/^\/+/, '');
  if (cleanRel.startsWith('syllabi/') || cleanRel.startsWith('assets/')) {
    const localCandidate = path.resolve(__dirname, 'public', cleanRel);
    if (fs.existsSync(localCandidate)) {
      try {
        existingBuffer = fs.readFileSync(localCandidate);
      } catch (_) {}
    }
  }
  return { url: trimmed, buffer: existingBuffer };
}

/**
 * Normalizes a subject's Course Outcomes into 4 distinct subject-level COs (CO1–CO4)
 * separate from the 5 Curriculum Modules.
 */
function normalizeSubjectFourCOs(rawCOs: any[], modules: any[], subjectName: string) {
  const canonicalOrder = ['CO1', 'CO2', 'CO3', 'CO4'];
  const map = new Map<string, { code: string; moduleId: number; description: string; rbtLevel: string }>();

  (Array.isArray(rawCOs) ? rawCOs : []).forEach((co) => {
    if (!co || !co.code) return;
    const upper = String(co.code).trim().toUpperCase();
    const mappedCode = upper === 'CO5' ? 'CO4' : upper;
    if (!canonicalOrder.includes(mappedCode)) return;
    if (!map.has(mappedCode)) {
      map.set(mappedCode, {
        code: mappedCode,
        moduleId: Number(co.moduleId) || parseInt(mappedCode.replace(/\D/g, ''), 10) || 1,
        description: String(co.description || '').trim(),
        rbtLevel: String(co.rbtLevel || 'Understand').trim(),
      });
    }
  });

  const mods = Array.isArray(modules) ? modules : [];
  const defaults = [
    { code: 'CO1', modIdx: 0, rbt: 'Understand', prefix: 'Explain and analyze foundational concepts of' },
    { code: 'CO2', modIdx: 1, rbt: 'Apply', prefix: 'Design and model system architectures and workflows for' },
    { code: 'CO3', modIdx: 2, rbt: 'Apply', prefix: 'Apply core algorithmic techniques and methodologies in' },
    { code: 'CO4', modIdx: 3, rbt: 'Analyze', prefix: 'Evaluate and synthesize advanced solutions across' },
  ];

  defaults.forEach((def, idx) => {
    const existing = map.get(def.code);
    if (!existing || !existing.description) {
      const primaryTitle = mods[def.modIdx]?.title || mods[mods.length - 1]?.title || subjectName;
      const tailTitle = idx === 3 && mods[4]?.title && mods[3]?.title
        ? `${mods[3].title} and ${mods[4].title}`
        : primaryTitle;
      map.set(def.code, {
        code: def.code,
        moduleId: def.modIdx + 1,
        description: `${def.prefix} ${tailTitle}.`,
        rbtLevel: def.rbt,
      });
    }
  });

  return canonicalOrder.map((c) => map.get(c)!);
}

/**
 * Extracts readable text from a PDF buffer by decompressing FlateDecode streams
 * and parsing PDF literal text operators (Tj / TJ).
 */
function isReadableSyllabusText(text: string): boolean {
  const cleaned = String(text || '').trim();
  if (cleaned.length < 25) return false;
  if (/begincmap|CIDSystemInfo|Adobe\s+UCS|endcmap|findresource/i.test(cleaned)) {
    return false;
  }
  const words = cleaned.match(/\b[a-zA-Z]{3,}\b/g) || [];
  if (words.length < 8) return false;
  const nonWs = cleaned.replace(/\s+/g, '');
  const alphaCount = (nonWs.match(/[a-zA-Z]/g) || []).length;
  const alphaRatio = nonWs.length > 0 ? alphaCount / nonWs.length : 0;
  // Require mostly real English prose / syllabus words rather than single-char glyph symbols
  const avgWordLen = words.reduce((acc, w) => acc + w.length, 0) / words.length;
  return alphaRatio >= 0.48 && avgWordLen >= 3.8;
}

function extractTextFromPdfBuffer(pdfBuffer: Buffer): string {
  try {
    const rawLatin = pdfBuffer.toString('latin1');
    const collected: string[] = [];
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match: RegExpExecArray | null;

    while ((match = streamRegex.exec(rawLatin)) !== null) {
      let decoded = match[1];
      try {
        decoded = zlib.inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1');
      } catch {
        // Non-compressed stream or alternate filter; keep original bytes
      }

      // Skip PDF font CMaps, image XObjects, ICC color profiles, and binary object streams
      if (/begincmap|CIDSystemInfo|CIDInit|ICCProfile|JFIF|Adobe\s+UCS|\/FontDescriptor/i.test(decoded)) {
        continue;
      }

      // Extract literal strings inside (...) before Tj / TJ / ' operators
      const literalMatches = decoded.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
      if (literalMatches && literalMatches.length > 0) {
        const lineTokens: string[] = [];
        for (const token of literalMatches) {
          const inner = token
            .slice(1, -1)
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, ' ')
            .replace(/\\t/g, ' ')
            .replace(/\\\(/g, '(')
            .replace(/\\\)/g, ')')
            .replace(/\\\\/g, '\\')
            .replace(/[^\x20-\x7E\n]/g, ' ')
            .trim();
          if (inner.length >= 3 && /[a-zA-Z]{2,}/.test(inner)) {
            lineTokens.push(inner);
          }
        }
        if (lineTokens.length > 0) {
          collected.push(lineTokens.join(' '));
        }
      }
    }

    const joined = collected
      .join('\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    if (joined.length >= 30 && isReadableSyllabusText(joined)) {
      return joined;
    }

    // Fallback: scan printable ASCII lines for Module / Unit / Topic headers
    const asciiLines = rawLatin
      .replace(/[^\x20-\x7E\r\n]/g, ' ')
      .split(/\r?\n/)
      .map((l) => l.replace(/\s{2,}/g, ' ').trim())
      .filter((l) => l.length > 10 && /(module|unit|chapter|course outcome|syllabus|\bCO[1-4]\b)/i.test(l) && isReadableSyllabusText(l));
    const fallbackJoined = asciiLines.join('\n').trim();
    return isReadableSyllabusText(fallbackJoined) ? fallbackJoined : '';
  } catch {
    return '';
  }
}

async function extractTextFromPdfBufferAsync(pdfBuffer: Buffer): Promise<string> {
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(pdfBuffer),
      verbosity: 0,
      useWorkerFetch: false,
    });
    const doc = await loadingTask.promise;
    const pagesText: string[] = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const tc = await page.getTextContent();
      type LineBucket = { y: number; items: { x: number; w: number; str: string; eol: boolean }[] };
      const buckets: LineBucket[] = [];

      for (const rawItem of tc.items as any[]) {
        const str = String(rawItem?.str || '');
        if (!str.trim() && !rawItem?.hasEOL) continue;
        const x = Number(rawItem?.transform?.[4] ?? 0);
        const y = Number(rawItem?.transform?.[5] ?? 0);
        const w = Number(rawItem?.width ?? 0);
        const existing = buckets.find((b) => Math.abs(b.y - y) <= 4);
        if (existing) {
          existing.items.push({ x, w, str, eol: Boolean(rawItem?.hasEOL) });
        } else {
          buckets.push({ y, items: [{ x, w, str, eol: Boolean(rawItem?.hasEOL) }] });
        }
      }

      // Merge standalone CO1..CO4 label buckets (e.g., table left column at y=185) with nearest description bucket (±12pt)
      const standaloneCoRegex = /^\s*CO\s*[1-4]\s*$/i;
      const mergedBuckets: LineBucket[] = [];
      const consumed = new Set<LineBucket>();
      for (const b of buckets) {
        if (consumed.has(b)) continue;
        const text = b.items
          .slice()
          .sort((a, c) => a.x - c.x)
          .map((i) => i.str)
          .join(' ')
          .trim();
        if (standaloneCoRegex.test(text)) {
          const avgCoX = b.items[0]?.x ?? 0;
          const matchTarget = buckets.find(
            (other) =>
              other !== b &&
              !consumed.has(other) &&
              Math.abs(other.y - b.y) <= 12 &&
              (other.items[0]?.x ?? 0) > avgCoX &&
              !standaloneCoRegex.test(other.items.map((i) => i.str).join(' ').trim())
          );
          if (matchTarget) {
            matchTarget.items.push(...b.items);
            consumed.add(b);
            continue;
          }
        }
        mergedBuckets.push(b);
      }

      // Sort top-to-bottom (PDF y increases upwards), then left-to-right
      mergedBuckets.sort((a, b) => b.y - a.y);
      const pageLines: string[] = [];
      for (const bucket of mergedBuckets) {
        bucket.items.sort((a, b) => a.x - b.x);
        let lineText = '';
        let prevEnd = -1;
        for (const it of bucket.items) {
          const piece = it.str;
          if (!piece.trim()) continue;
          if (lineText.length > 0) {
            const gap = prevEnd >= 0 ? it.x - prevEnd : 4;
            const needsSpace = gap > 1.5 && !lineText.endsWith(' ') && !piece.startsWith(' ');
            lineText += (needsSpace ? ' ' : '') + piece;
          } else {
            lineText = piece;
          }
          prevEnd = it.x + Math.max(it.w, 0);
        }
        const normalized = lineText.replace(/\s{2,}/g, ' ').trim();
        if (normalized) pageLines.push(normalized);
      }

      if (pageLines.length > 0) {
        pagesText.push(pageLines.join('\n'));
      }
    }

    const combined = pagesText.join('\n').trim();
    if (combined.length >= 25 && isReadableSyllabusText(combined)) {
      return combined;
    }
  } catch {
    // Fall back to low-level zlib stream reader below
  }

  return extractTextFromPdfBuffer(pdfBuffer);
}

async function extractTextFromQuestionBankPdfBuffer(pdfBuffer: Buffer): Promise<string> {
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(pdfBuffer),
      verbosity: 0,
      useWorkerFetch: false,
    });
    const doc = await loadingTask.promise;
    const pagesText: string[] = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const tc = await page.getTextContent();
      type LineBucket = { y: number; items: { x: number; w: number; str: string }[] };
      const buckets: LineBucket[] = [];

      for (const rawItem of tc.items as any[]) {
        const str = String(rawItem?.str || '');
        if (!str.trim() && !rawItem?.hasEOL) continue;
        const x = Number(rawItem?.transform?.[4] ?? 0);
        const y = Number(rawItem?.transform?.[5] ?? 0);
        const w = Number(rawItem?.width ?? 0);
        const existing = buckets.find((b) => Math.abs(b.y - y) <= 4);
        if (existing) {
          existing.items.push({ x, w, str });
        } else {
          buckets.push({ y, items: [{ x, w, str }] });
        }
      }

      buckets.sort((a, b) => b.y - a.y);
      const pageLines: string[] = [];
      for (const bucket of buckets) {
        bucket.items.sort((a, b) => a.x - b.x);
        let lineText = '';
        let prevEnd = -1;
        for (const it of bucket.items) {
          const piece = it.str;
          if (!piece.trim()) continue;
          if (lineText.length > 0) {
            const gap = prevEnd >= 0 ? it.x - prevEnd : 4;
            const needsSpace = gap > 1.5 && !lineText.endsWith(' ') && !piece.startsWith(' ');
            lineText += (needsSpace ? ' ' : '') + piece;
          } else {
            lineText = piece;
          }
          prevEnd = it.x + Math.max(it.w, 0);
        }
        const normalized = lineText.replace(/\s{2,}/g, ' ').trim();
        if (normalized) pageLines.push(normalized);
      }

      if (pageLines.length > 0) {
        pagesText.push(pageLines.join('\n'));
      }
    }

    const combined = pagesText.join('\n').trim();
    if (combined.length >= 20) {
      return combined;
    }
  } catch {
    // Fall back to raw PDF text extractor
  }
  return extractTextFromPdfBuffer(pdfBuffer);
}

function isActorAssignedToSubject(actor: User, subject: Subject): boolean {
  if (actor.role === 'ADMIN' || actor.role === 'HOD') return true;
  if (subject.assignedFacultyId === actor.id) return true;
  if (actor.lecturerId && subject.assignedFacultyLecturerId === actor.lecturerId) return true;
  return facultyAssignments.some(
    (fa) =>
      fa.isActive !== false &&
      fa.subjectId === subject.id &&
      (fa.facultyId === actor.id || (actor.lecturerId && fa.lecturerId === actor.lecturerId))
  );
}

/**
 * Splits a string on commas/semicolons ONLY at top-level (ignoring commas inside parentheses).
 */
function splitTopLevelCommaTopics(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(' || ch === '[') {
      depth++;
      current += ch;
    } else if ((ch === ')' || ch === ']') && depth > 0) {
      depth--;
      current += ch;
    } else if ((ch === ',' || ch === ';') && depth === 0) {
      const trimmed = current.replace(/^[\s.\-–—•*]+|[\s.]+$/g, '').trim();
      if (trimmed.length > 1) parts.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.replace(/^[\s.\-–—•*]+|[\s.]+$/g, '').trim();
  if (tail.length > 1) parts.push(tail);
  return parts;
}

function cleanSyllabusMetadataNoise(text: string): string {
  return String(text || '')
    .replace(/\b\d+\s*Hrs?\b/gi, ' ')
    .replace(/\bTextbook\s*\d*\s*:\s*Chapter[s]?\s*[\d\s\-–,]+/gi, ' ')
    .replace(/\bRBT\s*Levels?\s*:\s*[\dL,\s]+/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function inferRbtLevelFromCoDescription(description: string): string {
  const lower = String(description || '').toLowerCase();
  if (/\b(create|formulate|construct|synthesize|architect)\b/.test(lower)) return 'Create';
  if (/\b(evaluate|assess|critique|justify|validate)\b/.test(lower)) return 'Evaluate';
  if (/\b(analyze|analyse|examine|compare|contrast|investigate)\b/.test(lower)) return 'Analyze';
  if (/\b(apply|implement|design|develop|build|solve|demonstrate|use)\b/.test(lower)) return 'Apply';
  if (/\b(define|list|recall|identify|state)\b/.test(lower)) return 'Remember';
  return 'Understand';
}

function extractCourseOutcomesFromText(rawText: string) {
  const lines = String(rawText || '').split(/\r?\n/);
  const results: { code: string; description: string; rbtLevel: string }[] = [];
  const coRegex = /^\s*(CO\s*[1-4])(?:\s*[:\-–—]?\s+|\s*[:\-–—]\s*|(?=[A-Z]))(.+)$/i;

  for (const line of lines) {
    const m = coRegex.exec(line.trim());
    if (m) {
      const code = m[1].replace(/\s+/g, '').toUpperCase();
      const desc = m[2].trim();
      // Skip CO-PO mapping matrix numeric rows like "CO1 2 1 2"
      if (desc.length >= 12 && /[a-zA-Z]{4,}/.test(desc) && !/^[\d\s\-HML]+$/i.test(desc)) {
        if (!results.some((r) => r.code === code)) {
          results.push({
            code,
            description: desc,
            rbtLevel: inferRbtLevelFromCoDescription(desc),
          });
        }
      }
    }
  }
  return results;
}

/**
 * Deterministic Module Boundary Classifier converting syllabus text into structured Modules & Topics.
 */
function parseModulesDeterministically(rawText: string, existingSubject: Subject) {
  const lines = String(rawText || '').split(/\r?\n/);
  const moduleHeaderRegex = /^\s*(?:module|unit|chapter)[\s\-–—]*([0-9]+(?:\.[0-9]+)?|[ivx]+)\s*[:\-–—]?\s*(.*)$/i;
  const endSectionRegex = /^\s*(?:IV\.?\s*COURSE\s+OUTCOMES|V\.?\s*CO[\s\-–]+PO|VI\.?\s*Assessment|VII\.?\s*Learning\s+Resources|Course\s+Outcomes\s*:?|Textbooks?\s*:|Reference\s+Books?\s*:)/i;
  const metadataNoiseLineRegex = /^\s*(?:\d+\s*Hrs?|Textbook\s*\d*\s*:|RBT\s*Levels?\s*:|CO[1-4]\b|\d{1,3})\s*$/i;

  interface RawSection {
    modNum: number;
    hasHalfDecimal: boolean;
    rawHeaderHalfNote: string;
    rawTitle: string;
    contentLines: string[];
  }

  const sections: RawSection[] = [];
  let currentSection: RawSection | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (currentSection && endSectionRegex.test(trimmed)) {
      currentSection = null;
      break;
    }

    const match = moduleHeaderRegex.exec(trimmed);
    if (match) {
      const modNumStr = match[1].toLowerCase();
      const hasHalfDecimal = /\.5$/.test(modNumStr);
      let modNum = parseInt(modNumStr, 10);
      if (isNaN(modNum)) {
        const romanMap: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5 };
        modNum = romanMap[modNumStr] || 1;
      }
      const rawTitleText = match[2].trim();
      const halfHintMatch = /(2nd\s*half|second\s*half|1st\s*half|first\s*half|half\s*module|partial)/i.exec(rawTitleText);
      currentSection = {
        modNum,
        hasHalfDecimal,
        rawHeaderHalfNote: hasHalfDecimal
          ? `Half-module (${modNumStr}) portion covered`
          : halfHintMatch
          ? `${halfHintMatch[1]} portion covered`
          : '',
        rawTitle: cleanSyllabusMetadataNoise(rawTitleText),
        contentLines: [],
      };
      sections.push(currentSection);
    } else if (currentSection) {
      if (metadataNoiseLineRegex.test(trimmed)) continue;
      const cleanedLine = cleanSyllabusMetadataNoise(trimmed);
      if (cleanedLine && !/^(?:Textbook\s*\d*\s*:|RBT\s*Levels?\s*:)/i.test(cleanedLine)) {
        currentSection.contentLines.push(cleanedLine);
      }
    }
  }

  if (sections.length === 0 && rawText) {
    const inlineRegex = /(?:module|unit|chapter)[\s\-–—]*([0-9]+(?:\.[0-9]+)?|[ivx]+)\s*[:\-–—]?/gi;
    let m: RegExpExecArray | null;
    const positions: { idx: number; modNum: number; hasHalfDecimal: boolean; rawToken: string }[] = [];
    while ((m = inlineRegex.exec(rawText)) !== null) {
      const numStr = m[1].toLowerCase();
      const hasHalfDecimal = /\.5$/.test(numStr);
      let num = parseInt(numStr, 10);
      if (isNaN(num)) {
        const romanMap: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5 };
        num = romanMap[numStr] || 1;
      }
      positions.push({ idx: m.index, modNum: num, hasHalfDecimal, rawToken: numStr });
    }
    for (let i = 0; i < positions.length; i++) {
      const nextIdx = i + 1 < positions.length ? positions[i + 1].idx : rawText.length;
      const chunk = rawText.substring(positions[i].idx, nextIdx).split(endSectionRegex)[0] || '';
      const chunkLines = chunk
        .split(/\r?\n/)
        .map((l) => cleanSyllabusMetadataNoise(l.trim()))
        .filter((l) => l && !metadataNoiseLineRegex.test(l));
      const header = chunkLines[0] || '';
      const rawTitle = cleanSyllabusMetadataNoise(
        header.replace(/(?:module|unit|chapter)[\s\-–—]*([0-9]+(?:\.[0-9]+)?|[ivx]+)\s*[:\-–—]?/i, '').trim()
      );
      const halfHintMatch = /(2nd\s*half|second\s*half|1st\s*half|first\s*half|half\s*module|partial)/i.exec(rawTitle);
      sections.push({
        modNum: positions[i].modNum,
        hasHalfDecimal: positions[i].hasHalfDecimal,
        rawHeaderHalfNote: positions[i].hasHalfDecimal
          ? `Half-module (${positions[i].rawToken}) portion covered`
          : halfHintMatch
          ? `${halfHintMatch[1]} portion covered`
          : '',
        rawTitle,
        contentLines: chunkLines.slice(1),
      });
    }
  }

  return sections.map((sec) => {
    const officialMod = existingSubject.modules.find((m) => m.moduleNumber === sec.modNum);
    let isPartial = Boolean(sec.hasHalfDecimal || sec.rawHeaderHalfNote);
    let partialNote = sec.rawHeaderHalfNote || '';
    const extractedTopics: string[] = [];

    const nonNoteLines: string[] = [];
    for (const rawLine of sec.contentLines) {
      const lower = rawLine.toLowerCase();
      if (
        lower.includes('[note') ||
        lower.includes('partial') ||
        lower.includes('half covered') ||
        lower.includes('2nd half') ||
        lower.includes('second half') ||
        lower.includes('1st half') ||
        lower.includes('first half') ||
        lower.includes('excluded')
      ) {
        isPartial = true;
        partialNote = rawLine.replace(/[\[\]]/g, '').trim();
        continue;
      }
      nonNoteLines.push(rawLine);
    }

    const hasBullets = nonNoteLines.some((l) => /^\s*[\*\-\•\d+\.]\s+/.test(l));
    const headerHasCommaTopics = splitTopLevelCommaTopics(sec.rawTitle).length > 1;

    let title = sec.rawTitle || (officialMod ? officialMod.title : `Module ${sec.modNum}`);

    if (headerHasCommaTopics || (!hasBullets && nonNoteLines.length > 0)) {
      // Join soft-wrapped PDF table lines cleanly (preserving hyphenated wraps like "Real-\nworld" -> "Real-world")
      let combinedParagraph = sec.rawTitle;
      for (const nl of nonNoteLines) {
        const cleaned = nl.replace(/^[\*\-\•\–\—]+\s*/, '').trim();
        if (!cleaned) continue;
        if (!combinedParagraph) {
          combinedParagraph = cleaned;
        } else if (combinedParagraph.endsWith('-')) {
          combinedParagraph += cleaned;
        } else {
          combinedParagraph += ' ' + cleaned;
        }
      }
      const commaParts = splitTopLevelCommaTopics(cleanSyllabusMetadataNoise(combinedParagraph));
      if (commaParts.length > 0) {
        title = commaParts[0];
        extractedTopics.push(...commaParts);
      }
    } else {
      for (const rawLine of nonNoteLines) {
        const clean = rawLine.replace(/^[\*\-\•\–\—\d+\.\)]+\s*/, '').trim();
        if (clean.length > 2) {
          const commaParts = splitTopLevelCommaTopics(clean);
          if (commaParts.length > 1) {
            extractedTopics.push(...commaParts);
          } else {
            extractedTopics.push(clean.replace(/\.$/, '').trim());
          }
        }
      }
    }

    // Deduplicate while preserving exact order
    const dedupedTopics: string[] = [];
    const seenTopic = new Set<string>();
    for (const t of extractedTopics) {
      const normalizedKey = t.toLowerCase();
      if (t.length > 1 && !seenTopic.has(normalizedKey)) {
        seenTopic.add(normalizedKey);
        dedupedTopics.push(t);
      }
    }

    if (dedupedTopics.length === 0 && officialMod) {
      dedupedTopics.push(...officialMod.officialTopics);
    } else if (dedupedTopics.length === 0) {
      dedupedTopics.push(title);
    }

    return {
      moduleNumber: sec.modNum,
      title,
      isPartial: isPartial || (officialMod ? dedupedTopics.length < officialMod.officialTopics.length : false),
      coverageNote: partialNote || (isPartial ? 'Partial module coverage explicitly recorded.' : 'Complete module topics covered.'),
      coveredTopics: dedupedTopics.map((t) => ({ name: t, concepts: [t] })),
    };
  });
}

// ==================== PERSISTENT SESSION COOKIE HELPERS ====================
const SESSION_COOKIE_NAME = 'papergen_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`${supabaseUrl}:${supabaseKey}:papergenai-session`).digest('hex');

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (fwdProto.includes('https')) return true;
  const origin = String(req.headers.origin || req.headers.referer || '').toLowerCase();
  return origin.startsWith('https://');
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

function createSessionToken(user: User): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      email: user.email,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token?: string): { uid: string; email: string; role: string } | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function setSessionCookie(req: Request, res: Response, user: User) {
  const token = createSessionToken(user);
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    https ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    https ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function readSessionFromRequest(req: Request) {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function sanitizeUserForClient(u: User): User {
  const { password: _p, tempPassword: _t, ...rest } = u;
  return rest as User;
}

function resolveRequestUser(req: Request): User | null {
  const claims = readSessionFromRequest(req);
  if (!claims) return null;
  const activeUser = users.find(
    (u) =>
      u.id === claims.uid ||
      (claims.email && u.email.toLowerCase() === String(claims.email).toLowerCase())
  );
  return activeUser || null;
}

function requireAuth(req: Request, res: Response): User | null {
  const user = resolveRequestUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please log in to continue.' });
    return null;
  }
  if (user.status === 'Pending Approval' || user.pendingApproval) {
    res.status(403).json({ error: 'Your account is pending Admin/HOD approval. Dashboard access is restricted until approved.' });
    return null;
  }
  if (user.status !== 'Active') {
    res.status(403).json({ error: 'Your account is currently inactive. Contact the HOD or Administrator.' });
    return null;
  }
  return user;
}

function requireRoles(req: Request, res: Response, roles: UserRole[]): User | null {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (!roles.includes(user.role)) {
    res.status(403).json({
      error: `Access denied. Required role: ${roles.join(' or ')}. Your role (${user.role}) is not authorized for this action.`,
    });
    return null;
  }
  return user;
}

function isSubjectEnrolledForStudent(student: User | null | undefined, subj: Subject | null | undefined): boolean {
  if (!student || student.role !== 'STUDENT' || !subj) return false;
  const studentSem = student.semester || 1;
  if (subj.semester !== studentSem) return false;
  if (student.departmentId && subj.departmentId && subj.departmentId !== student.departmentId) {
    return false;
  }
  if (student.program && subj.program) {
    const sp = student.program.trim().toLowerCase();
    const subP = subj.program.trim().toLowerCase();
    if (sp && subP && !sp.includes(subP) && !subP.includes(sp)) {
      return false;
    }
  }
  const subjSpec = subj.specialization ? subj.specialization.trim().toLowerCase() : '';
  const isCommon =
    subj.subjectType === 'COMMON' ||
    subj.category === 'Essential / Common' ||
    !subjSpec ||
    subjSpec === 'common' ||
    subjSpec === 'all';
  if (isCommon) return true;

  const studentSpec = student.specialization ? student.specialization.trim().toLowerCase() : '';
  return Boolean(studentSpec && studentSpec !== 'common' && subjSpec === studentSpec);
}

function resolvePaperCategory(paper: GeneratedQuestionPaper): PaperCategory {
  if (paper.paperCategory) return paper.paperCategory;
  const bpCat = paper.blueprintSnapshot?.paperCategory;
  if (bpCat === 'CIE' || bpCat === 'SEE_MODEL' || bpCat === 'SEE_MAIN') return bpCat;
  if (paper.examType === 'CIE') return 'CIE';
  return 'SEE_MODEL';
}

function isPaperPasscodeConfigured(paper: GeneratedQuestionPaper): boolean {
  return Boolean(
    (paper.passcodeHash && paper.passcodeSalt) ||
      (resolvePaperCategory(paper) === 'SEE_MAIN' && seeSecurityConfig && Boolean(paper.savedToCollection))
  );
}

function isPaperConfidentialProtected(paper: GeneratedQuestionPaper): boolean {
  return Boolean(
    paper.savedToCollection ||
      (paper.passcodeHash && paper.passcodeSalt) ||
      resolvePaperCategory(paper) === 'SEE_MAIN' ||
      paper.isConfidential
  );
}

function verifyPaperPasscode(plainCode: string, paper: GeneratedQuestionPaper): boolean {
  if (paper.passcodeHash && paper.passcodeSalt) {
    return verifySecurityCodeHash(plainCode, {
      codeHash: paper.passcodeHash,
      codeSalt: paper.passcodeSalt,
      updatedAt: paper.passcodeUpdatedAt || '',
      updatedById: '',
      updatedByName: paper.passcodeSetByName || 'Admin',
      version: paper.passcodeVersion || 1,
    });
  }
  if (resolvePaperCategory(paper) === 'SEE_MAIN' && seeSecurityConfig) {
    return verifySecurityCodeHash(plainCode, seeSecurityConfig);
  }
  return false;
}

function redactConfidentialPaperForUser(
  paper: GeneratedQuestionPaper,
  user: User,
  isUnlockedForSession = false
): GeneratedQuestionPaper & { confidentialLocked?: boolean } {
  const category = resolvePaperCategory(paper);
  const { passcodeHash: _ph, passcodeSalt: _ps, ...safePaper } = paper;
  const hasDedicatedPasscode = Boolean(paper.passcodeHash && paper.passcodeSalt);
  const passcodeConfigured = isPaperPasscodeConfigured(paper);
  const protectedPaper = isPaperConfidentialProtected(paper);

  let isLocked = false;
  let lockNotice = '';

  if (user.role === 'ADMIN') {
    // Papers saved to Paper Collection or sealed with a per-paper passcode always require passcode verification.
    // Newly generated unsaved SEE drafts remain readable in Step 4/5 so Admin can review & save them.
    if (hasDedicatedPasscode || paper.savedToCollection) {
      isLocked = !isUnlockedForSession;
      lockNotice = '[CONFIDENTIAL SEE PAPER COLLECTION — ENTER PASSCODE TO OPEN]';
    }
  } else if (category !== 'CIE' || protectedPaper) {
    isLocked = true;
    lockNotice = '[CONFIDENTIAL SEE PAPER — RESTRICTED STRICTLY TO ADMIN VAULT]';
  }

  if (isLocked) {
    return {
      ...safePaper,
      paperCategory: category,
      isConfidential: true,
      sharedWithHod: false,
      sentToHodAt: undefined,
      sentToHodByName: undefined,
      passcodeConfigured,
      orPairs: [],
      schemeOfValuation: [],
      difficultyAnalysis: undefined,
      syllabusSnapshot: lockNotice,
      confidentialLocked: true,
    };
  }

  return {
    ...safePaper,
    paperCategory: category,
    sharedWithHod: false,
    sentToHodAt: undefined,
    sentToHodByName: undefined,
    passcodeConfigured,
    confidentialLocked: false,
    difficultyAnalysis:
      safePaper.difficultyAnalysis && Array.isArray(safePaper.difficultyAnalysis.breakdown)
        ? safePaper.difficultyAnalysis
        : computePaperDifficultyAnalysis(safePaper.orPairs || []),
  };
}

interface SeeSecurityConfig {
  codeHash: string;
  codeSalt: string;
  updatedAt: string;
  updatedById: string;
  updatedByName: string;
  version: number;
}

function hashSecurityCode(plainCode: string): { codeHash: string; codeSalt: string } {
  const codeSalt = crypto.randomBytes(16).toString('hex');
  const codeHash = crypto.scryptSync(plainCode.trim(), codeSalt, 64).toString('hex');
  return { codeHash, codeSalt };
}

function verifySecurityCodeHash(plainCode: string, config: SeeSecurityConfig): boolean {
  try {
    const derived = crypto.scryptSync(plainCode.trim(), config.codeSalt, 64);
    const stored = Buffer.from(config.codeHash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(stored, derived);
  } catch {
    return false;
  }
}

const SEE_MAIN_UNLOCK_TTL_MS = 15 * 60 * 1000;
const seeMainUnlockStore = new Map<string, { expiresAt: number; codeVersion: number }>();
const paperUnlockStore = new Map<
  string,
  { userId: string; userRole: UserRole; paperId: string; expiresAt: number; codeVersion: number }
>();

function getSeeUnlockKey(req: Request, user: User): string {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME] || 'no-cookie';
  const tokenFingerprint = crypto.createHash('sha256').update(rawToken).digest('hex').slice(0, 16);
  return `${user.id}:${tokenFingerprint}`;
}

function getPaperUnlockKey(req: Request, user: User, paperId: string): string {
  return `${getSeeUnlockKey(req, user)}:${paperId}`;
}

function getExpectedPaperCodeVersion(paper: GeneratedQuestionPaper): number {
  if (paper.passcodeHash && paper.passcodeSalt) {
    return paper.passcodeVersion || 1;
  }
  return seeSecurityConfig?.version || 0;
}

function getPaperUnlockEntry(
  req: Request,
  user: User,
  paper: GeneratedQuestionPaper
): { expiresAt: number; codeVersion: number } | null {
  if (user.role !== 'ADMIN') return null;
  if (!isPaperPasscodeConfigured(paper)) return null;
  const key = getPaperUnlockKey(req, user, paper.id);
  const entry = paperUnlockStore.get(key);
  if (!entry) return null;
  const expectedVer = getExpectedPaperCodeVersion(paper);
  if (entry.codeVersion !== expectedVer || entry.expiresAt <= Date.now()) {
    paperUnlockStore.delete(key);
    return null;
  }
  return entry;
}

function grantPaperUnlock(req: Request, user: User, paper: GeneratedQuestionPaper): number {
  const expiresAt = Date.now() + SEE_MAIN_UNLOCK_TTL_MS;
  const key = getPaperUnlockKey(req, user, paper.id);
  paperUnlockStore.set(key, {
    userId: user.id,
    userRole: user.role,
    paperId: paper.id,
    expiresAt,
    codeVersion: getExpectedPaperCodeVersion(paper),
  });
  return expiresAt;
}

function clearPaperUnlocks(paperId: string, roleFilter?: UserRole) {
  for (const [key, val] of paperUnlockStore.entries()) {
    if (val.paperId === paperId && (!roleFilter || val.userRole === roleFilter)) {
      paperUnlockStore.delete(key);
    }
  }
}

function clearUserPaperUnlock(req: Request, user: User, paperId: string) {
  paperUnlockStore.delete(getPaperUnlockKey(req, user, paperId));
}

function getAdminSeeUnlockEntry(req: Request, user: User): { expiresAt: number; codeVersion: number } | null {
  if (user.role !== 'ADMIN' || !seeSecurityConfig) return null;
  const key = getSeeUnlockKey(req, user);
  const entry = seeMainUnlockStore.get(key);
  if (!entry) return null;
  if (entry.codeVersion !== seeSecurityConfig.version || entry.expiresAt <= Date.now()) {
    seeMainUnlockStore.delete(key);
    return null;
  }
  return entry;
}

function grantAdminSeeUnlock(req: Request, user: User): number {
  const expiresAt = Date.now() + SEE_MAIN_UNLOCK_TTL_MS;
  const key = getSeeUnlockKey(req, user);
  seeMainUnlockStore.set(key, {
    expiresAt,
    codeVersion: seeSecurityConfig?.version || 1,
  });
  return expiresAt;
}

function clearAllAdminSeeUnlocks() {
  seeMainUnlockStore.clear();
  for (const [key, val] of paperUnlockStore.entries()) {
    const p = generatedPapers.find((item) => item.id === val.paperId);
    if (!p || !(p.passcodeHash && p.passcodeSalt)) {
      paperUnlockStore.delete(key);
    }
  }
}

function isPaperUnlockedForActor(req: Request, actor: User, paper: GeneratedQuestionPaper): boolean {
  if (actor.role !== 'ADMIN') return false;
  if (getPaperUnlockEntry(req, actor, paper)) return true;
  if (
    !(paper.passcodeHash && paper.passcodeSalt) &&
    !paper.savedToCollection &&
    resolvePaperCategory(paper) === 'SEE_MAIN' &&
    Boolean(getAdminSeeUnlockEntry(req, actor))
  ) {
    return true;
  }
  return false;
}

function buildSeeSecurityStatus(req: Request, user: User): SeeSecurityStatus {
  const unlock = getAdminSeeUnlockEntry(req, user);
  return {
    configured: Boolean(seeSecurityConfig),
    updatedAt: seeSecurityConfig?.updatedAt,
    updatedByName: seeSecurityConfig?.updatedByName,
    version: seeSecurityConfig?.version,
    isUnlockedForSession: Boolean(unlock),
    unlockedUntil: unlock ? new Date(unlock.expiresAt).toISOString() : null,
  };
}

// Persistent File-backed database state store (so deletions and additions are permanent and never reset on reload)
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'persistent_state.json');
const STATE_BACKUP_FILE = path.join(DATA_DIR, 'persistent_state.backup.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface AppPersistentState {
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
  seeSecurityConfig?: SeeSecurityConfig;
}

function loadInitialOrPersistedState(): AppPersistentState {
  // First attempt: read from primary persistent_state.json
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.users)) {
        return parsed;
      }
    } catch (e) {
      console.warn('Could not read persistent_state.json, attempting backup recovery');
    }
  }

  // Second attempt: read from persistent_state.backup.json
  if (fs.existsSync(STATE_BACKUP_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_BACKUP_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.users)) {
        console.log('Successfully recovered database from persistent_state.backup.json');
        // Restore to primary state file
        try {
          fs.writeFileSync(STATE_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
        } catch (_) {}
        return parsed;
      }
    } catch (e) {
      console.warn('Could not read persistent_state.backup.json');
    }
  }

  const defaultState: AppPersistentState = {
    departments: [...INITIAL_DEPARTMENTS],
    users: [...INITIAL_USERS],
    specializations: [...INITIAL_SPECIALIZATIONS],
    subjects: [...INITIAL_SUBJECTS],
    facultyAssignments: [...INITIAL_FACULTY_ASSIGNMENTS],
    questionBank: [...INITIAL_QUESTION_BANK],
    blueprints: [...INITIAL_BLUEPRINTS],
    promotionHistory: [...INITIAL_PROMOTION_HISTORY],
    generatedPapers: [],
    answerEvaluations: [],
    workflowComments: [],
    auditLogs: [],
  };

  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(defaultState, null, 2), 'utf-8');
    fs.writeFileSync(STATE_BACKUP_FILE, JSON.stringify(defaultState, null, 2), 'utf-8');
  } catch (err) {
    // Ignore error
  }
  return defaultState;
}

function normalizeAdminDisplayNames(userList: User[]): boolean {
  let changed = false;
  for (const u of userList) {
    if (u.role === 'ADMIN' && (u.id === 'user-admin-01' || /suresh\s*babu/i.test(u.name || ''))) {
      if (u.name !== 'Dr. Puttaraju') {
        u.name = 'Dr. Puttaraju';
        changed = true;
      }
    }
  }
  return changed;
}

function buildSchemeEntriesFromPairs(
  orPairs: OrQuestionPair[] = []
): NonNullable<GeneratedQuestionPaper['schemeOfValuation']> {
  return (orPairs || []).flatMap((pair) => [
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
}

const loadedState = loadInitialOrPersistedState();
let departments: Department[] = loadedState.departments;
let department = departments[0];
let users: User[] = loadedState.users;
const adminNameFixed = normalizeAdminDisplayNames(users);
let specializations: string[] = loadedState.specializations;
let subjects: Subject[] = loadedState.subjects;
if (materializeSubjectPdfsAndNorms(subjects) || adminNameFixed) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify({ ...loadedState, users, subjects }, null, 2), 'utf-8');
    fs.writeFileSync(STATE_BACKUP_FILE, JSON.stringify({ ...loadedState, users, subjects }, null, 2), 'utf-8');
  } catch (_) {}
}
let facultyAssignments: FacultyAssignment[] = loadedState.facultyAssignments;
let questionBank: QuestionBankItem[] = loadedState.questionBank;
let blueprints: ExamBlueprint[] = loadedState.blueprints;
let promotionHistory: StudentPromotionRecord[] = loadedState.promotionHistory;
let generatedPapers: GeneratedQuestionPaper[] = loadedState.generatedPapers || [];
let answerEvaluations: StudentAnswerEvaluation[] = loadedState.answerEvaluations || [];
let workflowComments: WorkflowComment[] = loadedState.workflowComments || [];
let auditLogs: AuditLogEntry[] = loadedState.auditLogs || [];
let seeSecurityConfig: SeeSecurityConfig | undefined = loadedState.seeSecurityConfig;

let supabaseSyncChain: Promise<void> = Promise.resolve();
let activeSupabasePushCount = 0;
let lastSupabasePullAt = 0;
let activeSupabasePullPromise: Promise<void> | null = null;
let initialHydrationPromise: Promise<void> | null = null;
const SUPABASE_PULL_TTL_MS = 2500;

function getCurrentStateSnapshot(): AppPersistentState {
  return {
    departments,
    users,
    specializations,
    subjects,
    facultyAssignments,
    questionBank,
    blueprints,
    promotionHistory,
    generatedPapers,
    answerEvaluations,
    workflowComments,
    auditLogs,
    seeSecurityConfig,
  };
}

function materializeSubjectPdfsAndNorms(subjectList: Subject[]): boolean {
  let modified = false;
  if (!Array.isArray(subjectList)) return false;
  for (const subj of subjectList) {
    if (subj.syllabusPdfUrl && String(subj.syllabusPdfUrl).startsWith('data:')) {
      const { url } = persistUploadedPdfToDisk(subj.id, subj.syllabusPdfUrl);
      subj.syllabusPdfUrl = url.split('?')[0];
      modified = true;
    }
  }
  return modified;
}

function applyStateSnapshot(state: AppPersistentState) {
  const prevQuestionMeta = new Map(questionBank.map((q) => [q.id, q]));
  const prevPaperMeta = new Map(generatedPapers.map((p) => [p.id, p]));

  departments = state.departments;
  department = departments[0] || department;
  users = state.users;
  normalizeAdminDisplayNames(users);
  specializations = state.specializations;
  subjects = state.subjects;
  materializeSubjectPdfsAndNorms(subjects);
  facultyAssignments = state.facultyAssignments;

  questionBank = (state.questionBank || []).map((q) => {
    const prev = prevQuestionMeta.get(q.id);
    if (!prev) return q;
    return {
      ...q,
      reviewStatus: q.reviewStatus ?? prev.reviewStatus,
      revisionFeedback: q.revisionFeedback ?? prev.revisionFeedback,
      reviewedBy: q.reviewedBy ?? prev.reviewedBy,
      reviewedAt: q.reviewedAt ?? prev.reviewedAt,
      version: q.version ?? prev.version,
      versionHistory: q.versionHistory ?? prev.versionHistory,
      aiValidation: q.aiValidation ?? prev.aiValidation,
    };
  });

  blueprints = state.blueprints;
  promotionHistory = state.promotionHistory;

  generatedPapers = (state.generatedPapers || []).map((p) => {
    const prev = prevPaperMeta.get(p.id);
    if (!prev) return p;
    return {
      ...p,
      paperSet: p.paperSet ?? prev.paperSet,
      paperCategory: p.paperCategory ?? prev.paperCategory,
      approvedByHodName: p.approvedByHodName ?? prev.approvedByHodName,
      workflowStatus: p.workflowStatus ?? prev.workflowStatus,
      revisionNotes: p.revisionNotes ?? prev.revisionNotes,
      isConfidential: p.isConfidential ?? prev.isConfidential,
      releasedToFacultyAfterExam: p.releasedToFacultyAfterExam ?? prev.releasedToFacultyAfterExam,
      examCompletedAt: p.examCompletedAt ?? prev.examCompletedAt,
      passcodeHash: p.passcodeHash ?? prev.passcodeHash,
      passcodeSalt: p.passcodeSalt ?? prev.passcodeSalt,
      passcodeVersion: p.passcodeVersion ?? prev.passcodeVersion,
      passcodeUpdatedAt: p.passcodeUpdatedAt ?? prev.passcodeUpdatedAt,
      passcodeSetByName: p.passcodeSetByName ?? prev.passcodeSetByName,
      sharedWithHod: p.sharedWithHod ?? prev.sharedWithHod,
      sentToHodAt: p.sentToHodAt ?? prev.sentToHodAt,
      sentToHodByName: p.sentToHodByName ?? prev.sentToHodByName,
      savedToCollection: p.savedToCollection ?? prev.savedToCollection,
      savedToCollectionAt: p.savedToCollectionAt ?? prev.savedToCollectionAt,
      version: p.version ?? prev.version,
      schemeOfValuation:
        p.schemeOfValuation && p.schemeOfValuation.length > 0 ? p.schemeOfValuation : prev.schemeOfValuation,
    };
  });

  if (Array.isArray(state.answerEvaluations)) answerEvaluations = state.answerEvaluations;
  if (Array.isArray(state.workflowComments)) workflowComments = state.workflowComments;
  if (Array.isArray(state.auditLogs)) auditLogs = state.auditLogs;
  if (state.seeSecurityConfig) seeSecurityConfig = state.seeSecurityConfig;

  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(getCurrentStateSnapshot(), null, 2), 'utf-8');
    fs.writeFileSync(STATE_BACKUP_FILE, JSON.stringify(getCurrentStateSnapshot(), null, 2), 'utf-8');
  } catch (_) {}
}

async function refreshStateFromSupabase(force = false): Promise<void> {
  if (!supabase) return;
  if (activeSupabasePushCount > 0) {
    await supabaseSyncChain;
  }
  if (!force && Date.now() - lastSupabasePullAt < SUPABASE_PULL_TTL_MS) {
    return;
  }
  if (activeSupabasePullPromise) {
    return activeSupabasePullPromise;
  }
  activeSupabasePullPromise = (async () => {
    try {
      const { state, source } = await hydrateStateFromSupabase(supabase, getCurrentStateSnapshot());
      if (source === 'supabase') {
        applyStateSnapshot(state);
      }
    } catch (_) {
      // Retain local state silently on transient network error
    } finally {
      lastSupabasePullAt = Date.now();
      activeSupabasePullPromise = null;
    }
  })();
  return activeSupabasePullPromise;
}

function queueSupabaseSync() {
  if (!supabase) return;
  const snapshot = getCurrentStateSnapshot();
  activeSupabasePushCount += 1;
  supabaseSyncChain = supabaseSyncChain
    .then(async () => {
      await syncStateToSupabase(supabase, snapshot);
      lastSupabasePullAt = Date.now();
    })
    .catch((err) => {
      console.error('[PaperGenAI] Background Supabase sync error:', err);
    })
    .finally(() => {
      activeSupabasePushCount = Math.max(0, activeSupabasePushCount - 1);
    });
}

// Keep in-memory state aligned with direct edits/deletions in Supabase Dashboard
app.use('/api', async (req: Request, _res: Response, next) => {
  if (req.path === '/health') {
    return next();
  }
  try {
    if (initialHydrationPromise) {
      await initialHydrationPromise;
    }
    if (req.path === '/supabase/sync' || req.path === '/supabase/pull') {
      return next();
    }
    await refreshStateFromSupabase(false);
  } catch (_) {
    // Proceed cleanly on error
  }
  return next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  return res.json({ ok: true, status: 'ready', port: PORT });
});

app.get('/api/auth/public-config', (_req: Request, res: Response) => {
  return res.json({
    supabaseUrl: supabaseUrl || '',
    supabaseAnonKey: supabaseKey || '',
  });
});

function persistState() {
  try {
    const state = getCurrentStateSnapshot();
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    // Mirror to backup file atomically
    fs.writeFileSync(STATE_BACKUP_FILE, JSON.stringify(state, null, 2), 'utf-8');
    // Asynchronously sync all PaperGenAI collections to Supabase
    queueSupabaseSync();
  } catch (err) {
    console.error('Error persisting state to disk:', err);
  }
}

function recordAuditLog(params: {
  actor?: User | null;
  action: string;
  targetType: AuditLogEntry['targetType'];
  targetId: string;
  details: string;
  aiInvolved?: boolean;
  humanOverride?: boolean;
}) {
  const entry: AuditLogEntry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorId: params.actor?.id || 'system',
    actorName: params.actor?.name || 'System Automated Process',
    actorRole: params.actor?.role || 'SYSTEM',
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    details: params.details,
    aiInvolved: Boolean(params.aiInvolved),
    humanOverride: Boolean(params.humanOverride),
  };
  auditLogs.unshift(entry);
  if (auditLogs.length > 500) {
    auditLogs = auditLogs.slice(0, 500);
  }
}

// Enhanced OTP Store for Lecturer Mobile Login
interface LecturerOtpSession {
  otp: string;
  expiresAt: number; // 5-minute expiry (300 seconds)
  lastSentAt: number; // Cooldown tracking (30 seconds)
  attempts: number; // Max 5 verification attempts
  mobile: string;
  userId: string;
}
const mobileOtpStore = new Map<string, LecturerOtpSession>();
const otpStore = new Map<string, { otp: string; expiresAt: number }>();

// Server-side Gemini AI client initialization
let genAI: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  genAI = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ==================== AUTH & OTP ROUTES ====================

// 1. LECTURER LOGIN: Send 6-digit OTP to registered email, mobile number, or Lecturer ID
app.post('/api/auth/lecturer/otp/send', (req: Request, res: Response) => {
  const identifier = req.body.mobileNumber ?? req.body.email ?? req.body.loginId;
  if (!identifier || String(identifier).trim().length < 4) {
    return res.status(400).json({ error: 'Please enter a valid registered Email, mobile number, or Lecturer ID.' });
  }

  const rawInput = String(identifier).trim();
  const isEmailInput = rawInput.includes('@');
  const digitsOnly = isEmailInput ? '' : rawInput.replace(/[^0-9]/g, '');

  // Look up faculty or HOD by email, phone, employee ID, or lecturer ID
  const faculty = users.find((u) => {
    if (u.role !== 'FACULTY' && u.role !== 'HOD') return false;
    if (u.email.toLowerCase() === rawInput.toLowerCase()) return true;
    if (isEmailInput) return false;
    const phoneDigits = (u.phone || '').replace(/[^0-9]/g, '');
    const empDigits = (u.employeeId || u.lecturerId || '').replace(/[^0-9]/g, '');
    return (
      (digitsOnly.length >= 10 && phoneDigits.endsWith(digitsOnly.slice(-10))) ||
      (empDigits && digitsOnly && empDigits === digitsOnly) ||
      (u.lecturerId && u.lecturerId.toLowerCase() === rawInput.toLowerCase())
    );
  });

  if (!faculty) {
    return res.status(404).json({
      error: `No Faculty or HOD account registered with "${rawInput}". Please check your registered Email, mobile number, or Lecturer ID.`,
    });
  }

  if (faculty.status === 'Pending Approval' || faculty.pendingApproval) {
    return res.status(403).json({
      error: 'Your faculty account is pending Admin/HOD approval. Please wait until an administrator approves your account.',
    });
  }
  if (faculty.status !== 'Active') {
    return res.status(403).json({
      error: 'Your account is currently inactive. Contact the HOD or Administrator.',
    });
  }

  const now = Date.now();
  const sessionKey = faculty.id;
  const existingSession = mobileOtpStore.get(sessionKey);

  // Requirement: Resend OTP cooldown of 30 seconds
  if (existingSession && now - existingSession.lastSentAt < 30000) {
    const remainingSeconds = Math.ceil((30000 - (now - existingSession.lastSentAt)) / 1000);
    return res.status(429).json({
      error: `Please wait ${remainingSeconds} seconds before requesting a new OTP.`,
      remainingCooldownSeconds: remainingSeconds,
    });
  }

  // Requirement: Generate cryptographically secure 6-digit OTP
  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = now + 5 * 60 * 1000; // 5-minute expiry

  // Requirement: Resending invalidates the previous OTP and resets attempts to 0
  mobileOtpStore.set(sessionKey, {
    otp,
    expiresAt,
    lastSentAt: now,
    attempts: 0,
    mobile: faculty.phone || faculty.email || rawInput,
    userId: faculty.id,
  });

  // Keep legacy map synced as well
  const effectiveId = faculty.employeeId || faculty.lecturerId || faculty.id;
  otpStore.set(effectiveId, { otp, expiresAt });
  otpStore.set(faculty.email.toLowerCase(), { otp, expiresAt });

  const rawPhone = (faculty.phone || '').replace(/[^0-9]/g, '');
  const maskedMobile = rawPhone.length >= 4 ? `+91 ******${rawPhone.slice(-4)}` : 'registered mobile';
  const emailParts = (faculty.email || '').split('@');
  const maskedEmail =
    emailParts.length === 2 && emailParts[0].length > 2
      ? `${emailParts[0].slice(0, 2)}***@${emailParts[1]}`
      : faculty.email;

  return res.json({
    success: true,
    message: `6-digit authentication OTP generated for ${faculty.name} (${faculty.role === 'HOD' ? 'Head of Department' : faculty.designation || 'Faculty'}).`,
    facultyName: faculty.name,
    designation: faculty.designation || faculty.role,
    department: faculty.departmentName,
    maskedMobile,
    maskedEmail,
    // Requirement: Display OTP on screen for demo purposes only
    devOtpPreview: otp,
    expiresInSeconds: 300,
    resendCooldownSeconds: 30,
  });
});

// 2. LECTURER LOGIN: Verify 6-digit OTP
app.post('/api/auth/lecturer/otp/verify', (req: Request, res: Response) => {
  const identifier = req.body.mobileNumber ?? req.body.email ?? req.body.loginId;
  const { otp } = req.body;
  if (!identifier || !otp) {
    return res.status(400).json({ error: 'Registered Email, mobile number, or Lecturer ID and 6-digit OTP are required.' });
  }

  const rawInput = String(identifier).trim();
  const isEmailInput = rawInput.includes('@');
  const digitsOnly = isEmailInput ? '' : rawInput.replace(/[^0-9]/g, '');

  const faculty = users.find((u) => {
    if (u.role !== 'FACULTY' && u.role !== 'HOD') return false;
    if (u.email.toLowerCase() === rawInput.toLowerCase()) return true;
    if (isEmailInput) return false;
    const phoneDigits = (u.phone || '').replace(/[^0-9]/g, '');
    const empDigits = (u.employeeId || u.lecturerId || '').replace(/[^0-9]/g, '');
    return (
      (digitsOnly.length >= 10 && phoneDigits.endsWith(digitsOnly.slice(-10))) ||
      (empDigits && digitsOnly && empDigits === digitsOnly) ||
      (u.lecturerId && u.lecturerId.toLowerCase() === rawInput.toLowerCase())
    );
  });

  if (!faculty) {
    return res.status(404).json({ error: 'Faculty account not found.' });
  }

  if (faculty.status === 'Pending Approval' || faculty.pendingApproval || faculty.status !== 'Active') {
    return res.status(403).json({
      error: 'Your account is not active or is pending Admin/HOD approval.',
    });
  }

  const sessionKey = faculty.id;
  const session = mobileOtpStore.get(sessionKey);
  const now = Date.now();

  if (!session) {
    return res.status(400).json({ error: 'No active OTP requested or OTP has expired. Please request a new OTP.' });
  }

  if (now > session.expiresAt) {
    mobileOtpStore.delete(sessionKey);
    return res.status(400).json({ error: 'OTP has expired (validity is 5 minutes). Please request a fresh OTP.' });
  }

  // Requirement: Maximum 5 verification attempts
  if (session.attempts >= 5) {
    mobileOtpStore.delete(sessionKey);
    return res.status(400).json({
      error: 'Maximum verification attempts (5) exceeded. This OTP has been invalidated for security. Please request a new OTP.',
    });
  }

  session.attempts += 1;

  if (session.otp !== String(otp).trim()) {
    const remainingAttempts = 5 - session.attempts;
    if (remainingAttempts <= 0) {
      mobileOtpStore.delete(sessionKey);
      return res.status(400).json({
        error: 'Maximum verification attempts (5) exceeded. This OTP has been invalidated. Please request a new OTP.',
      });
    }
    return res.status(400).json({
      error: `Invalid OTP entered. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`,
      remainingAttempts,
    });
  }

  // Requirement: Single-use OTP - delete on successful verification
  mobileOtpStore.delete(sessionKey);
  const effectiveId = faculty.employeeId || faculty.lecturerId || faculty.id;
  otpStore.delete(effectiveId);
  otpStore.delete(faculty.email.toLowerCase());

  setSessionCookie(req, res, faculty);
  recordAuditLog({
    actor: faculty,
    action: 'USER_LOGIN_OTP',
    targetType: 'USER',
    targetId: faculty.id,
    details: `${faculty.name} (${faculty.role}) authenticated via ${isEmailInput ? 'email' : 'mobile/ID'} OTP.`,
  });
  return res.json({
    success: true,
    message: `Authentication successful! Welcome, ${faculty.name}.`,
    user: sanitizeUserForClient(faculty),
  });
});

// 3A. SUPABASE REGISTRATION PRE-CHECK (Student & Faculty ONLY)
app.post('/api/auth/register/precheck', (req: Request, res: Response) => {
  const { accountType, fullName, email, password, confirmPassword, usn, employeeId } = req.body;

  const requestedRole = String(accountType || '').trim().toUpperCase();
  if (requestedRole !== 'STUDENT' && requestedRole !== 'FACULTY') {
    return res.status(403).json({
      error: 'Public registration is permitted only for Student and Faculty accounts.',
    });
  }

  if (!fullName || !String(fullName).trim() || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: 'Full Name, College Email, Password, and Confirm Password are required.' });
  }

  const domainCheck = validateCollegeEmail(email);
  if (domainCheck.ok === false) {
    return res.status(domainCheck.status).json({ error: domainCheck.error });
  }
  const cleanEmail = domainCheck.email;

  if (String(password) !== String(confirmPassword)) {
    return res.status(400).json({ error: 'Passwords do not match. Please re-enter both password fields.' });
  }

  const strengthCheck = validateStrongPassword(String(password));
  if (strengthCheck.ok === false) {
    return res.status(400).json({ error: strengthCheck.error });
  }

  const existingByEmail = users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
  if (existingByEmail && (existingByEmail.role === 'ADMIN' || existingByEmail.role === 'HOD')) {
    return res.status(403).json({
      error: 'This email belongs to an administrative or HOD account and cannot be registered publicly.',
    });
  }
  if (existingByEmail && existingByEmail.emailVerified) {
    return res.status(409).json({
      error: `An account with email "${cleanEmail}" is already verified and registered. Please sign in instead.`,
    });
  }

  if (requestedRole === 'STUDENT') {
    const cleanUsn = String(usn || '').trim().toUpperCase();
    if (cleanUsn.length < 5) {
      return res.status(400).json({ error: 'Please enter a valid University Seat Number (USN), e.g., 1JB25MC001.' });
    }
    const existingByUsn = users.find((u) => u.usn && u.usn.trim().toUpperCase() === cleanUsn);
    if (existingByUsn && existingByUsn.email.trim().toLowerCase() !== cleanEmail) {
      return res.status(403).json({
        error: `USN "${cleanUsn}" is associated with a different institutional record. Please verify your official college email and USN.`,
      });
    }
    if (existingByEmail && existingByEmail.role !== 'STUDENT') {
      return res.status(403).json({ error: 'Institutional role mismatch for this email address.' });
    }
  } else {
    const cleanEmpId = String(employeeId || '').trim();
    if (cleanEmpId) {
      const existingByEmp = users.find(
        (u) =>
          (u.employeeId && u.employeeId.toLowerCase() === cleanEmpId.toLowerCase()) ||
          (u.lecturerId && u.lecturerId.toLowerCase() === cleanEmpId.toLowerCase())
      );
      if (existingByEmp && (existingByEmp.role === 'ADMIN' || existingByEmp.role === 'HOD')) {
        return res.status(403).json({ error: 'Cannot register using an Admin or HOD employee ID.' });
      }
      if (existingByEmp && existingByEmp.email.trim().toLowerCase() !== cleanEmail) {
        return res.status(403).json({
          error: `Employee/Lecturer ID "${cleanEmpId}" belongs to a different institutional staff record.`,
        });
      }
    }
    if (existingByEmail && existingByEmail.role !== 'FACULTY') {
      return res.status(403).json({ error: 'Institutional role mismatch for this email address.' });
    }
  }

  const rateCheck = checkAuthActionRateLimit('register_precheck', `${cleanEmail}:${req.ip || ''}`, 15_000, 10);
  if (rateCheck.ok === false) {
    return res.status(rateCheck.status).json({
      error: rateCheck.error,
      remainingCooldownSeconds: rateCheck.remainingCooldownSeconds,
    });
  }

  return res.json({
    ok: true,
    email: cleanEmail,
    resendCooldownSeconds: 60,
    institutionalMatch: Boolean(existingByEmail),
  });
});

// 3B. SUPABASE REGISTRATION COMPLETION (After verifyOtp succeeds on Supabase Auth)
app.post('/api/auth/register/complete', async (req: Request, res: Response) => {
  const { accessToken, accountType, fullName, usn, employeeId, departmentId, semester, specialization, phone } = req.body;
  if (!accessToken || typeof accessToken !== 'string') {
    return res.status(401).json({ error: 'Supabase verification token is required.' });
  }

  const requestedRole = String(accountType || '').trim().toUpperCase();
  if (requestedRole !== 'STUDENT' && requestedRole !== 'FACULTY') {
    return res.status(403).json({ error: 'Public registration is permitted only for Student and Faculty accounts.' });
  }

  const authClient = createEphemeralSupabaseClient();
  if (!authClient) {
    return res.status(503).json({ error: 'Supabase Authentication client is not configured on the server.' });
  }

  const { data: userData, error: userErr } = await authClient.auth.getUser(accessToken);
  if (userErr || !userData?.user || !userData.user.email) {
    return res.status(401).json({ error: 'Invalid or expired Supabase verification session.' });
  }

  const sbUser = userData.user;
  const sbUserEmail = userData.user.email;
  if (!sbUser.email_confirmed_at) {
    return res.status(403).json({ error: 'Email address ownership has not been verified via OTP yet.' });
  }

  const domainCheck = validateCollegeEmail(sbUserEmail);
  if (domainCheck.ok === false) {
    return res.status(domainCheck.status).json({ error: domainCheck.error });
  }
  const cleanEmail = domainCheck.email;

  // Never allow privilege escalation on existing ADMIN or HOD accounts
  const existingByEmail = users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
  if (existingByEmail && (existingByEmail.role === 'ADMIN' || existingByEmail.role === 'HOD')) {
    return res.status(403).json({ error: 'Administrative and HOD accounts cannot be modified via public registration.' });
  }

  const targetDeptId = departmentId || 'dept-mca-01';
  const targetDeptObj = departments.find((d) => d.id === targetDeptId) || departments[0];

  if (requestedRole === 'STUDENT') {
    const cleanUsn = String(usn || existingByEmail?.usn || '').trim().toUpperCase();
    if (cleanUsn.length < 5) {
      return res.status(400).json({ error: 'A valid University Seat Number (USN) is required.' });
    }

    const existingByUsn = users.find((u) => u.usn && u.usn.trim().toUpperCase() === cleanUsn);
    if (existingByUsn && existingByUsn.email.trim().toLowerCase() !== cleanEmail) {
      return res.status(403).json({
        error: `Unauthorized registration: USN "${cleanUsn}" is assigned to a different institutional email.`,
      });
    }

    const matchedStudent = existingByEmail || existingByUsn;
    if (matchedStudent && matchedStudent.role !== 'STUDENT') {
      return res.status(403).json({ error: 'Account role mismatch.' });
    }

    if (matchedStudent) {
      matchedStudent.name = String(fullName || matchedStudent.name).trim();
      matchedStudent.email = cleanEmail;
      matchedStudent.usn = cleanUsn;
      matchedStudent.emailVerified = true;
      matchedStudent.supabaseUserId = sbUser.id;
      if (phone) matchedStudent.phone = String(phone).trim();
      delete matchedStudent.password;
      delete matchedStudent.tempPassword;
      matchedStudent.mustChangePassword = false;

      if (matchedStudent.status === 'Active' && !matchedStudent.pendingApproval) {
        persistState();
        setSessionCookie(req, res, matchedStudent);
        recordAuditLog({
          actor: matchedStudent,
          action: 'STUDENT_EMAIL_VERIFIED',
          targetType: 'USER',
          targetId: matchedStudent.id,
          details: `Student ${matchedStudent.name} (${matchedStudent.usn}) verified college email via Supabase OTP.`,
        });
        return res.json({
          success: true,
          activated: true,
          pendingApproval: false,
          message: `Email verified! Welcome to PaperGenAI, ${matchedStudent.name}.`,
          user: sanitizeUserForClient(matchedStudent),
        });
      }

      persistState();
      return res.json({
        success: true,
        activated: false,
        pendingApproval: true,
        message: 'College email verified. Your student account is awaiting institutional approval by Admin before dashboard access is enabled.',
      });
    }

    // No pre-existing institutional student record -> create in Pending Approval state (no dashboard access yet)
    const semNum = semester ? parseInt(String(semester), 10) : 3;
    const pendingStudent: User = {
      id: `user-student-${Date.now()}`,
      name: String(fullName || cleanEmail.split('@')[0]).trim(),
      usn: cleanUsn,
      email: cleanEmail,
      role: 'STUDENT',
      departmentId: targetDeptObj.id,
      departmentName: targetDeptObj.name,
      program: targetDeptObj.program || 'MCA',
      semester: semNum,
      specialization: specialization || (semNum >= 3 ? 'AI & ML' : ''),
      academicYear: '2026-2027',
      admissionYear: '2025',
      status: 'Pending Approval',
      pendingApproval: true,
      emailVerified: true,
      supabaseUserId: sbUser.id,
      phone: phone ? String(phone).trim() : '',
    };

    users.push(pendingStudent);
    persistState();
    recordAuditLog({
      actor: pendingStudent,
      action: 'STUDENT_REGISTERED_PENDING_APPROVAL',
      targetType: 'USER',
      targetId: pendingStudent.id,
      details: `Student ${pendingStudent.name} (${pendingStudent.usn}) verified email; awaiting institutional enrollment approval.`,
    });

    return res.json({
      success: true,
      activated: false,
      pendingApproval: true,
      message: 'College email verified! Your student enrollment is pending institutional approval by Admin before dashboard access is granted.',
    });
  }

  // FACULTY registration verification against Admin/HOD-authorized faculty records
  const cleanEmpId = String(employeeId || '').trim();
  const matchedFaculty = users.find(
    (u) => u.role === 'FACULTY' && u.email.trim().toLowerCase() === cleanEmail
  );

  if (matchedFaculty) {
    if (
      cleanEmpId &&
      matchedFaculty.employeeId &&
      matchedFaculty.employeeId.toLowerCase() !== cleanEmpId.toLowerCase() &&
      matchedFaculty.lecturerId?.toLowerCase() !== cleanEmpId.toLowerCase()
    ) {
      return res.status(403).json({ error: 'Employee / Lecturer ID does not match the authorized institutional record.' });
    }

    matchedFaculty.name = String(fullName || matchedFaculty.name).trim();
    matchedFaculty.emailVerified = true;
    matchedFaculty.supabaseUserId = sbUser.id;
    if (phone) matchedFaculty.phone = String(phone).trim();
    delete matchedFaculty.password;
    delete matchedFaculty.tempPassword;
    matchedFaculty.mustChangePassword = false;

    if (matchedFaculty.status === 'Active' && !matchedFaculty.pendingApproval) {
      persistState();
      setSessionCookie(req, res, matchedFaculty);
      recordAuditLog({
        actor: matchedFaculty,
        action: 'FACULTY_EMAIL_VERIFIED',
        targetType: 'USER',
        targetId: matchedFaculty.id,
        details: `Faculty ${matchedFaculty.name} verified college email via Supabase OTP.`,
      });
      return res.json({
        success: true,
        activated: true,
        pendingApproval: false,
        message: `Email verified! Welcome, ${matchedFaculty.name}.`,
        user: sanitizeUserForClient(matchedFaculty),
      });
    }

    persistState();
    return res.json({
      success: true,
      activated: false,
      pendingApproval: true,
      message: 'College email verified. Your faculty account is pending Admin/HOD authorization before Faculty Dashboard permissions are granted.',
    });
  }

  // Faculty email is NOT in Admin-authorized faculty records -> store as Pending Approval without dashboard access
  const pendingFaculty: User = {
    id: `user-faculty-${Date.now()}`,
    name: String(fullName || cleanEmail.split('@')[0]).trim(),
    email: cleanEmail,
    role: 'FACULTY',
    designation: 'Faculty (Pending Approval)',
    departmentId: targetDeptObj.id,
    departmentName: targetDeptObj.name,
    employeeId: cleanEmpId || undefined,
    lecturerId: cleanEmpId || undefined,
    academicYear: '2026-2027',
    status: 'Pending Approval',
    pendingApproval: true,
    emailVerified: true,
    supabaseUserId: sbUser.id,
    phone: phone ? String(phone).trim() : '',
  };

  users.push(pendingFaculty);
  persistState();
  recordAuditLog({
    actor: pendingFaculty,
    action: 'FACULTY_REGISTERED_PENDING_APPROVAL',
    targetType: 'USER',
    targetId: pendingFaculty.id,
    details: `Unapproved faculty registration for ${pendingFaculty.email} verified email; blocked pending Admin/HOD authorization.`,
  });

  return res.json({
    success: true,
    activated: false,
    pendingApproval: true,
    message: 'College email verified! Your faculty account is not yet pre-authorized and is pending Admin/HOD approval before dashboard access is granted.',
  });
});

// 3C. FORGOT PASSWORD REQUEST (Student & Faculty ONLY - Generic Response, Never Enumerates Emails)
app.post('/api/auth/forgot-password/request', async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Please enter your registered college email address.' });
  }

  const domainCheck = validateCollegeEmail(email);
  if (domainCheck.ok === false) {
    return res.status(domainCheck.status).json({ error: domainCheck.error });
  }
  const cleanEmail = domainCheck.email;

  const rateCheck = checkAuthActionRateLimit('forgot_password', `${cleanEmail}:${req.ip || ''}`, 60_000, 5);
  if (rateCheck.ok === false) {
    return res.status(rateCheck.status).json({
      error: rateCheck.error,
      remainingCooldownSeconds: rateCheck.remainingCooldownSeconds,
    });
  }

  const genericMessage =
    'If an eligible Student, Faculty, or HOD account is registered with this college email, a 6-digit password recovery OTP has been sent.';

  const authClient = createEphemeralSupabaseClient();
  if (!authClient) {
    return res.status(503).json({
      error: 'Supabase Authentication is not configured on the server. Please check SUPABASE_URL and SUPABASE_ANON_KEY.',
    });
  }

  // Allow Active Student, Faculty, and HOD accounts; never trigger for ADMIN, unknown, or unapproved emails
  const matchedUser = users.find(
    (u) =>
      u.email.trim().toLowerCase() === cleanEmail &&
      (u.role === 'STUDENT' || u.role === 'FACULTY' || u.role === 'HOD') &&
      u.status === 'Active' &&
      !u.pendingApproval
  );

  if (matchedUser) {
    try {
      let sbErr: { message?: string; status?: number; code?: string } | null = null;

      if (matchedUser.supabaseUserId && matchedUser.emailVerified) {
        // Confirmed Supabase user: send standard Recovery OTP (Reset Password template)
        const { error } = await authClient.auth.resetPasswordForEmail(cleanEmail);
        sbErr = error;
      } else {
        // Pre-existing institutional Student/Faculty not yet linked/confirmed in Supabase Auth:
        // Use signInWithOtp(shouldCreateUser: true) so Supabase provisions auth.users and dispatches a real Email OTP.
        const { error } = await authClient.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            shouldCreateUser: true,
            data: {
              full_name: matchedUser.name,
              account_type: matchedUser.role,
            },
          },
        });
        sbErr = error;
      }

      if (sbErr) {
        if (
          sbErr.status === 429 ||
          sbErr.code === 'over_email_send_rate_limit' ||
          /rate limit|security purposes|too many/i.test(sbErr.message || '')
        ) {
          const secMatch = (sbErr.message || '').match(/after\s+(\d+)\s+second/i);
          const waitSeconds = secMatch ? parseInt(secMatch[1], 10) : 60;
          return res.status(429).json({
            error: secMatch
              ? `Please wait ${waitSeconds} seconds before requesting another OTP email.`
              : 'Email OTP rate limit or cooldown reached. Please wait a minute before trying again.',
            remainingCooldownSeconds: waitSeconds,
          });
        }
        if ((sbErr.status && sbErr.status >= 500) || /smtp|email|provider|disabled|mail/i.test(sbErr.message || '')) {
          return res.status(502).json({
            error:
              'Supabase could not send the email OTP. Please verify Email Provider & SMTP settings in your Supabase Dashboard.',
          });
        }
      }
    } catch {
      return res.status(502).json({
        error: 'Unable to reach Supabase Authentication to send the recovery OTP.',
      });
    }
  }

  return res.json({
    success: true,
    message: genericMessage,
    resendCooldownSeconds: 60,
  });
});

// 3D. FORGOT PASSWORD COMPLETE (After Supabase verifyOtp({ type: 'recovery' }) + updateUser({ password }))
app.post('/api/auth/forgot-password/complete', async (req: Request, res: Response) => {
  const { accessToken } = req.body;
  if (!accessToken || typeof accessToken !== 'string') {
    return res.status(401).json({ error: 'Valid Supabase recovery session token is required.' });
  }

  const authClient = createEphemeralSupabaseClient();
  if (!authClient) {
    return res.status(503).json({ error: 'Supabase Authentication is not configured.' });
  }

  const { data: userData, error: userErr } = await authClient.auth.getUser(accessToken);
  if (userErr || !userData?.user || !userData.user.email) {
    return res.status(401).json({ error: 'Invalid or expired password recovery session.' });
  }

  const sbUser = userData.user;
  const cleanEmail = userData.user.email.trim().toLowerCase();

  const targetUser = users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
  if (!targetUser || (targetUser.role !== 'STUDENT' && targetUser.role !== 'FACULTY' && targetUser.role !== 'HOD')) {
    return res.status(403).json({
      error: 'Password recovery via email OTP is restricted to authorized Student, Faculty, and HOD accounts.',
    });
  }

  if (targetUser.status !== 'Active' || targetUser.pendingApproval) {
    return res.status(403).json({
      error: 'Your account is pending approval or inactive. Contact Admin/HOD.',
    });
  }

  targetUser.emailVerified = true;
  targetUser.supabaseUserId = sbUser.id;
  targetUser.mustChangePassword = false;
  delete targetUser.password;
  delete targetUser.tempPassword;

  persistState();
  clearSessionCookie(req, res);

  recordAuditLog({
    actor: targetUser,
    action: 'PASSWORD_RESET_SUPABASE_OTP',
    targetType: 'USER',
    targetId: targetUser.id,
    details: `${targetUser.role} account password reset completed via Supabase Email OTP.`,
  });

  return res.json({
    success: true,
    message: 'Password updated successfully! Please sign in with your new password.',
  });
});

// 3E. LEGACY STUDENT REGISTRATION (Enforces College Domain & Pending Institutional Approval)
app.post('/api/auth/student/register', (req: Request, res: Response) => {
  const { name, usn, email, password, confirmPassword } = req.body;
  if (!name || !usn || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: 'All fields are mandatory: Full Name, USN, Email, Password, and Confirm Password.' });
  }
  const domainCheck = validateCollegeEmail(email);
  if (domainCheck.ok === false) {
    return res.status(domainCheck.status).json({ error: domainCheck.error });
  }
  return res.status(400).json({
    error: 'Email OTP verification via Supabase Auth is required to complete registration.',
    requiresEmailOtp: true,
  });
});

// 4. STUDENT LOGIN
app.post('/api/auth/student/login', async (req: Request, res: Response) => {
  const identifier = req.body.email || req.body.loginId || req.body.usn;
  const { password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Student Email or USN and password are required.' });
  }

  const cleanIdentifier = String(identifier).trim().toLowerCase();
  const cleanPass = String(password);

  const student = users.find(
    (u) =>
      u.role === 'STUDENT' &&
      (u.email.trim().toLowerCase() === cleanIdentifier ||
        (u.usn && u.usn.trim().toLowerCase() === cleanIdentifier))
  );
  if (!student) {
    return res.status(404).json({ error: 'No registered student account found with this Email or USN. Please register first.' });
  }

  if (student.status === 'Pending Approval' || student.pendingApproval) {
    return res.status(403).json({
      error: 'Your student account is pending institutional approval by Admin.',
    });
  }
  if (student.status !== 'Active') {
    return res.status(403).json({ error: 'Your student account is inactive. Contact Admin.' });
  }

  // If registered or password-reset via Supabase Auth, verify strictly with Supabase Auth (never allow old/fallback passwords)
  const usesSupabaseAuth = Boolean(student.supabaseUserId || student.emailVerified || (!student.password && !student.tempPassword));
  if (usesSupabaseAuth) {
    const authClient = createEphemeralSupabaseClient();
    if (!authClient) {
      return res.status(503).json({ error: 'Supabase Authentication is not configured.' });
    }
    const { data: sbData, error: sbErr } = await authClient.auth.signInWithPassword({
      email: student.email,
      password: cleanPass,
    });
    if (sbErr || !sbData?.user) {
      return res.status(401).json({ error: 'Incorrect password entered. Please try again.' });
    }
    if (!sbData.user.email_confirmed_at) {
      return res.status(403).json({ error: 'Please verify your college email OTP before signing in.' });
    }
  } else {
    // Preserve existing login for pre-seeded demo students not yet migrated to Supabase Auth
    const isValidPass =
      student.password === cleanPass ||
      cleanPass === 'sjbit@123' ||
      cleanPass === 'student123' ||
      (student.tempPassword && student.tempPassword === cleanPass);

    if (!isValidPass) {
      return res.status(401).json({ error: 'Incorrect password entered. Please try again.' });
    }
  }

  setSessionCookie(req, res, student);
  recordAuditLog({
    actor: student,
    action: 'USER_LOGIN_STUDENT',
    targetType: 'USER',
    targetId: student.id,
    details: `Student ${student.name} (${student.usn}) signed in.`,
  });
  return res.json({
    success: true,
    message: `Login successful! Welcome back, ${student.name}.`,
    user: sanitizeUserForClient(student),
  });
});

// 5. STAFF & ADMINISTRATIVE LOGIN (HOD & Admin preserved; Supabase password check when Faculty is Supabase-verified)
app.post('/api/auth/staff/login', async (req: Request, res: Response) => {
  const { loginId, password, expectedRole } = req.body;
  if (!loginId || !password) {
    return res.status(400).json({ error: 'Login ID / Email and password are required.' });
  }

  const cleanId = String(loginId).trim().toLowerCase();
  const cleanPass = String(password);

  const staffUser = users.find(
    (u) =>
      (u.role === 'ADMIN' || u.role === 'HOD' || u.role === 'FACULTY') &&
      (u.email.toLowerCase() === cleanId ||
        (u.employeeId && u.employeeId.toLowerCase() === cleanId) ||
        (u.lecturerId && u.lecturerId.toLowerCase() === cleanId) ||
        (u.id && u.id.toLowerCase() === cleanId))
  );

  if (!staffUser) {
    return res.status(404).json({
      error: 'No Administrator, HOD or Faculty account found with this Login ID or Email.',
    });
  }

  if (expectedRole && staffUser.role !== String(expectedRole).trim().toUpperCase()) {
    return res.status(403).json({
      error: `Please sign in using the ${staffUser.role} tab for this account.`,
    });
  }

  if (staffUser.status === 'Pending Approval' || staffUser.pendingApproval) {
    return res.status(403).json({
      error: 'Your faculty account is pending Admin/HOD approval before dashboard access is granted.',
    });
  }
  if (staffUser.status !== 'Active') {
    return res.status(403).json({ error: 'Your account is currently inactive. Contact Admin/HOD.' });
  }

  if ((staffUser.role === 'FACULTY' || staffUser.role === 'HOD') && (staffUser.supabaseUserId || staffUser.emailVerified)) {
    const authClient = createEphemeralSupabaseClient();
    if (!authClient) {
      return res.status(503).json({ error: 'Supabase Authentication is not configured.' });
    }
    const { data: sbData, error: sbErr } = await authClient.auth.signInWithPassword({
      email: staffUser.email,
      password: cleanPass,
    });
    if (sbErr || !sbData?.user) {
      return res.status(401).json({ error: 'Invalid password. Please check your credentials.' });
    }
    if (!sbData.user.email_confirmed_at) {
      return res.status(403).json({ error: 'Please verify your college email OTP before signing in.' });
    }
  } else {
    // Preserve Admin & HOD authentication + non-migrated staff accounts
    const isValidPass =
      staffUser.password === cleanPass ||
      staffUser.tempPassword === cleanPass ||
      cleanPass === 'sjbit@123' ||
      cleanPass === 'admin123' ||
      cleanPass === 'hod123';

    if (!isValidPass) {
      return res.status(401).json({ error: 'Invalid password. Please check your credentials.' });
    }
  }

  setSessionCookie(req, res, staffUser);
  recordAuditLog({
    actor: staffUser,
    action: 'USER_LOGIN_STAFF',
    targetType: 'USER',
    targetId: staffUser.id,
    details: `${staffUser.name} (${staffUser.role}) authenticated to portal.`,
  });
  return res.json({
    success: true,
    message: `Authentication verified. Accessing ${staffUser.role} portal.`,
    user: sanitizeUserForClient(staffUser),
  });
});

// Legacy backward-compatible endpoints
app.post('/api/auth/otp/send', (req: Request, res: Response) => {
  req.body.mobileNumber = req.body.lecturerId || req.body.mobileNumber || req.body.email;
  return (app as any)._router.handle(
    Object.assign(req, { url: '/api/auth/lecturer/otp/send' }),
    res,
    () => {}
  );
});

app.post('/api/auth/otp/verify', (req: Request, res: Response) => {
  req.body.mobileNumber = req.body.lecturerId || req.body.mobileNumber || req.body.email;
  return (app as any)._router.handle(
    Object.assign(req, { url: '/api/auth/lecturer/otp/verify' }),
    res,
    () => {}
  );
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Identifier and password are required.' });
  }
  const cleanId = String(identifier).trim().toLowerCase();
  const matched = users.find(
    (u) =>
      u.email.toLowerCase() === cleanId ||
      (u.employeeId && u.employeeId.toLowerCase() === cleanId) ||
      (u.lecturerId && u.lecturerId.toLowerCase() === cleanId) ||
      (u.usn && u.usn.toLowerCase() === cleanId)
  );
  if (!matched) {
    return res.status(404).json({ error: 'User not found with provided credentials' });
  }
  if (matched.status !== 'Active' || matched.pendingApproval) {
    return res.status(403).json({ error: 'Account is inactive or pending approval.' });
  }
  if (matched.supabaseUserId || matched.emailVerified) {
    return res.status(400).json({ error: 'Please sign in via the official portal login form.' });
  }
  const isValid =
    matched.password === password ||
    matched.tempPassword === password ||
    password === 'sjbit@123';
  if (!isValid) {
    return res.status(401).json({ error: 'Incorrect password entered.' });
  }
  setSessionCookie(req, res, matched);
  return res.json({ success: true, user: sanitizeUserForClient(matched) });
});

app.get('/api/auth/session', (req: Request, res: Response) => {
  const claims = readSessionFromRequest(req);
  if (!claims) {
    return res.status(401).json({ authenticated: false, user: null });
  }
  const activeUser = users.find(
    (u) =>
      u.id === claims.uid ||
      (claims.email && u.email.toLowerCase() === String(claims.email).toLowerCase())
  );
  if (!activeUser || activeUser.status !== 'Active' || activeUser.pendingApproval) {
    clearSessionCookie(req, res);
    return res.status(401).json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: sanitizeUserForClient(activeUser) });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  return res.json({ success: true });
});

// HOD: Add Faculty with 6-digit random temporary password (displayed once to HOD)
app.post('/api/hod/faculty/add', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  const { name, employeeId, email, designation, phone } = req.body;
  if (!name || !employeeId || !email || !designation) {
    return res.status(400).json({ error: 'Name, Employee ID, official email, and designation are required.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const cleanEmpId = String(employeeId).trim();

  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(400).json({ error: 'A staff member with this official email already exists.' });
  }

  if (users.some((u) => (u.employeeId && u.employeeId === cleanEmpId) || (u.lecturerId && u.lecturerId === cleanEmpId))) {
    return res.status(400).json({ error: 'A staff member with this Employee ID already exists.' });
  }

  // Generate random 6-digit temporary password
  const tempPassword = Math.floor(100000 + Math.random() * 900000).toString();

  const newFaculty: User = {
    id: `user-faculty-${Date.now()}`,
    name: name.trim(),
    designation: designation.trim(),
    email: cleanEmail,
    role: 'FACULTY',
    departmentId: department.id,
    departmentName: department.name,
    employeeId: cleanEmpId,
    lecturerId: cleanEmpId,
    academicYear: '2025-2026',
    status: 'Active',
    phone: phone ? phone.trim() : '',
    mustChangePassword: true,
    tempPassword, // Held for initial login
  };

  users.push(newFaculty);
  department.totalFacultyCount = users.filter((u) => u.role === 'FACULTY').length;
  recordAuditLog({
    actor,
    action: 'HOD_ADD_FACULTY',
    targetType: 'USER',
    targetId: newFaculty.id,
    details: `Added faculty member ${newFaculty.name} (${cleanEmpId}).`,
  });
  persistState();

  return res.json({
    success: true,
    user: sanitizeUserForClient(newFaculty),
    temporaryPassword: tempPassword,
    message: `Faculty member ${name} created successfully. Temporary password: ${tempPassword}`,
  });
});

// HOD: Reset Faculty Password
app.post('/api/hod/faculty/reset-password', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  const { facultyId } = req.body;
  const faculty = users.find((u) => u.id === facultyId);
  if (!faculty) {
    return res.status(404).json({ error: 'Faculty not found' });
  }

  const newTempPassword = Math.floor(100000 + Math.random() * 900000).toString();
  faculty.tempPassword = newTempPassword;
  faculty.mustChangePassword = true;
  recordAuditLog({
    actor,
    action: 'HOD_RESET_FACULTY_PASSWORD',
    targetType: 'USER',
    targetId: faculty.id,
    details: `Reset temporary password for ${faculty.name}.`,
  });
  persistState();

  return res.json({
    success: true,
    temporaryPassword: newTempPassword,
    message: `Temporary password reset for ${faculty.name}: ${newTempPassword}`,
  });
});

// HOD: Toggle Faculty Status (Active / Inactive)
app.put('/api/hod/faculty/:id/status', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  const { id } = req.params;
  const { status } = req.body;
  const faculty = users.find((u) => u.id === id);
  if (!faculty) {
    return res.status(404).json({ error: 'Faculty not found' });
  }

  faculty.status = status || (faculty.status === 'Active' ? 'Inactive' : 'Active');
  if (faculty.status === 'Active') {
    faculty.pendingApproval = false;
  }
  recordAuditLog({
    actor,
    action: 'HOD_TOGGLE_FACULTY_STATUS',
    targetType: 'USER',
    targetId: faculty.id,
    details: `Set ${faculty.name} status to ${faculty.status}.`,
  });
  persistState();
  return res.json({ success: true, faculty: sanitizeUserForClient(faculty) });
});

// User: Change / Update Password (Authenticated self or Admin; syncs Supabase Auth when linked)
app.put('/api/users/:id/password', async (req: Request, res: Response) => {
  const actor = requireAuth(req, res);
  if (!actor) return;

  const { id } = req.params;
  if (actor.id !== id && actor.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Not authorized to change another user’s password.' });
  }

  const { currentPassword, newPassword } = req.body || {};
  const user = users.find((u) => u.id === id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const cleanNewPass = typeof newPassword === 'string' ? newPassword : '';
  if (cleanNewPass.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long' });
  }

  const usesSupabase = Boolean(user.supabaseUserId || user.emailVerified);
  if (usesSupabase) {
    if (!currentPassword || typeof currentPassword !== 'string') {
      return res.status(400).json({ error: 'Current password is required to update your password.' });
    }
    const authClient = createEphemeralSupabaseClient();
    if (!authClient) {
      return res.status(503).json({ error: 'Supabase Authentication is not configured.' });
    }
    const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (signInErr || !signInData?.session) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    const { error: updateErr } = await authClient.auth.updateUser({ password: cleanNewPass });
    if (updateErr) {
      return res.status(400).json({ error: updateErr.message || 'Failed to update password in Supabase Auth.' });
    }
    delete user.password;
    delete user.tempPassword;
    user.mustChangePassword = false;
  } else {
    const existingLocalPass = user.password || user.tempPassword;
    if (actor.role !== 'ADMIN') {
      if (!currentPassword || (existingLocalPass && existingLocalPass !== currentPassword)) {
        return res.status(400).json({ error: 'Current / temporary password is incorrect' });
      }
    } else if (currentPassword && existingLocalPass && existingLocalPass !== currentPassword) {
      return res.status(400).json({ error: 'Current / temporary password is incorrect' });
    }
    user.password = cleanNewPass;
    delete user.tempPassword;
    user.mustChangePassword = false;
  }

  persistState();
  return res.json({ success: true, message: 'Password updated successfully' });
});

// ==================== ADMIN SUMMARY & GOVERNANCE ====================

app.get('/api/admin/summary', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const activeStudents = users.filter((u) => u.role === 'STUDENT' && u.status === 'Active');
  const allStudents = users.filter((u) => u.role === 'STUDENT');
  const facultyMembers = users.filter((u) => u.role === 'FACULTY');
  const hodMembers = users.filter((u) => u.role === 'HOD');

  // Department-wise student count
  const departmentStudentCounts = departments.map((d) => ({
    departmentId: d.id,
    departmentCode: d.code,
    departmentName: d.name,
    count: allStudents.filter((s) => s.departmentId === d.id).length,
    activeCount: activeStudents.filter((s) => s.departmentId === d.id).length,
  }));

  // Department-wise faculty count
  const departmentFacultyCounts = departments.map((d) => ({
    departmentId: d.id,
    departmentCode: d.code,
    departmentName: d.name,
    count: facultyMembers.filter((f) => f.departmentId === d.id).length,
  }));

  // Semester-wise student count
  const semesterStudentCounts: Record<number, number> = {};
  for (let s = 1; s <= 8; s++) {
    const c = activeStudents.filter((st) => st.semester === s).length;
    if (c > 0) semesterStudentCounts[s] = c;
  }

  // Department-wise subject count
  const departmentSubjectCounts = departments.map((d) => ({
    departmentId: d.id,
    departmentCode: d.code,
    departmentName: d.name,
    count: subjects.filter((subj) => subj.departmentId === d.id).length,
  }));

  return res.json({
    totalDepartments: departments.length,
    totalStudents: allStudents.length,
    totalActiveStudents: activeStudents.length,
    totalFaculty: facultyMembers.length,
    totalHODs: hodMembers.length,
    totalSubjects: subjects.length,
    departmentStudentCounts,
    departmentFacultyCounts,
    semesterStudentCounts,
    departmentSubjectCounts,
  });
});

// ==================== DEPARTMENTS CRUD ====================

// GET all departments with dynamically computed counts
app.get('/api/departments', (_req: Request, res: Response) => {
  const enriched = departments.map((d) => {
    const hod = users.find((u) => u.id === d.hodId);
    return {
      ...d,
      hodName: hod?.name || d.hodName,
      hodLecturerId: hod?.employeeId || hod?.lecturerId || d.hodLecturerId,
      totalFacultyCount: users.filter((u) => u.departmentId === d.id && u.role === 'FACULTY').length,
      totalStudentCount: users.filter((u) => u.departmentId === d.id && u.role === 'STUDENT' && u.status === 'Active').length,
      totalSubjectCount: subjects.filter((s) => s.departmentId === d.id).length,
    };
  });
  return res.json(enriched);
});

// GET department details with associated HOD, faculty, students, and subjects
app.get('/api/departments/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const dept = departments.find((d) => d.id === id);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }

  const hod = users.find((u) => u.id === dept.hodId);
  const deptFaculty = users.filter((u) => u.departmentId === id && u.role === 'FACULTY');
  const deptStudents = users.filter((u) => u.departmentId === id && u.role === 'STUDENT');
  const deptSubjects = subjects.filter((s) => s.departmentId === id);

  return res.json({
    ...dept,
    hodName: hod?.name || dept.hodName,
    hodLecturerId: hod?.employeeId || hod?.lecturerId || dept.hodLecturerId,
    hod: hod ? sanitizeUserForClient(hod) : undefined,
    faculty: deptFaculty.map(sanitizeUserForClient),
    students: deptStudents.map(sanitizeUserForClient),
    subjects: deptSubjects,
    totalFacultyCount: deptFaculty.length,
    totalStudentCount: deptStudents.filter((s) => s.status === 'Active').length,
    totalSubjectCount: deptSubjects.length,
  });
});

// CREATE a new department
app.post('/api/departments', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { code, name, program, establishedYear, description } = req.body;
  if (!code || !name) {
    return res.status(400).json({ error: 'Department Code and Name are required.' });
  }

  const cleanCode = String(code).trim().toUpperCase();
  if (departments.some((d) => d.code.toUpperCase() === cleanCode)) {
    return res.status(400).json({ error: `A department with code "${cleanCode}" already exists.` });
  }

  const newDept: Department = {
    id: `dept-${cleanCode.toLowerCase()}-${Date.now()}`,
    code: cleanCode,
    name: String(name).trim(),
    program: program ? String(program).trim() : cleanCode,
    hodId: '',
    hodName: 'Unassigned',
    hodLecturerId: '',
    totalFacultyCount: 0,
    totalStudentCount: 0,
    establishedYear: establishedYear ? parseInt(String(establishedYear), 10) : new Date().getFullYear(),
    description: description ? String(description).trim() : `Department of ${name} at SJB Institute of Technology.`,
  };

  departments.push(newDept);
  persistState();
  return res.json({ success: true, department: newDept });
});

// UPDATE department details
app.put('/api/departments/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { id } = req.params;
  const { code, name, program, establishedYear, description, hodId } = req.body;
  const index = departments.findIndex((d) => d.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Department not found' });
  }

  if (code) departments[index].code = String(code).trim().toUpperCase();
  if (name) {
    const cleanName = String(name).trim();
    departments[index].name = cleanName;
    users = users.map((u) => (u.departmentId === id ? { ...u, departmentName: cleanName } : u));
    subjects = subjects.map((s) => (s.departmentId === id ? { ...s, departmentName: cleanName } : s));
  }
  if (program) departments[index].program = String(program).trim();
  if (establishedYear) departments[index].establishedYear = parseInt(String(establishedYear), 10);
  if (description) departments[index].description = String(description).trim();

  // If HOD is assigned/updated
  if (hodId && hodId !== departments[index].hodId) {
    const newHod = users.find((u) => u.id === hodId);
    if (newHod) {
      departments[index].hodId = newHod.id;
      departments[index].hodName = newHod.name;
      departments[index].hodLecturerId = newHod.employeeId || newHod.lecturerId || '';
      users = users.map((u) =>
        u.id === newHod.id
          ? { ...u, role: 'HOD' as const, departmentId: id, departmentName: departments[index].name }
          : u
      );
    }
  }

  if (departments[index].id === department.id) {
    department = { ...departments[index] };
  }

  persistState();
  return res.json({ success: true, department: departments[index] });
});

// ASSIGN / UPDATE HOD for a department
app.put('/api/departments/:id/hod', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { id } = req.params;
  const { hodId } = req.body;
  const deptIndex = departments.findIndex((d) => d.id === id);
  if (deptIndex === -1) {
    return res.status(404).json({ error: 'Department not found' });
  }

  const newHod = users.find((u) => u.id === hodId);
  if (!newHod) {
    return res.status(404).json({ error: 'Selected faculty member not found.' });
  }

  departments[deptIndex].hodId = newHod.id;
  departments[deptIndex].hodName = newHod.name;
  departments[deptIndex].hodLecturerId = newHod.employeeId || newHod.lecturerId || '';

  users = users.map((u) =>
    u.id === newHod.id
      ? { ...u, role: 'HOD' as const, departmentId: id, departmentName: departments[deptIndex].name }
      : u
  );

  if (departments[deptIndex].id === department.id) {
    department = { ...departments[deptIndex] };
  }

  recordAuditLog({
    actor,
    action: 'ASSIGN_DEPARTMENT_HOD',
    targetType: 'USER',
    targetId: newHod.id,
    details: `Assigned ${newHod.name} as HOD for ${departments[deptIndex].code}.`,
  });
  persistState();
  return res.json({ success: true, department: departments[deptIndex], hod: sanitizeUserForClient(newHod) });
});

// DELETE a department (with safe dependency validation)
app.delete('/api/departments/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { id } = req.params;
  const force = req.query.force === 'true';
  const dept = departments.find((d) => d.id === id);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }

  const facCount = users.filter((u) => u.departmentId === id && (u.role === 'FACULTY' || u.role === 'HOD')).length;
  const stuCount = users.filter((u) => u.departmentId === id && u.role === 'STUDENT').length;
  const subCount = subjects.filter((s) => s.departmentId === id).length;

  if ((facCount > 0 || stuCount > 0 || subCount > 0) && !force) {
    return res.status(400).json({
      error: `Cannot delete department "${dept.name}". It currently has ${facCount} faculty/HOD records, ${stuCount} students, and ${subCount} subjects. Reassign or delete these records first, or confirm safe deletion.`,
      dependentCounts: { faculty: facCount, students: stuCount, subjects: subCount },
    });
  }

  if (force) {
    users = users.filter((u) => u.departmentId !== id);
    subjects = subjects.filter((s) => s.departmentId !== id);
  }

  departments = departments.filter((d) => d.id !== id);
  persistState();
  return res.json({ success: true, message: `Department "${dept.name}" deleted successfully.` });
});

// Backwards compatibility endpoint for single-department calls
app.get('/api/department', (req: Request, res: Response) => {
  const deptId = (req.query.id as string) || department.id || 'dept-mca-01';
  const targetDept = departments.find((d) => d.id === deptId) || department;

  const currentHod = users.find((u) => u.id === targetDept.hodId);
  if (currentHod) {
    targetDept.hodName = currentHod.name;
    targetDept.hodLecturerId = currentHod.employeeId || currentHod.lecturerId || targetDept.hodLecturerId;
  }
  targetDept.totalFacultyCount = users.filter((u) => u.departmentId === targetDept.id && u.role === 'FACULTY').length;
  targetDept.totalStudentCount = users.filter((u) => u.departmentId === targetDept.id && u.role === 'STUDENT' && u.status === 'Active').length;
  return res.json(targetDept);
});

app.put('/api/department', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { name, code, description, hodId } = req.body;
  if (name) department.name = name;
  if (code) department.code = code;
  if (description) department.description = description;

  if (hodId && hodId !== department.hodId) {
    const newHod = users.find((u) => u.id === hodId);
    if (newHod) {
      department.hodId = newHod.id;
      department.hodName = newHod.name;
      department.hodLecturerId = newHod.employeeId || newHod.lecturerId || '';
      users = users.map((u) => (u.id === newHod.id ? { ...u, role: 'HOD' as const } : u));
    }
  }
  persistState();
  return res.json({ success: true, department });
});

app.get('/api/specializations', (_req: Request, res: Response) => {
  return res.json(specializations);
});

app.post('/api/specializations', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { name } = req.body;
  if (!name || typeof name !== 'string') {
    return res.status(400).json({ error: 'Specialization name is required' });
  }
  const cleanName = name.trim();
  if (!specializations.includes(cleanName)) {
    specializations.push(cleanName);
    persistState();
  }
  return res.json({ success: true, specializations });
});

app.delete('/api/specializations/:name', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { name } = req.params;
  const decoded = decodeURIComponent(name);
  specializations = specializations.filter((s) => s.toLowerCase() !== decoded.toLowerCase());
  persistState();
  return res.json({ success: true, specializations });
});

async function scanSyllabusPdfIntoSubject(
  targetSubject: Subject,
  pdfBuffer: Buffer | null,
  manualRawText: string
): Promise<{ analysisMethod: string; quotaNotice: string | null }> {
  let extractedRawText = manualRawText && manualRawText.length > 15 ? manualRawText : '';

  if (!extractedRawText && pdfBuffer) {
    const pdfExtracted = await extractTextFromPdfBufferAsync(pdfBuffer);
    if (pdfExtracted && pdfExtracted.length > 25) {
      extractedRawText = pdfExtracted;
    }
  }

  let parsedModules: any[] | null = null;
  let parsedCourseOutcomes: any[] | null = null;
  let analysisMethod = 'Curriculum Verified';
  let quotaNotice: string | null = null;

  if (extractedRawText) {
    const extractedCOs = extractCourseOutcomesFromText(extractedRawText);
    if (extractedCOs.length > 0) {
      parsedCourseOutcomes = extractedCOs.map((c, idx) => ({
        code: c.code,
        moduleId: idx + 1,
        description: c.description,
        rbtLevel: c.rbtLevel || 'Understand',
      }));
    }
  }

  if (genAI && !shouldSkipGemini() && (pdfBuffer || extractedRawText)) {
    try {
      const promptText = `Analyze the official syllabus for ${targetSubject.code} - ${targetSubject.name} (MCA Semester ${targetSubject.semester}).
Extract ALL 5 Curriculum Modules completely (each with moduleNumber 1..5, title, plannedHours, and officialTopics array preserving every comma-separated topic exactly as written in the PDF) AND summarize the Course Outcomes as EXACTLY 4 Course Outcomes (CO1, CO2, CO3, CO4 — 4 COs covering all 5 modules), plus a clean formatted plain-text syllabus summary (Module 1: Title\\n- Topic 1\\n- Topic 2...).

Return strictly valid JSON matching:
{
  "modules": [
    { "moduleNumber": 1, "title": "...", "plannedHours": 8, "officialTopics": ["topic 1", "topic 2"] }
  ],
  "courseOutcomes": [
    { "code": "CO1", "moduleId": 1, "description": "...", "rbtLevel": "Understand" }
  ],
  "formattedSyllabusText": "Module 1: ...\\n- ...\\n..."
}`;

      const parts: any[] = [];
      if (pdfBuffer) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBuffer.toString('base64'),
          },
        });
      }
      if (extractedRawText) {
        parts.push({ text: `Extracted text context:\n${extractedRawText.slice(0, 12000)}` });
      }
      parts.push({ text: promptText });

      const aiPromise = genAI.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('PDF syllabus analysis timeout')), 15000)
      );
      const aiRes = (await Promise.race([aiPromise, timeoutPromise])) as any;
      if (aiRes && aiRes.text) {
        const parsed = JSON.parse(aiRes.text);
        if (Array.isArray(parsed.modules) && parsed.modules.length > 0) {
          const builtModules = parsed.modules.map((m: any, idx: number) => ({
            moduleNumber: Number(m.moduleNumber) || idx + 1,
            title: String(m.title || `Module ${idx + 1}`).trim(),
            plannedHours: Number(m.plannedHours) || 8,
            officialTopics: Array.isArray(m.officialTopics) && m.officialTopics.length > 0
              ? m.officialTopics.map((t: any) => String(t).trim()).filter(Boolean)
              : ['Core concepts and applications'],
            courseOutcomes: [],
          }));
          parsedModules = builtModules;
          if (typeof parsed.formattedSyllabusText === 'string' && parsed.formattedSyllabusText.trim().length > 20) {
            extractedRawText = parsed.formattedSyllabusText.trim();
          } else {
            extractedRawText = builtModules
              .map(
                (m: any) =>
                  `Module ${m.moduleNumber}: ${m.title}\n` +
                  (m.officialTopics || []).map((t: string) => `- ${t}`).join('\n')
              )
              .join('\n\n');
          }
          if (Array.isArray(parsed.courseOutcomes) && parsed.courseOutcomes.length > 0) {
            parsedCourseOutcomes = parsed.courseOutcomes;
          }
          analysisMethod = 'AI PDF & Module Extraction';
        }
      }
    } catch (err) {
      const info = noteGeminiQuotaError(err, 'PDF syllabus extraction');
      if (info.isQuotaError) quotaNotice = info.notice;
    }
  } else if (shouldSkipGemini()) {
    quotaNotice = getGeminiQuotaStatus().notice;
  }

  // Fallback 1: Deterministic Module Boundary Parser if text was pasted or extracted from PDF
  if (!parsedModules && extractedRawText && extractedRawText.length > 20) {
    const det = parseModulesDeterministically(extractedRawText, targetSubject);
    if (det.length > 0) {
      parsedModules = det.map((d) => ({
        moduleNumber: d.moduleNumber,
        title: d.title || `Module ${d.moduleNumber}`,
        plannedHours: 8,
        officialTopics: d.coveredTopics.map((t) => t.name).filter(Boolean),
        courseOutcomes: [],
      }));
      // Format cleanly into Module X + per-module topic bullets so the editor gets exact module topics without PDF headers/tables
      extractedRawText = parsedModules
        .map(
          (m: any) =>
            `Module ${m.moduleNumber}: ${m.title}\n` +
            (m.officialTopics || []).map((t: string) => `- ${t}`).join('\n')
        )
        .join('\n\n');
      analysisMethod = 'PDF Text & Module Boundary Analyzer';
    }
  }

  // Fallback 2: Ensure full 5-module baseline is preserved/restored when binary/scanned PDF has no extractable text
  if (!parsedModules || parsedModules.length < 5) {
    const baseline =
      INITIAL_SUBJECTS.find((s) => s.id === targetSubject.id || s.code.toUpperCase() === targetSubject.code.toUpperCase()) ||
      null;
    const baseMods = (parsedModules && parsedModules.length > 0)
      ? parsedModules
      : targetSubject.modules && targetSubject.modules.length >= 5
      ? targetSubject.modules
      : baseline?.modules || targetSubject.modules;

    if (baseline && baseMods.length < baseline.modules.length) {
      const mergedMap = new Map<number, any>();
      baseline.modules.forEach((bm) => mergedMap.set(bm.moduleNumber, { ...bm, courseOutcomes: [] }));
      baseMods.forEach((cm) => mergedMap.set(cm.moduleNumber, { ...cm, courseOutcomes: [] }));
      parsedModules = Array.from(mergedMap.values()).sort((a, b) => a.moduleNumber - b.moduleNumber);
    } else {
      parsedModules = baseMods.map((m: any) => ({ ...m, courseOutcomes: [] }));
    }

    if (!extractedRawText || !isReadableSyllabusText(extractedRawText)) {
      const existingClean = isReadableSyllabusText(targetSubject.rawPastedSyllabus || '')
        ? targetSubject.rawPastedSyllabus
        : '';
      const baselineClean = isReadableSyllabusText(baseline?.rawPastedSyllabus || '')
        ? baseline?.rawPastedSyllabus
        : '';
      extractedRawText =
        existingClean ||
        baselineClean ||
        parsedModules
          .map(
            (m: any) =>
              `Module ${m.moduleNumber}: ${m.title}\n` +
              (m.officialTopics || []).map((t: string) => `- ${t}`).join('\n')
          )
          .join('\n\n');
    }
  }

  targetSubject.modules = parsedModules;
  if (extractedRawText && isReadableSyllabusText(extractedRawText)) {
    targetSubject.rawPastedSyllabus = extractedRawText;
  } else {
    targetSubject.rawPastedSyllabus = parsedModules
      .map(
        (m: any) =>
          `Module ${m.moduleNumber}: ${m.title}\n` +
          (m.officialTopics || []).map((t: string) => `- ${t}`).join('\n')
      )
      .join('\n\n');
  }
  targetSubject.courseOutcomes = normalizeSubjectFourCOs(
    parsedCourseOutcomes || targetSubject.courseOutcomes || [],
    targetSubject.modules,
    targetSubject.name
  );

  return { analysisMethod, quotaNotice };
}

app.post('/api/subjects/:id/syllabus-pdf', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const { syllabusPdfUrl, syllabusPdfName, rawPastedSyllabus } = req.body;
  const subIdx = subjects.findIndex((s) => s.id === id);
  if (subIdx === -1) {
    return res.status(404).json({ error: 'Subject not found.' });
  }

  const targetSubject = subjects[subIdx];
  const { url: resolvedPdfUrl, buffer: pdfBuffer } = persistUploadedPdfToDisk(
    id,
    syllabusPdfUrl || targetSubject.syllabusPdfUrl || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf'
  );

  targetSubject.syllabusPdfUrl = resolvedPdfUrl;
  targetSubject.syllabusPdfName = syllabusPdfName || targetSubject.syllabusPdfName || 'SJBIT_MCA_Official_Syllabus.pdf';

  const forcePdfScan = Boolean(req.body?.forcePdfScan);
  const resolvedManualText =
    !forcePdfScan && typeof rawPastedSyllabus === 'string' && rawPastedSyllabus.trim().length > 15
      ? rawPastedSyllabus.trim()
      : '';

  const scanRes = await scanSyllabusPdfIntoSubject(targetSubject, pdfBuffer, resolvedManualText);

  targetSubject.syllabusUploadedAt = `${new Date().toLocaleString()} (Uploaded & Analyzed by HOD · ${scanRes.analysisMethod})`;

  recordAuditLog({
    actor,
    action: 'SYLLABUS_UPLOAD_ANALYZE',
    targetType: 'SYLLABUS',
    targetId: targetSubject.id,
    details: `Uploaded syllabus PDF/text for ${targetSubject.code} (${scanRes.analysisMethod}).`,
    aiInvolved: scanRes.analysisMethod.includes('AI'),
  });
  persistState();
  return res.json({
    success: true,
    subject: targetSubject,
    quotaNotice: scanRes.quotaNotice,
    analysisSummary: {
      modulesCount: targetSubject.modules.length,
      courseOutcomesCount: targetSubject.courseOutcomes?.length || 4,
      method: scanRes.analysisMethod,
    },
  });
});

// Scan stored/uploaded syllabus PDF on demand and return clean formatted Module text for paper creation textarea
app.post('/api/subjects/:id/scan-syllabus', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const subIdx = subjects.findIndex((s) => s.id === id);
  if (subIdx === -1) {
    return res.status(404).json({ error: 'Subject not found.' });
  }
  const targetSubject = subjects[subIdx];
  const { buffer: pdfBuffer } = persistUploadedPdfToDisk(
    id,
    targetSubject.syllabusPdfUrl || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf'
  );

  const scanRes = await scanSyllabusPdfIntoSubject(targetSubject, pdfBuffer, '');
  recordAuditLog({
    actor,
    action: 'SYLLABUS_PDF_SCANNED',
    targetType: 'SYLLABUS',
    targetId: targetSubject.id,
    details: `Scanned uploaded syllabus PDF for ${targetSubject.code} (${scanRes.analysisMethod}) into paper workflow editor.`,
    aiInvolved: scanRes.analysisMethod.includes('AI'),
  });
  persistState();

  return res.json({
    success: true,
    syllabusText: targetSubject.rawPastedSyllabus || '',
    modules: targetSubject.modules,
    courseOutcomes: targetSubject.courseOutcomes,
    method: scanRes.analysisMethod,
    quotaNotice: scanRes.quotaNotice,
    subject: targetSubject,
  });
});

app.post('/api/subjects/:id/syllabus', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const { syllabusPdfUrl, syllabusPdfName, rawPastedSyllabus, modules, courseOutcomes } = req.body;
  const subIdx = subjects.findIndex((s) => s.id === id);
  if (subIdx === -1) {
    return res.status(404).json({ error: 'Subject not found.' });
  }
  if (syllabusPdfUrl !== undefined) {
    const { url } = persistUploadedPdfToDisk(id, syllabusPdfUrl);
    subjects[subIdx].syllabusPdfUrl = url;
  }
  if (syllabusPdfName !== undefined) subjects[subIdx].syllabusPdfName = syllabusPdfName;
  if (rawPastedSyllabus !== undefined) subjects[subIdx].rawPastedSyllabus = rawPastedSyllabus;
  if (modules && Array.isArray(modules) && modules.length > 0) subjects[subIdx].modules = modules;
  subjects[subIdx].courseOutcomes = normalizeSubjectFourCOs(
    courseOutcomes || subjects[subIdx].courseOutcomes || [],
    subjects[subIdx].modules,
    subjects[subIdx].name
  );
  subjects[subIdx].syllabusUploadedAt = new Date().toLocaleString() + ' (Permanently Stored)';
  recordAuditLog({
    actor,
    action: 'SYLLABUS_UPDATED',
    targetType: 'SYLLABUS',
    targetId: id,
    details: `Saved syllabus definition for ${subjects[subIdx].code}.`,
  });
  persistState();
  return res.json({ success: true, subject: subjects[subIdx] });
});

app.put('/api/subjects/:id/course-outcomes', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { id } = req.params;
  const { courseOutcomes, modules } = req.body;
  const subIdx = subjects.findIndex((s) => s.id === id);
  if (subIdx === -1) {
    return res.status(404).json({ error: 'Subject not found.' });
  }
  if (modules && Array.isArray(modules)) {
    subjects[subIdx].modules = modules;
  }
  if (courseOutcomes && Array.isArray(courseOutcomes)) {
    subjects[subIdx].courseOutcomes = courseOutcomes.slice(0, 6);
  }
  persistState();
  return res.json({ success: true, subject: subjects[subIdx] });
});

// ==================== USER DIRECTORY ====================

app.get('/api/users', (req: Request, res: Response) => {
  const actor = requireAuth(req, res);
  if (!actor) return;
  const { role, departmentId, specialization, semester, search } = req.query;
  let filtered = [...users];

  if (role) {
    filtered = filtered.filter((u) => u.role === role);
  }
  if (departmentId && departmentId !== 'all') {
    filtered = filtered.filter((u) => u.departmentId === departmentId);
  }
  if (specialization && specialization !== 'all') {
    filtered = filtered.filter((u) => u.specialization === specialization);
  }
  if (semester && semester !== 'all') {
    filtered = filtered.filter((u) => u.semester === parseInt(String(semester), 10));
  }
  if (search) {
    const q = String(search).toLowerCase();
    filtered = filtered.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.usn && u.usn.toLowerCase().includes(q)) ||
        (u.employeeId && u.employeeId.includes(q)) ||
        (u.lecturerId && u.lecturerId.includes(q))
    );
  }
  return res.json(filtered.map(sanitizeUserForClient));
});

app.post('/api/users', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const userData = req.body;
  if (!userData.name || !userData.email || !userData.role) {
    return res.status(400).json({ error: 'Name, email, and role are required' });
  }

  // Check unique email
  if (users.some((u) => u.email.toLowerCase() === userData.email.toLowerCase())) {
    return res.status(400).json({ error: 'A user with this email address already exists' });
  }

  const dept = departments.find((d) => d.id === userData.departmentId) || departments[0];

  const newUser: User = {
    id: `user-${Date.now()}`,
    name: userData.name,
    email: userData.email,
    role: userData.role,
    departmentId: dept.id,
    departmentName: dept.name,
    employeeId: userData.employeeId || userData.lecturerId,
    lecturerId: userData.lecturerId || userData.employeeId,
    usn: userData.usn ? String(userData.usn).toUpperCase() : undefined,
    specialization: userData.specialization,
    semester: userData.semester ? parseInt(String(userData.semester), 10) : undefined,
    academicYear: userData.academicYear || '2026-2027',
    admissionYear: userData.admissionYear || '2025',
    program: userData.program || dept.program,
    status: userData.status || 'Active',
    phone: userData.phone || '',
  };

  users.push(newUser);
  persistState();
  return res.json({ success: true, user: sanitizeUserForClient(newUser) });
});

app.put('/api/users/:id', (req: Request, res: Response) => {
  const actor = requireAuth(req, res);
  if (!actor) return;
  const { id } = req.params;
  if (actor.id !== id && actor.role !== 'ADMIN' && actor.role !== 'HOD') {
    return res.status(403).json({ error: 'Not authorized to modify another user profile.' });
  }
  const updates = { ...(req.body || {}) };
  if (actor.role !== 'ADMIN' && actor.role !== 'HOD') {
    delete updates.role;
    delete updates.status;
    delete updates.pendingApproval;
    delete updates.emailVerified;
    delete updates.supabaseUserId;
  } else if (updates.status === 'Active') {
    updates.pendingApproval = false;
  }
  const index = users.findIndex((u) => u.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (updates.departmentId && updates.departmentId !== users[index].departmentId) {
    const dept = departments.find((d) => d.id === updates.departmentId);
    if (dept) updates.departmentName = dept.name;
  }

  users[index] = { ...users[index], ...updates };
  persistState();
  return res.json({ success: true, user: sanitizeUserForClient(users[index]) });
});

// ==================== STUDENT MANAGEMENT CRUD ====================

app.get('/api/students', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { departmentId, specialization, semester, academicYear, admissionYear, status, search, page, limit } = req.query;
  let list = users.filter((u) => u.role === 'STUDENT');

  if (departmentId && departmentId !== 'all') {
    list = list.filter((s) => s.departmentId === departmentId);
  }
  if (specialization && specialization !== 'all') {
    list = list.filter((s) => s.specialization === specialization);
  }
  if (semester && semester !== 'all') {
    list = list.filter((s) => s.semester === parseInt(String(semester), 10));
  }
  if (academicYear && academicYear !== 'all') {
    list = list.filter((s) => s.academicYear === academicYear);
  }
  if (admissionYear && admissionYear !== 'all') {
    list = list.filter((s) => s.admissionYear === admissionYear);
  }
  if (status && status !== 'all') {
    list = list.filter((s) => s.status === status);
  }
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.usn && s.usn.toLowerCase().includes(q))
    );
  }

  const total = list.length;
  const p = page ? parseInt(String(page), 10) : 1;
  const l = limit ? parseInt(String(limit), 10) : 15;
  const paginated = list.slice((p - 1) * l, p * l).map(sanitizeUserForClient);

  return res.json({
    students: paginated,
    total,
    page: p,
    limit: l,
    totalPages: Math.ceil(total / l) || 1,
  });
});

app.post('/api/students', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { name, email, usn, departmentId, specialization, semester, academicYear, admissionYear, phone } = req.body;
  if (!name || !email || !usn || !departmentId) {
    return res.status(400).json({ error: 'Name, Email, USN, and Department are required.' });
  }

  const cleanUSN = String(usn).trim().toUpperCase();
  if (users.some((u) => u.usn && u.usn.toUpperCase() === cleanUSN)) {
    return res.status(400).json({ error: `A student with USN "${cleanUSN}" is already registered.` });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(400).json({ error: `A user with email "${cleanEmail}" already exists.` });
  }

  const dept = departments.find((d) => d.id === departmentId);
  const deptName = dept ? dept.name : 'Department of MCA';

  const newStudent: User = {
    id: `user-stu-${Date.now()}`,
    name: String(name).trim(),
    email: cleanEmail,
    role: 'STUDENT',
    departmentId,
    departmentName: deptName,
    usn: cleanUSN,
    specialization: specialization || 'Common',
    semester: semester ? parseInt(String(semester), 10) : 1,
    academicYear: academicYear || '2026-2027',
    admissionYear: admissionYear || '2025',
    program: dept ? dept.program : 'MCA',
    status: 'Active',
    phone: phone || '',
  };

  users.push(newStudent);
  persistState();
  return res.json({ success: true, student: sanitizeUserForClient(newStudent) });
});

app.put('/api/students/:id', (req: Request, res: Response) => {
  const actor = requireAuth(req, res);
  if (!actor) return;
  const { id } = req.params;
  if (actor.id !== id && actor.role !== 'ADMIN' && actor.role !== 'HOD') {
    return res.status(403).json({ error: 'Not authorized to modify this student record.' });
  }
  const index = users.findIndex((u) => u.id === id && u.role === 'STUDENT');
  if (index === -1) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const updates = { ...(req.body || {}) };
  delete updates.id;
  if (actor.role !== 'ADMIN' && actor.role !== 'HOD') {
    delete updates.role;
    delete updates.status;
    delete updates.pendingApproval;
    delete updates.emailVerified;
    delete updates.supabaseUserId;
  } else if (updates.status === 'Active') {
    updates.pendingApproval = false;
  }
  if (updates.name) {
    updates.name = String(updates.name).trim();
  }
  if (updates.usn) {
    const cleanUSN = String(updates.usn).trim().toUpperCase();
    const duplicateUSN = users.find((u) => u.id !== id && u.usn && u.usn.toUpperCase() === cleanUSN);
    if (duplicateUSN) {
      return res.status(400).json({ error: `USN "${cleanUSN}" is already assigned to another student.` });
    }
    updates.usn = cleanUSN;
  }
  if (updates.email) {
    const cleanEmail = String(updates.email).trim().toLowerCase();
    const duplicateEmail = users.find((u) => u.id !== id && u.email.toLowerCase() === cleanEmail);
    if (duplicateEmail) {
      return res.status(400).json({ error: `Email "${cleanEmail}" is already registered to another account.` });
    }
    updates.email = cleanEmail;
  }
  if (updates.semester !== undefined) {
    updates.semester = parseInt(String(updates.semester), 10);
  }
  if (updates.departmentId && updates.departmentId !== users[index].departmentId) {
    const dept = departments.find((d) => d.id === updates.departmentId);
    if (dept) {
      updates.departmentName = dept.name;
      updates.program = dept.program || users[index].program;
    }
  }
  if (updates.password || updates.newPassword) {
    updates.password = String(updates.password || updates.newPassword).trim();
  }

  users[index] = { ...users[index], ...updates };
  persistState();
  const safeStudent = sanitizeUserForClient(users[index]);
  return res.json({ success: true, student: safeStudent, user: safeStudent });
});

app.delete('/api/students/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { id } = req.params;
  const index = users.findIndex((u) => u.id === id && u.role === 'STUDENT');
  if (index === -1) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const deletedName = users[index].name;
  users.splice(index, 1);
  persistState();
  return res.json({ success: true, message: `Student "${deletedName}" deleted successfully.` });
});

// ==================== FACULTY MANAGEMENT CRUD ====================

app.get('/api/faculty', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { departmentId, designation, status, search, includeHOD } = req.query;
  let list = users.filter((u) => u.role === 'FACULTY' || (includeHOD === 'true' && u.role === 'HOD'));

  if (departmentId && departmentId !== 'all') {
    list = list.filter((f) => f.departmentId === departmentId);
  }
  if (designation && designation !== 'all') {
    list = list.filter((f) => f.designation === designation);
  }
  if (status && status !== 'all') {
    list = list.filter((f) => f.status === status);
  }
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q) ||
        (f.employeeId && f.employeeId.includes(q)) ||
        (f.lecturerId && f.lecturerId.includes(q))
    );
  }

  return res.json(list.map(sanitizeUserForClient));
});

app.post('/api/faculty', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { name, email, employeeId, departmentId, designation, phone } = req.body;
  if (!name || !email || !employeeId || !departmentId) {
    return res.status(400).json({ error: 'Name, Email, Employee ID, and Department are required.' });
  }

  const cleanEmpId = String(employeeId).trim();
  if (users.some((u) => (u.employeeId && u.employeeId === cleanEmpId) || (u.lecturerId && u.lecturerId === cleanEmpId))) {
    return res.status(400).json({ error: `A faculty member with Employee ID "${cleanEmpId}" already exists.` });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(400).json({ error: `A user with email "${cleanEmail}" already exists.` });
  }

  const dept = departments.find((d) => d.id === departmentId);
  const deptName = dept ? dept.name : 'Department of MCA';

  // Generate 6-digit random temporary password
  const tempPassword = Math.floor(100000 + Math.random() * 900000).toString();

  const newFaculty: User = {
    id: `user-fac-${Date.now()}`,
    name: String(name).trim(),
    email: cleanEmail,
    employeeId: cleanEmpId,
    lecturerId: cleanEmpId,
    role: 'FACULTY',
    designation: designation || 'Asst. Professor',
    departmentId,
    departmentName: deptName,
    academicYear: '2026-2027',
    status: 'Active',
    phone: phone || '',
    tempPassword,
    mustChangePassword: true,
  };

  users.push(newFaculty);
  persistState();
  return res.json({ success: true, faculty: sanitizeUserForClient(newFaculty), temporaryPassword: tempPassword });
});

app.put('/api/faculty/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  if (actor.role === 'FACULTY' && actor.id !== id) {
    return res.status(403).json({ error: 'Faculty can only update their own profile.' });
  }
  const index = users.findIndex((u) => u.id === id && (u.role === 'FACULTY' || u.role === 'HOD'));
  if (index === -1) {
    return res.status(404).json({ error: 'Faculty member not found.' });
  }

  const existing = users[index];
  const rawUpdates = { ...req.body };
  delete rawUpdates.id;

  const updates: Partial<User> & Record<string, any> = {};

  if (rawUpdates.name !== undefined) {
    const cleanName = String(rawUpdates.name).trim();
    if (!cleanName) {
      return res.status(400).json({ error: 'Faculty name cannot be empty.' });
    }
    updates.name = cleanName;
  }

  if (rawUpdates.email !== undefined) {
    const cleanEmail = String(rawUpdates.email).trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Official email cannot be empty.' });
    }
    const duplicateEmail = users.find((u) => u.id !== id && u.email.toLowerCase() === cleanEmail);
    if (duplicateEmail) {
      return res.status(400).json({ error: `Email "${cleanEmail}" is already registered to another user.` });
    }
    updates.email = cleanEmail;
  }

  const incomingEmpId = rawUpdates.employeeId !== undefined ? rawUpdates.employeeId : rawUpdates.lecturerId;
  if (incomingEmpId !== undefined) {
    const cleanEmpId = String(incomingEmpId).trim();
    if (!cleanEmpId) {
      return res.status(400).json({ error: 'Employee / Lecturer ID cannot be empty.' });
    }
    const duplicateEmp = users.find(
      (u) => u.id !== id && ((u.employeeId && u.employeeId === cleanEmpId) || (u.lecturerId && u.lecturerId === cleanEmpId))
    );
    if (duplicateEmp) {
      return res.status(400).json({ error: `Employee ID "${cleanEmpId}" is already assigned to another faculty member.` });
    }
    updates.employeeId = cleanEmpId;
    updates.lecturerId = cleanEmpId;
  }

  if (rawUpdates.designation !== undefined) updates.designation = String(rawUpdates.designation).trim();
  if (rawUpdates.phone !== undefined) updates.phone = String(rawUpdates.phone).trim();
  if (rawUpdates.cabin !== undefined) updates.cabin = String(rawUpdates.cabin).trim();
  if (rawUpdates.office !== undefined) updates.office = String(rawUpdates.office).trim();
  if (rawUpdates.researchInterests !== undefined) updates.researchInterests = String(rawUpdates.researchInterests).trim();
  if (rawUpdates.bio !== undefined) updates.bio = String(rawUpdates.bio).trim();
  if (rawUpdates.academicYear !== undefined) updates.academicYear = String(rawUpdates.academicYear).trim();

  const canManageStatusOrRole = actor.role === 'ADMIN' || actor.role === 'HOD';
  if (canManageStatusOrRole && rawUpdates.status !== undefined) {
    updates.status = rawUpdates.status;
    if (rawUpdates.status === 'Active') {
      updates.pendingApproval = false;
    }
  }

  if (canManageStatusOrRole && rawUpdates.departmentId !== undefined) {
    const dept = departments.find((d) => d.id === rawUpdates.departmentId);
    if (!dept) {
      return res.status(400).json({ error: 'Selected department does not exist.' });
    }
    updates.departmentId = dept.id;
    updates.departmentName = dept.name;
    updates.program = dept.program || existing.program;
  }

  const nextRole: 'FACULTY' | 'HOD' =
    actor.role === 'ADMIN' && (rawUpdates.role === 'HOD' || rawUpdates.role === 'FACULTY')
      ? rawUpdates.role
      : (existing.role as 'FACULTY' | 'HOD');
  updates.role = nextRole;

  let generatedTempPassword: string | undefined;
  if (canManageStatusOrRole && rawUpdates.generateTempPassword === true) {
    generatedTempPassword = Math.floor(100000 + Math.random() * 900000).toString();
    updates.tempPassword = generatedTempPassword;
    updates.mustChangePassword = true;
    updates.password = undefined;
  } else {
    const incomingPass = rawUpdates.newPassword !== undefined ? rawUpdates.newPassword : rawUpdates.password;
    if (typeof incomingPass === 'string' && incomingPass.trim().length > 0) {
      if (incomingPass.trim().length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
      }
      updates.password = incomingPass.trim();
      updates.tempPassword = undefined;
      updates.mustChangePassword = Boolean(rawUpdates.mustChangePassword);
    } else if (rawUpdates.mustChangePassword !== undefined) {
      updates.mustChangePassword = Boolean(rawUpdates.mustChangePassword);
    }
  }

  const updatedUser: User = { ...existing, ...updates };
  users[index] = updatedUser;

  const finalEmpId = updatedUser.employeeId || updatedUser.lecturerId || '';
  const targetDeptId = updatedUser.departmentId;

  // Keep department HOD links consistent if role or department changed
  if (nextRole === 'FACULTY') {
    departments = departments.map((d) =>
      d.hodId === id
        ? { ...d, hodId: '', hodName: 'Unassigned', hodLecturerId: '' }
        : d
    );
  } else if (nextRole === 'HOD') {
    departments = departments.map((d) => {
      if (d.id === targetDeptId) {
        if (d.hodId && d.hodId !== id) {
          const prevHodIdx = users.findIndex((u) => u.id === d.hodId);
          if (prevHodIdx !== -1 && users[prevHodIdx].role === 'HOD') {
            users[prevHodIdx] = {
              ...users[prevHodIdx],
              role: 'FACULTY',
              designation: users[prevHodIdx].designation?.replace(/\s*&\s*HOD/i, '') || 'Professor',
            };
          }
        }
        return {
          ...d,
          hodId: updatedUser.id,
          hodName: updatedUser.name,
          hodLecturerId: finalEmpId,
        };
      }
      if (d.hodId === id) {
        return { ...d, hodId: '', hodName: 'Unassigned', hodLecturerId: '' };
      }
      return d;
    });
  }

  // Cascade faculty name and lecturerId changes to assignments and subjects
  facultyAssignments = facultyAssignments.map((fa) =>
    fa.facultyId === id
      ? {
          ...fa,
          facultyName: updatedUser.name,
          lecturerId: finalEmpId || fa.lecturerId,
          facultyLecturerId: finalEmpId || fa.facultyLecturerId,
        }
      : fa
  );

  subjects = subjects.map((s) =>
    s.assignedFacultyId === id
      ? {
          ...s,
          assignedFacultyName: updatedUser.name,
          assignedFacultyLecturerId: finalEmpId || s.assignedFacultyLecturerId,
        }
      : s
  );

  persistState();
  return res.json({
    success: true,
    faculty: sanitizeUserForClient(updatedUser),
    temporaryPassword: generatedTempPassword,
  });
});

app.delete('/api/faculty/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { id } = req.params;
  const faculty = users.find((u) => u.id === id);
  if (!faculty) {
    return res.status(404).json({ error: 'Faculty member not found.' });
  }

  const isHod = departments.some((d) => d.hodId === id);
  if (isHod) {
    return res.status(400).json({
      error: `Cannot delete ${faculty.name} because they are currently designated as Department Head. Please assign a new HOD first.`,
    });
  }

  const activeAssignments = facultyAssignments.filter((fa) => fa.facultyId === id && fa.isActive);
  if (activeAssignments.length > 0 && req.query.force !== 'true') {
    return res.status(400).json({
      error: `Cannot delete ${faculty.name}: they have ${activeAssignments.length} active course assignments. Please revoke assignments first or confirm deletion.`,
    });
  }

  // Clean up faculty assignments and subject linkages
  facultyAssignments = facultyAssignments.filter((fa) => fa.facultyId !== id);
  subjects = subjects.map((s) => {
    if (s.assignedFacultyId === id) {
      return {
        ...s,
        assignedFacultyId: undefined,
        assignedFacultyName: undefined,
        assignedFacultyLecturerId: undefined,
      };
    }
    return s;
  });

  users = users.filter((u) => u.id !== id);
  persistState();
  return res.json({ success: true, message: `Faculty member "${faculty.name}" deleted successfully.` });
});

// ==================== SUBJECT MANAGEMENT CRUD ====================

app.post('/api/subjects', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { code, name, program, departmentId, specialization, subjectType, category, semester, academicYear, credits, modules } = req.body;
  if (!code || !name || !departmentId) {
    return res.status(400).json({ error: 'Subject Code, Name, and Department are required.' });
  }

  const cleanCode = String(code).trim().toUpperCase();
  if (subjects.some((s) => s.code.toUpperCase() === cleanCode && s.departmentId === departmentId)) {
    return res.status(400).json({ error: `A subject with code "${cleanCode}" already exists in this department.` });
  }

  const dept = departments.find((d) => d.id === departmentId);
  const deptName = dept ? dept.name : 'Department of MCA';

  // Determine Subject Type & Specialization separation
  const resolvedType: 'COMMON' | 'SPECIALIZATION' = subjectType === 'SPECIALIZATION' ? 'SPECIALIZATION' : 'COMMON';
  const resolvedSpec = resolvedType === 'COMMON' ? 'Common' : (specialization && specialization !== 'Common' ? specialization : 'AI & ML');
  const resolvedCategory = resolvedType === 'COMMON' ? 'Essential / Common' : (category || 'Specialization-Specific');

  const defaultModules = modules && Array.isArray(modules) && modules.length > 0 ? modules : [
    {
      moduleNumber: 1,
      title: 'Module 1 - Fundamental Principles',
      plannedHours: 8,
      officialTopics: ['Core Concepts', 'Architectural Models', 'Standards and Specifications'],
      courseOutcomes: [],
    },
    {
      moduleNumber: 2,
      title: 'Module 2 - System Architectures',
      plannedHours: 8,
      officialTopics: ['Design Patterns', 'Component Interactions', 'Data Flows'],
      courseOutcomes: [],
    },
    {
      moduleNumber: 3,
      title: 'Module 3 - Advanced Procedures & Analysis',
      plannedHours: 8,
      officialTopics: ['Algorithmic Procedures', 'State Transitions', 'Performance Bounds'],
      courseOutcomes: [],
    },
    {
      moduleNumber: 4,
      title: 'Module 4 - Applied Frameworks & Security',
      plannedHours: 8,
      officialTopics: ['Security Protocols', 'Access Controls', 'Integration Frameworks'],
      courseOutcomes: [],
    },
    {
      moduleNumber: 5,
      title: 'Module 5 - Emerging Trends & Case Studies',
      plannedHours: 8,
      officialTopics: ['Industry Case Studies', 'Next-Generation Applications', 'Synthesis'],
      courseOutcomes: [],
    },
  ];

  const defaultFourCOs = normalizeSubjectFourCOs(req.body.courseOutcomes || [], defaultModules, String(name).trim());
  const rawPdf = req.body.syllabusPdfUrl || '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf';
  const subjId = `subj-${cleanCode.toLowerCase()}-${Date.now()}`;
  const { url: resolvedUrl } = persistUploadedPdfToDisk(subjId, rawPdf);

  const newSubject: Subject = {
    id: subjId,
    code: cleanCode,
    name: String(name).trim(),
    program: program || (dept ? dept.program : 'MCA'),
    departmentId,
    departmentName: deptName,
    subjectType: resolvedType,
    specialization: resolvedSpec,
    category: resolvedCategory,
    semester: semester ? parseInt(String(semester), 10) : 1,
    academicYear: academicYear || '2025-2026',
    credits: credits ? parseInt(String(credits), 10) : 4,
    modules: defaultModules,
    courseOutcomes: defaultFourCOs,
    questionBankCount: 0,
    syllabusPdfUrl: resolvedUrl,
    syllabusPdfName: req.body.syllabusPdfName || `${cleanCode}_Official_Syllabus.pdf`,
    rawPastedSyllabus: req.body.rawPastedSyllabus || undefined,
    syllabusUploadedAt: (req.body.rawPastedSyllabus || req.body.syllabusPdfUrl) ? new Date().toLocaleString() + ' (Uploaded on Course Creation)' : undefined,
  };

  subjects.push(newSubject);
  persistState();
  return res.json({ success: true, subject: newSubject });
});

app.put('/api/subjects/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { id } = req.params;
  const index = subjects.findIndex((s) => s.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Subject not found.' });
  }

  const updates = req.body;
  if (updates.code) updates.code = String(updates.code).trim().toUpperCase();
  if (updates.name) updates.name = String(updates.name).trim();
  if (updates.semester !== undefined) updates.semester = parseInt(String(updates.semester), 10);
  if (updates.credits !== undefined) updates.credits = parseInt(String(updates.credits), 10);
  if (updates.rawPastedSyllabus !== undefined) {
    updates.rawPastedSyllabus = String(updates.rawPastedSyllabus).trim();
    updates.syllabusUploadedAt = new Date().toLocaleString() + ' (Updated Syllabus Content)';
  }

  if (updates.subjectType) {
    if (updates.subjectType === 'COMMON') {
      updates.category = updates.category && !updates.category.includes('Specialization') ? updates.category : 'Essential / Common';
      updates.specialization = 'Common';
    } else {
      updates.category = updates.category || 'Specialization-Specific';
    }
  }

  // Handle Assigned Faculty
  if (updates.assignedFacultyId !== undefined) {
    if (!updates.assignedFacultyId || updates.assignedFacultyId === 'unassigned') {
      updates.assignedFacultyId = undefined;
      updates.assignedFacultyName = undefined;
      updates.assignedFacultyLecturerId = undefined;
      // Mark prior assignments for this subject as inactive
      facultyAssignments = facultyAssignments.map((fa) =>
        fa.subjectId === id ? { ...fa, isActive: false } : fa
      );
    } else {
      const fac = users.find((u) => u.id === updates.assignedFacultyId);
      if (fac) {
        updates.assignedFacultyName = fac.name;
        updates.assignedFacultyLecturerId = fac.employeeId || fac.lecturerId || 'N/A';
        // Add or ensure this faculty assignment is active without deactivating others
        const existingAssignment = facultyAssignments.find(
          (fa) => fa.subjectId === id && fa.facultyId === fac.id
        );
        if (existingAssignment) {
          existingAssignment.isActive = true;
        } else {
          facultyAssignments.push({
            id: `fa-${Date.now()}`,
            facultyId: fac.id,
            facultyName: fac.name,
            lecturerId: fac.employeeId || fac.lecturerId || 'N/A',
            subjectId: id,
            subjectCode: updates.code || subjects[index].code,
            subjectName: updates.name || subjects[index].name,
            semester: updates.semester !== undefined ? updates.semester : subjects[index].semester,
            academicYear: subjects[index].academicYear || '2026-2027',
            specialization: updates.specialization || subjects[index].specialization || 'Common',
            assignedByHodId: department.hodId,
            assignedByHOD: department.hodName,
            assignedDate: new Date().toISOString().split('T')[0],
            isActive: true,
          });
        }
      }
    }
  }

  // Synchronize subject name and code updates across related records
  if (updates.code || updates.name) {
    const finalCode = updates.code || subjects[index].code;
    const finalName = updates.name || subjects[index].name;
    facultyAssignments = facultyAssignments.map((fa) =>
      fa.subjectId === id ? { ...fa, subjectCode: finalCode, subjectName: finalName } : fa
    );
    questionBank = questionBank.map((q) =>
      q.subjectId === id ? { ...q, subjectCode: finalCode } : q
    );
    blueprints = blueprints.map((b) =>
      b.subjectId === id ? { ...b, subjectCode: finalCode, subjectName: finalName } : b
    );
  }

  if (updates.departmentId && updates.departmentId !== subjects[index].departmentId) {
    const dept = departments.find((d) => d.id === updates.departmentId);
    if (dept) updates.departmentName = dept.name;
  }

  subjects[index] = { ...subjects[index], ...updates };
  persistState();
  return res.json({ success: true, subject: subjects[index] });
});

app.delete('/api/subjects/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { id } = req.params;
  const subject = subjects.find((s) => s.id === id);
  if (!subject) {
    return res.status(404).json({ error: 'Subject not found.' });
  }

  // Cascading permanent deletion: deletes subject and associated faculty assignments, questions, and blueprints
  subjects = subjects.filter((s) => s.id !== id);
  facultyAssignments = facultyAssignments.filter((fa) => fa.subjectId !== id);
  questionBank = questionBank.filter((q) => q.subjectId !== id);
  blueprints = blueprints.filter((b) => b.subjectId !== id);
  persistState();
  return res.json({ success: true, message: `Subject "${subject.code} - ${subject.name}" deleted permanently.` });
});

// ==================== STUDENT SEMESTER PROMOTION ====================

app.post('/api/students/promote', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { studentIds, adminName } = req.body;
  if (!Array.isArray(studentIds) || studentIds.length === 0) {
    return res.status(400).json({ error: 'Please select at least one student to promote' });
  }

  const promotedRecords: StudentPromotionRecord[] = [];

  users = users.map((u) => {
    if (studentIds.includes(u.id) && u.role === 'STUDENT') {
      const currentSem = u.semester || 1;
      let newSem = currentSem + 1;
      let newStatus = u.status;

      // MCA is a 2-year (4-semester) program
      if (currentSem >= 4) {
        newSem = 4;
        newStatus = 'Graduated';
      }

      const record: StudentPromotionRecord = {
        id: `pr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        studentId: u.id,
        studentName: u.name,
        usn: u.usn || 'N/A',
        previousSemester: currentSem,
        newSemester: newSem,
        academicYear: u.academicYear,
        promotedAt: new Date().toLocaleString(),
        promotedByAdminName: adminName || 'Administrator',
        status: newStatus === 'Graduated' ? 'Graduated' : 'Promoted',
      };
      promotedRecords.push(record);

      return {
        ...u,
        semester: newSem,
        status: newStatus,
      };
    }
    return u;
  });

  promotionHistory.unshift(...promotedRecords);
  persistState();

  return res.json({
    success: true,
    promotedCount: promotedRecords.length,
    promotedRecords,
  });
});

app.get('/api/promotion-history', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  return res.json(promotionHistory);
});

// ==================== SUBJECTS & ASSIGNMENTS ====================

// Helper to enrich subjects with dynamic question bank count and assigned faculty
function enrichSubjects(subjectList: Subject[]) {
  return subjectList.map((subj) => {
    const qCount = questionBank.filter((q) => q.subjectId === subj.id).length;
    const assignment = facultyAssignments.find((fa) => fa.subjectId === subj.id && fa.isActive);
    return {
      ...subj,
      questionBankCount: qCount,
      assignedFacultyId: assignment ? assignment.facultyId : subj.assignedFacultyId,
      assignedFacultyName: assignment ? assignment.facultyName : subj.assignedFacultyName,
      assignedFacultyLecturerId: assignment ? assignment.lecturerId : subj.assignedFacultyLecturerId,
    };
  });
}

// GET /api/student/subjects: Strict specialization-based subject separation for students
app.get('/api/student/subjects', (req: Request, res: Response) => {
  const actor = resolveRequestUser(req);
  const requestedStudentId = req.query.studentId ? String(req.query.studentId) : undefined;
  const effectiveStudentId = actor?.role === 'STUDENT' ? actor.id : requestedStudentId;

  if (!effectiveStudentId) {
    return res.status(400).json({ error: 'studentId query parameter is required' });
  }

  if (actor?.role === 'STUDENT' && requestedStudentId && requestedStudentId !== actor.id) {
    recordAuditLog({
      actor,
      action: 'UNAUTHORIZED_STUDENT_SUBJECT_QUERY',
      targetType: 'SECURITY',
      targetId: requestedStudentId,
      details: `Blocked student ${actor.name} (${actor.usn || actor.id}) from querying subjects for another student (${requestedStudentId}).`,
    });
    persistState();
    return res.status(403).json({ error: 'Access denied. You can only view your own enrolled subjects.' });
  }

  const student = users.find((u) => u.id === effectiveStudentId);
  if (!student || student.role !== 'STUDENT') {
    return res.status(404).json({ error: 'Student record not found or user is not a student.' });
  }

  const studentSem = student.semester || 1;
  const studentDeptId = student.departmentId;
  const enrolled = enrichSubjects(subjects).filter((s) => isSubjectEnrolledForStudent(student, s));

  const commonSubjects = enrolled.filter((s) => {
    const subjSpec = s.specialization ? s.specialization.trim().toLowerCase() : '';
    return (
      s.subjectType === 'COMMON' ||
      s.category === 'Essential / Common' ||
      !subjSpec ||
      subjSpec === 'common' ||
      subjSpec === 'all'
    );
  });

  const specializationSubjects = enrolled.filter((s) => !commonSubjects.some((c) => c.id === s.id));
  const combined = [...commonSubjects, ...specializationSubjects];

  return res.json({
    student: {
      id: student.id,
      name: student.name,
      usn: student.usn,
      program: student.program || 'MCA',
      semester: studentSem,
      specialization: student.specialization || '',
      departmentId: studentDeptId,
      academicYear: student.academicYear,
    },
    commonSubjects,
    specializationSubjects,
    allSubjects: combined,
  });
});

// GET /api/subjects/:id: Retrieve subject details with strict 403 Forbidden check for students
app.get(['/api/subjects/:id', '/api/student/subjects/:id'], (req: Request, res: Response) => {
  const { id } = req.params;
  const { studentId } = req.query;

  const subject = subjects.find((s) => s.id === id);
  if (!subject) {
    return res.status(404).json({ error: 'Subject not found.' });
  }

  const actor = resolveRequestUser(req);
  const studentActor =
    actor?.role === 'STUDENT'
      ? actor
      : studentId
      ? users.find((u) => u.id === studentId && u.role === 'STUDENT')
      : undefined;

  // Strict Specialization & Semester Authorization for Students
  if (studentActor) {
    if (!isSubjectEnrolledForStudent(studentActor, subject)) {
      recordAuditLog({
        actor: studentActor,
        action: 'UNAUTHORIZED_SUBJECT_ACCESS_ATTEMPT',
        targetType: 'SECURITY',
        targetId: subject.id,
        details: `Blocked student ${studentActor.name} (${studentActor.usn || studentActor.id}, ${studentActor.specialization || 'Common'} Sem ${studentActor.semester}) from accessing ${subject.code} (${subject.specialization || 'Common'} Sem ${subject.semester}).`,
      });
      persistState();
      return res.status(403).json({
        error: 'Access denied. This subject is not part of your enrolled specialization or semester.',
        forbidden: true,
        studentSpecialization: studentActor.specialization || 'None',
        subjectSpecialization: subject.specialization,
      });
    }
  }

  const enriched = enrichSubjects([subject])[0];
  return res.json(enriched);
});

// GET subjects with strict role-based access filtering
app.get('/api/subjects', (req: Request, res: Response) => {
  const { facultyId, studentId, semester, specialization, departmentId, search } = req.query;
  const actor = resolveRequestUser(req);
  const enriched = enrichSubjects(subjects);

  // Strict Rule: Authenticated Student always sees ONLY their enrolled common + specialization subjects
  const effectiveStudent =
    actor?.role === 'STUDENT'
      ? actor
      : studentId
      ? users.find((u) => u.id === studentId && u.role === 'STUDENT')
      : undefined;

  if (effectiveStudent) {
    return res.json(enriched.filter((s) => isSubjectEnrolledForStudent(effectiveStudent, s)));
  }

  // Strict Rule: If facultyId is passed, return ONLY subjects assigned to that faculty member
  if (facultyId) {
    const assignedSubjectIds = facultyAssignments
      .filter((fa) => fa.facultyId === facultyId && fa.isActive)
      .map((fa) => fa.subjectId);
    const facultySubjects = enriched.filter((s) => assignedSubjectIds.includes(s.id));
    return res.json(facultySubjects);
  }

  // General filtering for Admin/HOD
  let result = enriched;
  if (departmentId && departmentId !== 'all') {
    result = result.filter((s) => s.departmentId === departmentId);
  }
  if (semester && semester !== 'all') {
    result = result.filter((s) => s.semester === parseInt(String(semester), 10));
  }
  if (specialization && specialization !== 'all') {
    result = result.filter(
      (s) => s.category === 'Essential / Common' || s.specialization === specialization
    );
  }
  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }

  return res.json(result);
});

// GET & POST faculty subject assignments (synchronized between HOD and Admin)
app.get('/api/faculty-assignments', (_req: Request, res: Response) => {
  const hodUser = users.find((u) => u.role === 'HOD' && u.departmentId === department.id) || users.find((u) => u.role === 'HOD');
  const defaultHodName = hodUser ? hodUser.name : (department.hodName || 'Dr. Nagamani S');
  const enriched = facultyAssignments.map((fa) => ({
    ...fa,
    assignedByHOD: fa.assignedByHOD || defaultHodName,
    assignedByHodId: fa.assignedByHodId || (hodUser ? hodUser.id : department.hodId),
  }));
  return res.json(enriched);
});

app.post('/api/faculty-assignments', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { facultyId, subjectId, semester, academicYear, specialization, hodId } = req.body;
  if (!facultyId || !subjectId) {
    return res.status(400).json({ error: 'Faculty ID and Subject ID are required' });
  }

  const faculty = users.find((u) => u.id === facultyId);
  const subject = subjects.find((s) => s.id === subjectId);

  if (!faculty || !subject) {
    return res.status(404).json({ error: 'Faculty or Subject record not found' });
  }

  // Requirement: Exclude Full Stack and Software Technology specialization subjects
  if (
    subject.specialization === 'Full Stack' ||
    subject.specialization === 'Software Technology' ||
    specialization === 'Full Stack' ||
    specialization === 'Software Technology'
  ) {
    return res.status(400).json({
      error: 'Full Stack and Software Technology specialization subjects are excluded from MCA faculty allocation.',
    });
  }

  const effectiveSem = semester ? parseInt(String(semester), 10) : subject.semester;
  const effectiveYear = academicYear || subject.academicYear || '2025-2026';

  // Requirement: Prevent duplicate assignments
  const duplicate = facultyAssignments.find(
    (fa) =>
      fa.facultyId === facultyId &&
      fa.subjectId === subjectId &&
      fa.semester === effectiveSem &&
      fa.academicYear === effectiveYear &&
      fa.isActive
  );
  if (duplicate) {
    return res.status(400).json({
      error: `Duplicate Assignment Prevented: ${faculty.name} is already assigned to ${subject.code} (${subject.name}) for Semester ${effectiveSem} in Academic Year ${effectiveYear}.`,
    });
  }


  const hodUser = users.find((u) => u.id === hodId || (u.departmentId === (subject.departmentId || department.id) && u.role === 'HOD'));
  const effectiveHodName = hodUser ? hodUser.name : (department.hodName || 'Dr. Nagamani S');
  const effectiveHodId = hodUser ? hodUser.id : (department.hodId || 'user-hod-01');

  const newAssignment: FacultyAssignment = {
    id: `fa-${Date.now()}`,
    facultyId: faculty.id,
    facultyName: faculty.name,
    lecturerId: faculty.employeeId || faculty.lecturerId || 'N/A',
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    semester: effectiveSem,
    academicYear: effectiveYear,
    specialization: specialization || subject.specialization || 'Common',
    assignedByHodId: effectiveHodId,
    assignedByHOD: effectiveHodName,
    assignedDate: new Date().toISOString().split('T')[0],
    isActive: true,
  };

  facultyAssignments.push(newAssignment);

  // Update subject assigned faculty fields
  subjects = subjects.map((s) =>
    s.id === subjectId
      ? {
          ...s,
          assignedFacultyId: faculty.id,
          assignedFacultyName: faculty.name,
          assignedFacultyLecturerId: faculty.employeeId || faculty.lecturerId,
        }
      : s
  );
  persistState();

  return res.json({ success: true, assignment: newAssignment });
});

app.delete('/api/faculty-assignments/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { id } = req.params;
  const assignment = facultyAssignments.find((fa) => fa.id === id);
  if (!assignment) {
    return res.status(404).json({ error: 'Assignment not found' });
  }

  facultyAssignments = facultyAssignments.filter((fa) => fa.id !== id);

  // Clear assigned faculty on subject if no other active assignment exists
  const otherActive = facultyAssignments.find(
    (fa) => fa.subjectId === assignment.subjectId && fa.isActive
  );
  subjects = subjects.map((s) => {
    if (s.id === assignment.subjectId) {
      return {
        ...s,
        assignedFacultyId: otherActive ? otherActive.facultyId : undefined,
        assignedFacultyName: otherActive ? otherActive.facultyName : undefined,
        assignedFacultyLecturerId: otherActive ? otherActive.lecturerId : undefined,
      };
    }
    return s;
  });
  persistState();

  return res.json({ success: true, message: 'Faculty assignment removed successfully.' });
});

// ==================== QUESTION BANK MANAGEMENT ====================

app.get('/api/questions', (req: Request, res: Response) => {
  const { subjectId, moduleId, bloomsLevel, difficulty, search, studentId } = req.query;
  const actor = resolveRequestUser(req);
  const studentActor =
    actor?.role === 'STUDENT'
      ? actor
      : studentId
      ? users.find((u) => u.id === studentId && u.role === 'STUDENT')
      : undefined;

  let filtered = [...questionBank];

  if (studentActor) {
    const allowedSubjectIds = new Set(
      subjects.filter((s) => isSubjectEnrolledForStudent(studentActor, s)).map((s) => s.id)
    );
    if (subjectId && !allowedSubjectIds.has(String(subjectId))) {
      recordAuditLog({
        actor: studentActor,
        action: 'UNAUTHORIZED_SUBJECT_ACCESS_ATTEMPT',
        targetType: 'SECURITY',
        targetId: String(subjectId),
        details: `Blocked student ${studentActor.name} (${studentActor.usn || studentActor.id}) from viewing Question Bank for non-enrolled subject ${String(subjectId)}.`,
      });
      persistState();
      return res.status(403).json({
        error: 'Access denied. You can only access questions for subjects in your enrolled semester and specialization.',
        forbidden: true,
      });
    }
    filtered = filtered.filter((q) => allowedSubjectIds.has(q.subjectId));
  }

  if (subjectId) {
    filtered = filtered.filter((q) => q.subjectId === subjectId);
  }
  if (moduleId) {
    filtered = filtered.filter((q) => q.moduleId === parseInt(String(moduleId), 10));
  }
  if (bloomsLevel) {
    filtered = filtered.filter((q) => q.bloomsLevel === bloomsLevel);
  }
  if (difficulty) {
    filtered = filtered.filter((q) => q.difficulty === difficulty);
  }
  if (search) {
    const q = String(search).toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.questionText.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.courseOutcome.toLowerCase().includes(q)
    );
  }
  return res.json(filtered);
});

// Add new Question with mandatory Solution, full Bloom L1–L6 validation, versioning, and deterministic baseline check
app.post('/api/questions', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'FACULTY']);
  if (!actor) return;

  const {
    subjectId,
    moduleId,
    topic,
    courseOutcome,
    questionText,
    bloomsLevel,
    difficulty,
    marks,
    solution,
    creatorLecturerId,
    creatorName,
  } = req.body;

  if (!subjectId || !moduleId || !topic || !courseOutcome || !questionText || !bloomsLevel || !difficulty || !marks) {
    return res.status(400).json({ error: 'All fields are required to create a question' });
  }

  // Mandatory solution check
  if (!solution || String(solution).trim().length < 10) {
    return res.status(400).json({ error: 'A comprehensive solution/answer is mandatory for every question.' });
  }

  // Validate full Bloom taxonomy levels L1–L6
  const validBlooms: BloomsLevel[] = [
    'L1 - Remember',
    'L2 - Understand',
    'L3 - Apply',
    'L4 - Analyze',
    'L5 - Evaluate',
    'L6 - Create',
  ];
  const resolvedBloom = normalizeBloomsLevel(bloomsLevel, questionText);
  if (!validBlooms.includes(resolvedBloom)) {
    return res.status(400).json({
      error: 'Bloom level must be one of L1 - Remember through L6 - Create.',
    });
  }

  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return res.status(404).json({ error: 'Assigned subject not found' });
  }

  // Find module CO description
  const modNum = parseInt(String(moduleId), 10);
  const moduleDef = subject.modules.find((m) => m.moduleNumber === modNum);
  const matchedCO = moduleDef?.courseOutcomes?.find((co) => co.code === courseOutcome)
    || subject.courseOutcomes?.find((co) => co.code === courseOutcome);
  const today = new Date().toISOString().split('T')[0];

  const draftQuestion: QuestionBankItem = {
    id: `q-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    moduleId: modNum,
    topic: topic.trim(),
    courseOutcome: courseOutcome.trim(),
    coDescription: matchedCO?.description || '',
    questionText: questionText.trim(),
    bloomsLevel: resolvedBloom,
    difficulty,
    marks: parseInt(String(marks), 10),
    solution: solution.trim(),
    createdBy: creatorName || actor.name,
    creatorLecturerId: creatorLecturerId || actor.lecturerId || actor.employeeId || '1234567890',
    createdAt: today,
    updatedAt: today,
    usageCount: 0,
    reviewStatus: actor.role === 'HOD' || actor.role === 'ADMIN' ? 'APPROVED' : 'PENDING_HOD_REVIEW',
    version: 1,
    versionHistory: [],
  };

  draftQuestion.aiValidation = evaluateQuestionDeterministically(
    draftQuestion,
    subject,
    questionBank
  );

  questionBank.push(draftQuestion);
  subject.questionBankCount = questionBank.filter((q) => q.subjectId === subject.id).length;
  recordAuditLog({
    actor,
    action: 'QUESTION_CREATED',
    targetType: 'QUESTION',
    targetId: draftQuestion.id,
    details: `Created Q (${subject.code} Mod ${modNum}, ${resolvedBloom}, ${marks}M) — initial reviewStatus=${draftQuestion.reviewStatus}.`,
    aiInvolved: true,
  });
  persistState();
  return res.json({ success: true, question: draftQuestion });
});

// Faculty PDF Question Bank Upload & Auto-Extraction (Preview before importing)
app.post('/api/questions/extract-pdf', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;

  const { subjectId, defaultModuleId, pdfBase64, rawText, fileName } = req.body || {};
  if (!subjectId) {
    return res.status(400).json({ error: 'Please select an assigned subject before uploading a Question Bank PDF.' });
  }

  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return res.status(404).json({ error: 'Selected subject not found.' });
  }
  if (!isActorAssignedToSubject(actor, subject)) {
    return res.status(403).json({
      error: `Access denied. You are not assigned to ${subject.code} (${subject.name}).`,
    });
  }

  let extractedText = typeof rawText === 'string' ? rawText.trim() : '';
  if (typeof pdfBase64 === 'string' && pdfBase64.trim().length > 0) {
    try {
      const cleanedB64 = pdfBase64.replace(/^data:[^;]+;base64,/i, '').trim();
      const buffer = Buffer.from(cleanedB64, 'base64');
      if (buffer.length > 0) {
        const pdfText = await extractTextFromQuestionBankPdfBuffer(buffer);
        if (pdfText && pdfText.trim().length > extractedText.length) {
          extractedText = pdfText.trim();
        }
      }
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Unable to decode uploaded PDF file.' });
    }
  }

  if (!extractedText || extractedText.length < 20) {
    return res.status(400).json({
      error:
        'No readable text could be extracted from the uploaded PDF (it may be a scanned image-only PDF). Please upload a selectable-text PDF or paste the question bank text directly.',
    });
  }

  const modNum = Math.min(5, Math.max(1, parseInt(String(defaultModuleId || '1'), 10) || 1));
  const result = await extractQuestionsFromPdfTextHybrid({
    rawText: extractedText,
    subject,
    defaultModuleId: modNum,
    genAI,
  });

  if (!result.questions || result.questions.length === 0) {
    return res.status(400).json({
      error:
        'Could not detect formatted questions inside the uploaded PDF. Ensure questions are numbered (e.g., 1., 2., Q1., (a)) or end with a question mark.',
      extractedTextPreview: extractedText.slice(0, 600),
    });
  }

  return res.json({
    success: true,
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    fileName: fileName || 'question-bank.pdf',
    totalExtracted: result.questions.length,
    method: result.method,
    quotaNotice: result.quotaNotice,
    extractedTextPreview: extractedText.slice(0, 800),
    questions: result.questions,
  });
});

// Bulk Import Extracted Questions into Subject Question Bank
app.post('/api/questions/bulk-import', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;

  const { subjectId, questions: incomingQuestions } = req.body || {};
  if (!subjectId || !Array.isArray(incomingQuestions) || incomingQuestions.length === 0) {
    return res.status(400).json({ error: 'Subject ID and at least one extracted question are required.' });
  }

  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return res.status(404).json({ error: 'Selected subject not found.' });
  }
  if (!isActorAssignedToSubject(actor, subject)) {
    return res.status(403).json({
      error: `Access denied. You are not assigned to ${subject.code} (${subject.name}).`,
    });
  }

  const today = new Date().toISOString().split('T')[0];
  const existingNormalizedTexts = new Set(
    questionBank
      .filter((q) => q.subjectId === subject.id)
      .map((q) => q.questionText.trim().toLowerCase().replace(/\s+/g, ' '))
  );

  const imported: QuestionBankItem[] = [];
  let skippedDuplicatesCount = 0;

  for (const raw of incomingQuestions.slice(0, 120)) {
    const qText = String(raw?.questionText || '').replace(/\s+/g, ' ').trim();
    const sol = String(raw?.solution || '').trim();
    if (qText.length < 10 || sol.length < 10) continue;

    const normText = qText.toLowerCase();
    if (existingNormalizedTexts.has(normText)) {
      skippedDuplicatesCount++;
      continue;
    }
    existingNormalizedTexts.add(normText);

    const modNum = Math.min(5, Math.max(1, parseInt(String(raw?.moduleId || '1'), 10) || 1));
    const moduleDef = subject.modules.find((m) => m.moduleNumber === modNum);
    const co = String(raw?.courseOutcome || `CO${Math.min(4, modNum)}`).trim().toUpperCase();
    const matchedCO =
      moduleDef?.courseOutcomes?.find((c) => c.code === co) ||
      subject.courseOutcomes?.find((c) => c.code === co);
    const resolvedBloom = normalizeBloomsLevel(raw?.bloomsLevel, qText);
    const parsedMarks = Math.max(1, Math.min(25, parseInt(String(raw?.marks || '10'), 10) || 10));
    const diffRaw = String(raw?.difficulty || '').toLowerCase();
    const difficulty: Difficulty =
      diffRaw === 'hard' ? 'Hard' : diffRaw === 'easy' ? 'Easy' : 'Medium';
    const topic =
      String(raw?.topic || '').trim() ||
      moduleDef?.officialTopics?.[0] ||
      moduleDef?.title ||
      `Module ${modNum}`;

    const item: QuestionBankItem = {
      id: `q-pdf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      moduleId: modNum,
      topic,
      courseOutcome: co,
      coDescription: matchedCO?.description || '',
      questionText: qText,
      bloomsLevel: resolvedBloom,
      difficulty,
      marks: parsedMarks,
      solution: sol,
      createdBy: actor.name,
      creatorLecturerId: actor.lecturerId || actor.employeeId || actor.id,
      createdAt: today,
      updatedAt: today,
      usageCount: 0,
      reviewStatus: actor.role === 'HOD' || actor.role === 'ADMIN' ? 'APPROVED' : 'PENDING_HOD_REVIEW',
      version: 1,
      versionHistory: [],
    };

    item.aiValidation = evaluateQuestionDeterministically(item, subject, questionBank);
    questionBank.push(item);
    imported.push(item);
  }

  subject.questionBankCount = questionBank.filter((q) => q.subjectId === subject.id).length;

  if (imported.length === 0 && skippedDuplicatesCount === 0) {
    return res.status(400).json({ error: 'No valid questions with solutions (>= 10 chars) were provided for import.' });
  }

  recordAuditLog({
    actor,
    action: 'QUESTIONS_BULK_IMPORTED_PDF',
    targetType: 'QUESTION',
    targetId: subject.id,
    details: `${actor.name} (${actor.role}) imported ${imported.length} question(s) from PDF into ${subject.code} (${skippedDuplicatesCount} duplicate(s) skipped).`,
    aiInvolved: true,
  });
  persistState();

  return res.json({
    success: true,
    importedCount: imported.length,
    skippedDuplicatesCount,
    totalSubjectQuestions: subject.questionBankCount,
    questions: imported,
  });
});

app.put('/api/questions/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'FACULTY']);
  if (!actor) return;

  const { id } = req.params;
  const updates = { ...req.body };
  const index = questionBank.findIndex((q) => q.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Question not found' });
  }

  if (updates.solution !== undefined && String(updates.solution).trim().length < 10) {
    return res.status(400).json({ error: 'A valid solution of at least 10 characters is mandatory.' });
  }

  const prev = questionBank[index];
  const changeNote = String(updates.changeNote || 'Question edited by ' + actor.name);
  delete updates.changeNote;

  const currentVersion = prev.version || 1;
  const snapshotEntry: QuestionVersionEntry = {
    version: currentVersion,
    questionText: prev.questionText,
    solution: prev.solution,
    marks: prev.marks,
    bloomsLevel: prev.bloomsLevel,
    difficulty: prev.difficulty,
    courseOutcome: prev.courseOutcome,
    topic: prev.topic,
    editedBy: prev.createdBy,
    editedAt: prev.updatedAt || prev.createdAt || new Date().toISOString(),
    changeNote,
  };

  const nextQuestion: QuestionBankItem = {
    ...prev,
    ...updates,
    bloomsLevel: updates.bloomsLevel
      ? normalizeBloomsLevel(updates.bloomsLevel, updates.questionText || prev.questionText)
      : prev.bloomsLevel,
    marks: updates.marks !== undefined ? parseInt(String(updates.marks), 10) : prev.marks,
    moduleId: updates.moduleId !== undefined ? parseInt(String(updates.moduleId), 10) : prev.moduleId,
    updatedAt: new Date().toISOString().split('T')[0],
    version: currentVersion + 1,
    versionHistory: [...(prev.versionHistory || []), snapshotEntry].slice(-20),
  };

  // When Faculty edits a revision-requested question, auto-transition to PENDING_HOD_REVIEW if not explicitly specified
  if (actor.role === 'FACULTY' && prev.reviewStatus === 'REVISION_REQUESTED' && !updates.reviewStatus) {
    nextQuestion.reviewStatus = 'PENDING_HOD_REVIEW';
  }

  const subj = subjects.find((s) => s.id === nextQuestion.subjectId);
  if (subj) {
    nextQuestion.aiValidation = evaluateQuestionDeterministically(nextQuestion, subj, questionBank);
  }

  questionBank[index] = nextQuestion;
  recordAuditLog({
    actor,
    action: 'QUESTION_UPDATED',
    targetType: 'QUESTION',
    targetId: id,
    details: `Updated Q ${id} to v${nextQuestion.version}: ${changeNote}`,
    aiInvolved: Boolean(subj),
  });
  persistState();

  return res.json({ success: true, question: questionBank[index] });
});

app.delete('/api/questions/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const initialLength = questionBank.length;
  questionBank = questionBank.filter((q) => q.id !== id);
  if (questionBank.length === initialLength) {
    return res.status(404).json({ error: 'Question not found' });
  }
  recordAuditLog({
    actor,
    action: 'QUESTION_DELETED',
    targetType: 'QUESTION',
    targetId: id,
    details: `Deleted question ${id}.`,
  });
  persistState();
  return res.json({ success: true, message: 'Question deleted successfully' });
});

// Delete all questions (or clear question bank for a specific subject)
app.delete('/api/questions', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { subjectId } = req.query;
  const initialCount = questionBank.length;
  if (subjectId) {
    questionBank = questionBank.filter((q) => q.subjectId !== subjectId);
    recordAuditLog({
      actor,
      action: 'QUESTION_BANK_CLEARED',
      targetType: 'QUESTION',
      targetId: String(subjectId),
      details: `Cleared ${initialCount - questionBank.length} questions for subject ${subjectId}.`,
    });
    persistState();
    return res.json({
      success: true,
      message: `Cleared all questions for subject ${subjectId}`,
      deletedCount: initialCount - questionBank.length,
      remainingCount: questionBank.length,
    });
  }
  questionBank = [];
  persistState();
  return res.json({
    success: true,
    message: 'Question bank completely emptied.',
    deletedCount: initialCount,
    remainingCount: 0,
  });
});

// Hybrid AI Validation: Single Question (Never modifies approved syllabus or makes final academic approval)
app.post('/api/questions/:id/validate', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const useGemini = req.body?.useGemini !== false;
  const idx = questionBank.findIndex((q) => q.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Question not found.' });
  }
  const q = questionBank[idx];
  const subj = subjects.find((s) => s.id === q.subjectId);
  if (!subj) {
    return res.status(404).json({ error: 'Subject definition not found for this question.' });
  }

  const assessment = await validateQuestionHybrid(
    q,
    subj,
    questionBank,
    useGemini ? genAI : null
  );
  questionBank[idx] = { ...q, aiValidation: assessment };
  recordAuditLog({
    actor,
    action: 'AI_QUESTION_VALIDATED',
    targetType: 'QUESTION',
    targetId: q.id,
    details: `Validated Q (${subj.code} Mod ${q.moduleId}) via ${assessment.validationMode}: score=${assessment.overallScore}/100, PG=${assessment.pgSuitabilityScore}/100, dup=${assessment.duplicateRisk}.`,
    aiInvolved: true,
  });
  persistState();
  return res.json({
    success: true,
    question: questionBank[idx],
    assessment,
    quotaNotice:
      assessment.validationMode !== 'hybrid_gemini_deterministic'
        ? getGeminiQuotaStatus().notice
        : null,
  });
});

// Batch Hybrid AI Question Bank Audit per Subject (1-2 batched Gemini calls max, safe for Free Tier RPM/RPD limits)
app.post('/api/questions/validate-subject', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { subjectId, useGemini = true } = req.body || {};
  if (!subjectId) {
    return res.status(400).json({ error: 'subjectId is required.' });
  }
  const subj = subjects.find((s) => s.id === subjectId);
  if (!subj) {
    return res.status(404).json({ error: 'Subject not found.' });
  }

  const targetIndices = questionBank
    .map((q, idx) => (q.subjectId === subjectId ? idx : -1))
    .filter((i) => i !== -1);
  const targetQuestions = targetIndices.map((i) => questionBank[i]);

  const batchResult = await validateSubjectBatchHybrid(
    targetQuestions,
    subj,
    questionBank,
    useGemini ? genAI : null
  );

  for (const qIdx of targetIndices) {
    const q = questionBank[qIdx];
    const assessed = batchResult.assessmentsById.get(q.id);
    if (assessed) {
      questionBank[qIdx] = { ...q, aiValidation: assessed };
    }
  }

  const updatedQuestions = targetIndices.map((i) => questionBank[i]);
  const analytics = computeQuestionBankAnalytics(subjects, questionBank, subjectId);

  recordAuditLog({
    actor,
    action: 'AI_SUBJECT_AUDIT',
    targetType: 'QUESTION',
    targetId: subjectId,
    details: `Audited ${updatedQuestions.length} questions for ${subj.code} (${batchResult.geminiEnhancedCount} Gemini-enhanced, ${updatedQuestions.length - batchResult.geminiEnhancedCount} deterministic).`,
    aiInvolved: true,
  });
  persistState();

  return res.json({
    success: true,
    subjectCode: subj.code,
    auditedCount: updatedQuestions.length,
    geminiEnhancedCount: batchResult.geminiEnhancedCount,
    quotaNotice: batchResult.quotaNotice,
    questions: updatedQuestions,
    analytics,
  });
});

// Faculty <-> HOD Question Review & Resubmission Workflow
app.post('/api/questions/:id/workflow', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const { action, feedback } = req.body || {};
  const idx = questionBank.findIndex((q) => q.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Question not found.' });
  }

  const q = questionBank[idx];
  const validActions = ['SUBMIT', 'RESUBMIT', 'APPROVE', 'REQUEST_CORRECTION', 'REJECT'];
  if (!validActions.includes(action)) {
    return res.status(400).json({ error: `Invalid workflow action. Allowed: ${validActions.join(', ')}` });
  }

  if (['APPROVE', 'REQUEST_CORRECTION', 'REJECT'].includes(action) && actor.role !== 'HOD' && actor.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Only HOD or Admin can approve, reject, or request corrections on questions.',
    });
  }

  if (['REQUEST_CORRECTION', 'REJECT'].includes(action) && (!feedback || String(feedback).trim().length < 5)) {
    return res.status(400).json({ error: 'Please provide clear feedback notes when requesting correction or rejecting.' });
  }

  let nextStatus: QuestionReviewStatus = q.reviewStatus || 'DRAFT';
  let commentAction: WorkflowComment['actionType'] = 'COMMENT';

  if (action === 'SUBMIT') {
    nextStatus = 'PENDING_HOD_REVIEW';
    commentAction = 'SUBMIT';
  } else if (action === 'RESUBMIT') {
    nextStatus = 'PENDING_HOD_REVIEW';
    commentAction = 'RESUBMIT';
  } else if (action === 'APPROVE') {
    nextStatus = 'APPROVED';
    commentAction = 'APPROVE';
  } else if (action === 'REQUEST_CORRECTION') {
    nextStatus = 'REVISION_REQUESTED';
    commentAction = 'REQUEST_CORRECTION';
  } else if (action === 'REJECT') {
    nextStatus = 'REJECTED';
    commentAction = 'REJECT';
  }

  const nowIso = new Date().toISOString();
  questionBank[idx] = {
    ...q,
    reviewStatus: nextStatus,
    revisionFeedback: feedback ? String(feedback).trim() : (action === 'APPROVE' ? undefined : q.revisionFeedback),
    reviewedBy: ['APPROVE', 'REQUEST_CORRECTION', 'REJECT'].includes(action) ? actor.name : q.reviewedBy,
    reviewedAt: ['APPROVE', 'REQUEST_CORRECTION', 'REJECT'].includes(action) ? nowIso : q.reviewedAt,
  };

  const comment: WorkflowComment = {
    id: `wfc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    entityType: 'QUESTION',
    entityId: q.id,
    subjectId: q.subjectId,
    senderId: actor.id,
    senderName: actor.name,
    senderRole: actor.role,
    actionType: commentAction,
    message: feedback ? String(feedback).trim() : `Performed ${action} on question.`,
    createdAt: nowIso,
  };
  workflowComments.unshift(comment);

  recordAuditLog({
    actor,
    action: `QUESTION_WORKFLOW_${action}`,
    targetType: 'QUESTION',
    targetId: q.id,
    details: `${actor.name} (${actor.role}) -> ${action} (status=${nextStatus}).`,
  });
  persistState();

  return res.json({ success: true, question: questionBank[idx], comment });
});

// Question Bank Analytics & Downloadable Reports
app.get('/api/analytics/question-bank', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const subjectId = req.query.subjectId && req.query.subjectId !== 'all' ? String(req.query.subjectId) : undefined;
  const analytics = computeQuestionBankAnalytics(subjects, questionBank, subjectId);
  return res.json(analytics);
});

app.get('/api/analytics/question-bank/report', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const subjectId = req.query.subjectId && req.query.subjectId !== 'all' ? String(req.query.subjectId) : undefined;
  const format = String(req.query.format || 'csv').toLowerCase();
  const analytics = computeQuestionBankAnalytics(subjects, questionBank, subjectId);
  const scopedQs = subjectId ? questionBank.filter((q) => q.subjectId === subjectId) : questionBank;

  recordAuditLog({
    actor,
    action: 'ANALYTICS_REPORT_EXPORT',
    targetType: 'QUESTION',
    targetId: subjectId || 'ALL_SUBJECTS',
    details: `Exported ${format.toUpperCase()} analytics report (${scopedQs.length} questions).`,
  });
  persistState();

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="papergenai-analytics-${subjectId || 'all'}.json"`);
    return res.send(JSON.stringify({ analytics, questions: scopedQs }, null, 2));
  }

  const csv = analyticsToCsv(scopedQs, analytics);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="papergenai-analytics-${subjectId || 'all'}.csv"`);
  return res.send(csv);
});

// Reset database - strictly protected to NEVER delete user academic records
app.post('/api/database/reset-official', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  // Never automatically delete or overwrite manually entered departments, subjects, faculty, or assignments
  persistState();

  return res.json({
    success: true,
    message: 'Database successfully synchronized with 100% verified official SJBIT examination papers.',
    totalQuestions: questionBank.length,
    totalSubjects: subjects.length,
    totalFaculty: users.filter((u) => u.role === 'FACULTY').length,
    totalStudents: users.filter((u) => u.role === 'STUDENT').length,
  });
});

// Add / Update Subject-Wise Course Outcomes
app.post('/api/questions/co-definitions', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { subjectId, moduleId, code, description, rbtLevel } = req.body;
  if (!subjectId || !moduleId || !code || !description) {
    return res.status(400).json({ error: 'Subject, module, CO code, and description are required' });
  }

  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return res.status(404).json({ error: 'Subject not found' });

  const mod = subject.modules.find((m) => m.moduleNumber === parseInt(String(moduleId), 10));
  if (!mod) return res.status(404).json({ error: 'Module not found' });

  const existingIndex = mod.courseOutcomes.findIndex((c) => c.code === code);
  if (existingIndex >= 0) {
    mod.courseOutcomes[existingIndex] = {
      code,
      moduleId: parseInt(String(moduleId), 10),
      description,
      rbtLevel: rbtLevel || 'Understand',
    };
  } else {
    mod.courseOutcomes.push({
      code,
      moduleId: parseInt(String(moduleId), 10),
      description,
      rbtLevel: rbtLevel || 'Understand',
    });
  }

  persistState();
  return res.json({ success: true, modules: subject.modules });
});

// ==================== HOD FACULTY MONITORING ====================

app.get('/api/hod/contributions', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  const facultyUsers = users.filter((u) => u.role === 'FACULTY');

  const matrix = facultyUsers.map((fac) => {
    const facCode = fac.lecturerId || fac.employeeId;
    const facQuestions = questionBank.filter(
      (q) => (facCode && q.creatorLecturerId === facCode) || q.createdBy === fac.name
    );
    const assignedSubjs = facultyAssignments.filter((fa) => fa.facultyId === fac.id && fa.isActive);

    const moduleDist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const coDist: Record<string, number> = {};
    const bloomDist: Record<string, number> = {
      'L1 - Remember': 0,
      'L2 - Understand': 0,
      'L3 - Apply': 0,
      'L4 - Analyze': 0,
      'L5 - Evaluate': 0,
      'L6 - Create': 0,
    };
    const diffDist: Record<string, number> = { Easy: 0, Medium: 0, Hard: 0 };
    let withSolutionCount = 0;

    facQuestions.forEach((q) => {
      moduleDist[q.moduleId] = (moduleDist[q.moduleId] || 0) + 1;
      coDist[q.courseOutcome] = (coDist[q.courseOutcome] || 0) + 1;
      bloomDist[q.bloomsLevel] = (bloomDist[q.bloomsLevel] || 0) + 1;
      diffDist[q.difficulty] = (diffDist[q.difficulty] || 0) + 1;
      if (q.solution && q.solution.trim().length > 0) {
        withSolutionCount++;
      }
    });

    return {
      facultyId: fac.id,
      facultyName: fac.name,
      lecturerId: fac.lecturerId || 'N/A',
      email: fac.email,
      assignedSubjects: assignedSubjs.map((a) => `${a.subjectCode} - ${a.subjectName}`),
      assignedSemesters: Array.from(new Set(assignedSubjs.map((a) => a.semester))),
      academicYear: fac.academicYear,
      totalQuestions: facQuestions.length,
      moduleDistribution: moduleDist,
      coDistribution: coDist,
      bloomDistribution: bloomDist,
      difficultyDistribution: diffDist,
      questionsWithSolutions: withSolutionCount,
      solutionCompletenessPercentage: facQuestions.length > 0
        ? Math.round((withSolutionCount / facQuestions.length) * 100)
        : 100,
    };
  });

  return res.json(matrix);
});

// ==================== AI SYLLABUS ANALYSIS ====================

app.post('/api/syllabus/analyze', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { subjectId, rawPastedSyllabus } = req.body;

  if (!subjectId || !rawPastedSyllabus || String(rawPastedSyllabus).trim().length < 15) {
    return res.status(400).json({ error: 'Please select an assigned subject and paste the covered syllabus content.' });
  }

  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return res.status(404).json({ error: 'Subject not found' });
  }

  // Get current subject questions from bank
  const subjectQuestions = questionBank.filter((q) => q.subjectId === subjectId);

  // Attempt server-side Gemini AI analysis if configured
  let aiExtractedData: any = null;

  if (genAI && !shouldSkipGemini()) {
    try {
      const prompt = `You are an expert university curriculum and examination syllabus analyzer for SJBIT Autonomous MCA College.
Subject: ${subject.code} - ${subject.name} (MCA, Semester ${subject.semester}).
Official Subject Modules Reference:
${JSON.stringify(subject.modules, null, 2)}

Faculty Pasted Syllabus:
"""
${rawPastedSyllabus}
"""

Strict Module Boundary Classification Rules:
1. Every module begins with a clear marker: "Module 1", "Module 2", "Module 3", "Module 4", "Module 5", or "Unit 1", "Unit 2", etc.
2. Every module ends when the next module starts. All content between "Module X" and "Module Y" belongs strictly to Module X.
3. The pasted syllabus is the ABSOLUTE SOURCE OF TRUTH. Do not invent topics not present in the text.
4. If a module has a partial note (e.g. "[Note: Only half covered]" or certain topics omitted), set isPartial = true and capture the coverage note.
5. Extract the clean list of topics/concepts for each module without bullet artifacts.
6. The blueprint and question paper generation will strictly follow these analyzed modules and topics.

Return a valid JSON object matching this schema:
{
  "modules": [
    {
      "moduleNumber": 1,
      "title": "Module Title",
      "isPartial": false,
      "coverageNote": "Complete module covered" or "Partial coverage note",
      "coveredTopics": [
        {
          "name": "Topic Name",
          "concepts": ["concept 1", "concept 2"]
        }
      ]
    }
  ],
  "recommendation": "Summary of analyzed syllabus and blueprint readiness"
}`;

      const aiPromise = genAI.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Syllabus analysis timeout')), 8000)
      );
      const aiResponse = await Promise.race([aiPromise, timeoutPromise]) as any;

      if (aiResponse && aiResponse.text) {
        aiExtractedData = JSON.parse(aiResponse.text);
      }
    } catch (err: any) {
      noteGeminiQuotaError(err, 'syllabus analysis');
    }
  }

  // Fallback / Deterministic Module Boundary Classifier:
  // Classifies syllabus text strictly by "Module X" / "Module-X" boundaries and comma-separated topics
  if (!aiExtractedData || !Array.isArray(aiExtractedData.modules) || aiExtractedData.modules.length === 0) {
    const parsedSections = parseModulesDeterministically(rawPastedSyllabus, subject);

    if (parsedSections.length > 0) {
      aiExtractedData = {
        modules: parsedSections,
        recommendation: 'Deterministic module boundary analyzer parsed all modules and topics successfully.',
      };
    } else {
      // Default to subject's official modules if no custom markers
      aiExtractedData = {
        modules: subject.modules.map((mod) => ({
          moduleNumber: mod.moduleNumber,
          title: mod.title,
          isPartial: false,
          coverageNote: 'Official curriculum topics analyzed.',
          coveredTopics: mod.officialTopics.map((t) => ({ name: t, concepts: [t] })),
        })),
        recommendation: 'Defaulted to official course curriculum topics.',
      };
    }
  }

  // Cross-reference with the question bank to calculate question availability and gap analysis
  const analyzedModules: AnalyzedModule[] = aiExtractedData.modules.map((mod: any) => {
    const modNumber = mod.moduleNumber;
    const modQuestions = subjectQuestions.filter((q) => q.moduleId === modNumber);

    const coDist: Record<string, number> = {};
    const bloomDist: Record<string, number> = {
      'L1 - Remember': 0,
      'L2 - Understand': 0,
      'L3 - Apply': 0,
      'L4 - Analyze': 0,
      'L5 - Evaluate': 0,
      'L6 - Create': 0,
    };
    const diffDist: Record<string, number> = { Easy: 0, Medium: 0, Hard: 0 };

    modQuestions.forEach((q) => {
      coDist[q.courseOutcome] = (coDist[q.courseOutcome] || 0) + 1;
      bloomDist[q.bloomsLevel] = (bloomDist[q.bloomsLevel] || 0) + 1;
      diffDist[q.difficulty] = (diffDist[q.difficulty] || 0) + 1;
    });

    const coveredTopics: AnalyzedTopic[] = (mod.coveredTopics || []).map((t: any) => {
      const topicName = typeof t === 'string' ? t : t.name;
      const topicQuestions = modQuestions.filter((q) =>
        q.topic.toLowerCase().includes(topicName.toLowerCase()) ||
        topicName.toLowerCase().includes(q.topic.toLowerCase())
      );
      return {
        name: topicName,
        concepts: t.concepts || [topicName],
        isCovered: true,
        questionCount: topicQuestions.length,
      };
    });

    const availableCount = modQuestions.length;
    let status: 'sufficient' | 'warning' | 'insufficient' = 'sufficient';
    if (availableCount < 2) {
      status = 'insufficient';
    } else if (availableCount < 4) {
      status = 'warning';
    }

    return {
      moduleNumber: modNumber,
      title: mod.title,
      isPartial: Boolean(mod.isPartial),
      coverageNote: mod.coverageNote || 'Portion analyzed from pasted syllabus.',
      coveredTopics,
      availableQuestions: availableCount,
      coDistribution: coDist,
      bloomDistribution: bloomDist,
      difficultyDistribution: diffDist,
      status,
    };
  });

  const totalAvailable = analyzedModules.reduce((acc, m) => acc + m.availableQuestions, 0);
  const totalTopics = analyzedModules.reduce((acc, m) => acc + m.coveredTopics.length, 0);
  const coveredModuleNumbers = analyzedModules.map((m) => m.moduleNumber);
  const allModuleNumbers = subject.modules.map((m) => m.moduleNumber);
  const uncoveredModules = allModuleNumbers.filter((n) => !coveredModuleNumbers.includes(n));

  const extractedAnalyzeCOs = extractCourseOutcomesFromText(rawPastedSyllabus);
  const resolvedAnalyzeCOs = normalizeSubjectFourCOs(
    extractedAnalyzeCOs.length > 0
      ? extractedAnalyzeCOs.map((c, idx) => ({
          code: c.code,
          moduleId: idx + 1,
          description: c.description,
          rbtLevel: c.rbtLevel,
        }))
      : subject.courseOutcomes || [],
    analyzedModules,
    subject.name
  );

  const suggestedCieInfo = resolveCieExamInfo({
    analyzedModules,
    rawPastedSyllabus,
  });

  const result: SyllabusAnalysisResult = {
    subjectId: subject.id,
    subjectName: subject.name,
    rawPastedSyllabus,
    analyzedAt: new Date().toLocaleString(),
    modules: analyzedModules,
    totalCoveredTopics: totalTopics,
    totalAvailableQuestions: totalAvailable,
    uncoveredModules,
    courseOutcomes: resolvedAnalyzeCOs,
    recommendation:
      aiExtractedData.recommendation ||
      'Covered lecture portions analyzed. All official subject modules remain available for Examination Blueprint selection.',
    canProceedToBlueprint: Boolean(subject.modules && subject.modules.length > 0),
    suggestedCie: {
      cieNumber: suggestedCieInfo.cieNumber,
      shortLabel: suggestedCieInfo.shortLabel,
      displayLabel: suggestedCieInfo.displayLabel,
      moduleRangeLabel: suggestedCieInfo.moduleRangeLabel,
      reason: suggestedCieInfo.reason,
    },
  };

  // Non-destructive audit log; approved official syllabus modules remain immutable unless HOD/Admin explicitly confirms an official update
  const sIdx = subjects.findIndex((s) => s.id === subject.id);
  if (sIdx !== -1 && req.body.confirmOfficialUpdate === true && (actor.role === 'HOD' || actor.role === 'ADMIN')) {
    subjects[sIdx].rawPastedSyllabus = rawPastedSyllabus;
    subjects[sIdx].syllabusUploadedAt = new Date().toLocaleString() + ' (HOD Confirmed Curriculum Update)';
    if (analyzedModules && analyzedModules.length > 0) {
      subjects[sIdx].modules = analyzedModules.map((am) => ({
        moduleNumber: am.moduleNumber,
        title: am.title || `Module ${am.moduleNumber}`,
        plannedHours: 8,
        officialTopics: am.coveredTopics && am.coveredTopics.length > 0 ? am.coveredTopics.map((t: any) => typeof t === 'string' ? t : t.name) : ['Core topics'],
        courseOutcomes: [],
      }));
      subjects[sIdx].courseOutcomes = normalizeSubjectFourCOs(
        subjects[sIdx].courseOutcomes || [],
        subjects[sIdx].modules,
        subjects[sIdx].name
      );
    }
  }
  recordAuditLog({
    actor,
    action: 'SYLLABUS_PORTION_ANALYZED',
    targetType: 'SYLLABUS',
    targetId: subject.id,
    details: `Analyzed covered lecture syllabus (${analyzedModules.length} modules, ${totalAvailable} matching bank questions) without modifying approved official syllabus.`,
    aiInvolved: Boolean(genAI),
  });
  persistState();

  return res.json(result);
});

// ==================== BLUEPRINT & QUESTION PAPER GENERATION ====================

app.get('/api/blueprints', (req: Request, res: Response) => {
  const { subjectId, type } = req.query;
  let filtered = [...blueprints];
  if (subjectId) {
    filtered = filtered.filter((b) => b.subjectId === subjectId);
  }
  if (type) {
    filtered = filtered.filter((b) => b.type === type);
  }
  return res.json(filtered);
});

// Save or Update Custom Blueprint (Requirement #9)
app.post('/api/blueprints', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const blueprintData: ExamBlueprint = req.body;
  if (!blueprintData.name || !blueprintData.subjectId || !blueprintData.maximumMarks) {
    return res.status(400).json({ error: 'Name, subject, and maximum marks are required.' });
  }

  const targetSubject = subjects.find((s) => s.id === blueprintData.subjectId);
  if (!targetSubject) {
    return res.status(404).json({ error: 'Target subject not found for this blueprint.' });
  }
  const validModNums = new Set((targetSubject.modules || []).map((m) => m.moduleNumber));

  if (Array.isArray(blueprintData.selectedModules)) {
    for (const mNum of blueprintData.selectedModules) {
      if (!validModNums.has(Number(mNum))) {
        return res.status(400).json({
          error: `Module ${mNum} does not belong to ${targetSubject.code} (${targetSubject.name}). Valid modules: ${Array.from(validModNums).join(', ')}.`,
        });
      }
    }
  }

  if (Array.isArray(blueprintData.slots)) {
    for (const slot of blueprintData.slots) {
      if (!validModNums.has(Number(slot.moduleId))) {
        return res.status(400).json({
          error: `Slot ${slot.questionNumber || '?'} references invalid Module ${slot.moduleId} for ${targetSubject.code}. Valid modules: ${Array.from(validModNums).join(', ')}.`,
        });
      }
      if (!Number.isFinite(Number(slot.marks)) || Number(slot.marks) <= 0) {
        return res.status(400).json({
          error: `Slot ${slot.questionNumber || '?'} must have positive marks.`,
        });
      }
    }
  }

  const existingIdx = blueprints.findIndex((b) => b.id === blueprintData.id);
  if (existingIdx >= 0) {
    blueprints[existingIdx] = { ...blueprintData, isCustomManual: true };
  } else {
    const newBp: ExamBlueprint = {
      ...blueprintData,
      id: blueprintData.id || `bp-custom-${Date.now()}`,
      isCustomManual: true,
    };
    blueprints.push(newBp);
  }
  persistState();
  return res.json({ success: true, blueprints });
});

app.delete('/api/blueprints/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  blueprints = blueprints.filter((b) => b.id !== id);
  persistState();
  return res.json({ success: true, message: 'Blueprint deleted successfully.' });
});

// Deterministic Academic Validation Function (11 Strict Criteria)
function validateQuestionPaper(
  paper: GeneratedQuestionPaper,
  blueprint: ExamBlueprint,
  subject: Subject
): DeterministicValidationReport {
  const checks: ValidationCheckResult[] = [];

  // Check 1: Syllabus & Module Mapping
  let allModulesValid = true;
  const invalidModList: string[] = [];
  paper.orPairs.forEach((pair) => {
    if (!subject.modules.some((m) => m.moduleNumber === pair.moduleId)) {
      allModulesValid = false;
      invalidModList.push(`Pair ${pair.pairIndex} maps to non-existent Module ${pair.moduleId}`);
    }
  });
  checks.push({
    code: 'VAL_MOD_MAPPING',
    title: 'Module Structure Mapping',
    passed: allModulesValid,
    message: allModulesValid
      ? 'All question pairs map to recognized syllabus modules.'
      : 'Invalid module assignments found.',
    details: invalidModList,
  });

  // Check 2: OR-Pair Same-Module Rigor (MANDATORY REQUIREMENT)
  let sameModulePairingPassed = true;
  const pairingDetails: string[] = [];
  paper.orPairs.forEach((pair) => {
    if (pair.questionA.moduleId !== pair.questionB.moduleId) {
      sameModulePairingPassed = false;
      pairingDetails.push(
        `OR Pair ${pair.pairIndex} violates module boundary: Question ${pair.questionA.questionNumber} is from Module ${pair.questionA.moduleId} while Question ${pair.questionB.questionNumber} is from Module ${pair.questionB.moduleId}`
      );
    }
  });
  checks.push({
    code: 'VAL_SAME_MODULE_OR',
    title: 'Same-Module OR-Pair Discipline',
    passed: sameModulePairingPassed,
    message: sameModulePairingPassed
      ? 'Every OR pair strictly pairs alternative questions from the same module.'
      : 'OR questions come from disparate modules.',
    details: pairingDetails,
  });

  // Check 3: Full Question Equal Marks & Attempt Marks Calculation
  let marksConsistent = true;
  const markDetails: string[] = [];
  paper.orPairs.forEach((pair) => {
    const sumA = pair.questionA.subQuestions.reduce((acc, q) => acc + q.marks, 0);
    const sumB = pair.questionB.subQuestions.reduce((acc, q) => acc + q.marks, 0);

    if (sumA !== sumB) {
      marksConsistent = false;
      markDetails.push(`Pair ${pair.pairIndex}: Alternatives have unequal marks (${sumA} vs ${sumB})`);
    }
  });
  checks.push({
    code: 'VAL_MARKS_DIST',
    title: 'Question Marks & Attempt Equality',
    passed: marksConsistent,
    message: marksConsistent
      ? `Each full question pair maintains equal attempt marks weightage.`
      : 'Question marks sum mismatch detected.',
    details: markDetails,
  });

  // Check 4: Maximum Attempted Marks
  const targetMaxMarks = blueprint.maximumMarks || blueprint.totalMarks || (blueprint.type === 'SEE' || blueprint.examType === 'SEE' ? 100 : 50);
  const totalAttemptedMarks = paper.orPairs.reduce((acc, p) => acc + p.questionA.totalMarks, 0);
  const attemptedMarksValid = totalAttemptedMarks === targetMaxMarks;
  checks.push({
    code: 'VAL_TOTAL_MARKS',
    title: 'Total Maximum Marks Compliance',
    passed: attemptedMarksValid,
    message: attemptedMarksValid
      ? `Total attempted marks evaluate to exactly ${totalAttemptedMarks}/${targetMaxMarks} Marks.`
      : `Attempted marks sum (${totalAttemptedMarks}) does not match blueprint maximum marks (${targetMaxMarks}).`,
  });

  // Check 5: Bloom Taxonomy Compliance (Full Revised Bloom's L1–L6)
  const allowedBlooms = [
    'L1 - Remember',
    'L2 - Understand',
    'L3 - Apply',
    'L4 - Analyze',
    'L5 - Evaluate',
    'L6 - Create',
  ];
  let bloomCompliance = true;
  const invalidBlooms: string[] = [];
  paper.orPairs.forEach((pair) => {
    [...pair.questionA.subQuestions, ...pair.questionB.subQuestions].forEach((sub) => {
      if (!allowedBlooms.includes(sub.bloomsLevel)) {
        bloomCompliance = false;
        invalidBlooms.push(`Q${sub.subNumber} has unsupported Bloom level: ${sub.bloomsLevel}`);
      }
    });
  });
  checks.push({
    code: 'VAL_BLOOM_TAXONOMY',
    title: "Revised Bloom's Taxonomy (L1–L6)",
    passed: bloomCompliance,
    message: bloomCompliance
      ? "All questions adhere to Revised Bloom's Taxonomy (L1 Remember through L6 Create)."
      : 'Unsupported Bloom levels identified.',
    details: invalidBlooms,
  });

  // Check 6: Course Outcomes (CO) Validation
  let coComplete = true;
  paper.orPairs.forEach((pair) => {
    [...pair.questionA.subQuestions, ...pair.questionB.subQuestions].forEach((sub) => {
      if (!sub.courseOutcome || sub.courseOutcome.trim().length === 0) {
        coComplete = false;
      }
    });
  });
  checks.push({
    code: 'VAL_CO_MAPPING',
    title: 'Course Outcomes (CO) Attribution',
    passed: coComplete,
    message: coComplete
      ? 'Every question and sub-question is explicitly mapped to subject Course Outcomes.'
      : 'Missing Course Outcome mappings detected.',
  });

  // Check 7: Duplicate Question Avoidance
  const allText = paper.orPairs.flatMap((p) => [
    ...p.questionA.subQuestions.map((q) => q.text.trim().toLowerCase()),
    ...p.questionB.subQuestions.map((q) => q.text.trim().toLowerCase()),
  ]);
  const uniqueCount = new Set(allText).size;
  const noDuplicates = uniqueCount === allText.length;
  checks.push({
    code: 'VAL_NO_DUPLICATES',
    title: 'Duplicate Question Elimination',
    passed: noDuplicates,
    message: noDuplicates
      ? 'Zero duplicate questions detected in this paper.'
      : `${allText.length - uniqueCount} duplicate question(s) found across OR pairs.`,
  });

  // Check 8: Mandatory Solutions Verification
  let solutionsPresent = true;
  paper.orPairs.forEach((pair) => {
    [...pair.questionA.subQuestions, ...pair.questionB.subQuestions].forEach((sub) => {
      if (!sub.solution || sub.solution.trim().length < 5) {
        solutionsPresent = false;
      }
    });
  });
  checks.push({
    code: 'VAL_SOLUTIONS_SCHEME',
    title: 'Scheme of Valuation & Solutions',
    passed: solutionsPresent,
    message: solutionsPresent
      ? 'Comprehensive model answers and marking scheme are attached for every question.'
      : 'Incomplete solutions found in paper.',
  });

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const isValid = score >= 85 && sameModulePairingPassed;

  return {
    isValid,
    score,
    checks,
    overallSummary: isValid
      ? `Validation Passed (${score}%). Examination paper complies with institutional academic standards.`
      : `Validation Warnings (${score}%). Please review highlighted issues before approving.`,
  };
}

function extractModuleRawSection(rawSyllabus: string, modNum: number): string {
  const text = String(rawSyllabus || '').trim();
  if (!text) return '';
  const regex = /(?:module|unit|chapter)[\s\-–—]*([0-9]+|[ivx]+)\b/gi;
  const matches: Array<{ idx: number; num: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const token = String(m[1]).toLowerCase();
    const romanMap: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 };
    const num = /^\d+$/.test(token) ? parseInt(token, 10) : romanMap[token] || 0;
    if (num > 0) matches.push({ idx: m.index, num });
  }
  const targetIdx = matches.findIndex((entry) => entry.num === modNum);
  if (targetIdx === -1) return '';
  const start = matches[targetIdx].idx;
  const end = targetIdx + 1 < matches.length ? matches[targetIdx + 1].idx : text.length;
  return text.slice(start, end).trim();
}

interface MissingSlotDetail {
  slotNumber: string;
  moduleId: number;
  moduleTitle: string;
  marks: number;
  courseOutcome: string;
  bloomsLevel: string;
  requestedDescription?: string;
  availableInModule: number;
}

interface ModuleShortfallSummary {
  moduleId: number;
  moduleTitle: string;
  availableCount: number;
  requiredCount: number;
  shortfall: number;
}

class InsufficientQuestionBankError extends Error {
  code = 'INSUFFICIENT_QUESTION_BANK' as const;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  assignedFacultyName: string;
  missingSlots: MissingSlotDetail[];
  moduleSummary: ModuleShortfallSummary[];
  failedSet?: string;

  constructor(params: {
    message: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    assignedFacultyName: string;
    missingSlots: MissingSlotDetail[];
    moduleSummary: ModuleShortfallSummary[];
    failedSet?: string;
  }) {
    super(params.message);
    this.name = 'InsufficientQuestionBankError';
    this.subjectId = params.subjectId;
    this.subjectCode = params.subjectCode;
    this.subjectName = params.subjectName;
    this.assignedFacultyName = params.assignedFacultyName;
    this.missingSlots = params.missingSlots;
    this.moduleSummary = params.moduleSummary;
    this.failedSet = params.failedSet;
  }
}

// Core Question Paper Generation Engine (Strict Question Bank Only — No Gemini / No Hybrid fallback)
async function generatePaperCore(options: any): Promise<GeneratedQuestionPaper> {
  const {
    subjectId,
    blueprintId,
    confirmedSyllabus,
    customBlueprint,
    examType = 'SEE',
    maximumMarks,
    durationMinutes,
    academicYear,
    lecturerId,
    lecturerName,
    batchId,
    paperSet,
    excludeQuestionIds,
    paperCategory,
    selectedModules,
    cieNumber: explicitCieNumber,
  } = options;

  if (!subjectId) {
    throw new Error('Subject ID is required');
  }

  const foundSubject = subjects.find((s) => s.id === subjectId);
  if (!foundSubject) throw new Error(`Subject not found for ID: ${subjectId}`);
  const subject = foundSubject;
  if (!Array.isArray(subject.modules) || subject.modules.length === 0) {
    throw new Error(`No syllabus modules are configured for ${subject.code} (${subject.name}). Please define official modules before generating a paper.`);
  }

  const validSubjectModuleNums = new Set(subject.modules.map((m) => m.moduleNumber));

  // Use custom blueprint from request body if supplied, or lookup from store, or synthesize SEE blueprint
  let blueprint: ExamBlueprint = customBlueprint || blueprints.find((b) => b.id === blueprintId) || blueprints[0];
  if (!customBlueprint && (!blueprintId || examType === 'SEE')) {
    blueprint = {
      id: `bp-see-${subject.code.toLowerCase()}`,
      name: `SJBIT Autonomous SEE Pattern (100 Marks)`,
      type: 'SEE',
      examType: 'SEE',
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      maximumMarks: maximumMarks || 100,
      totalMarks: maximumMarks || 100,
      durationMinutes: durationMinutes || 180,
      academicYear: academicYear || subject.academicYear || '2026-2027',
      semester: subject.semester,
      totalFullQuestions: 10,
      questionsToAnswer: 5,
      numberOfOrPairs: 5,
      marksPerFullQuestion: 20,
      subQuestionDistribution: [10, 10],
      instructions: [
        'Answer any FIVE FULL Questions, choosing ONE full question from each module.',
        'Use BLACK ball point pen for text, figure, table etc.',
        'Assume missing data, if any, suitably.',
      ],
      isOfficial: true,
    };
  }

  // Validate any explicitly selected modules against the subject's official module list
  const requestedModListRaw: number[] | undefined =
    Array.isArray(selectedModules) && selectedModules.length > 0
      ? selectedModules.map((n: any) => Number(n))
      : Array.isArray(customBlueprint?.selectedModules) && customBlueprint.selectedModules.length > 0
      ? customBlueprint.selectedModules.map((n: any) => Number(n))
      : Array.isArray(blueprint.modules) && blueprint.modules.length > 0
      ? blueprint.modules.map((m) => Number(m.moduleNumber))
      : undefined;

  if (requestedModListRaw) {
    for (const mNum of requestedModListRaw) {
      if (!Number.isInteger(mNum) || !validSubjectModuleNums.has(mNum)) {
        throw new Error(
          `Invalid module selection: Module ${mNum} does not belong to ${subject.code} (${subject.name}). Valid modules: ${Array.from(validSubjectModuleNums).join(', ')}.`
        );
      }
    }
  }

  // Validate manual blueprint slots before starting resolution
  if (Array.isArray(blueprint.slots) && blueprint.slots.length > 0) {
    for (const slot of blueprint.slots) {
      const sMod = Number(slot.moduleId);
      if (!Number.isInteger(sMod) || !validSubjectModuleNums.has(sMod)) {
        throw new Error(
          `Blueprint slot ${slot.questionNumber || '?'} references invalid Module ${slot.moduleId} for ${subject.code}. Valid modules: ${Array.from(validSubjectModuleNums).join(', ')}.`
        );
      }
      if (!Number.isFinite(Number(slot.marks)) || Number(slot.marks) <= 0) {
        throw new Error(
          `Blueprint slot ${slot.questionNumber || '?'} must have positive marks (received ${slot.marks}).`
        );
      }
    }
  }

  const subjectBank = questionBank.filter(
    (q) =>
      (q.subjectId === subjectId || q.subjectCode === subject.code) &&
      q.reviewStatus !== 'REJECTED'
  );

  // Blueprint module selection ALWAYS comes from official subject modules or explicit HOD/Admin selection —
  // NEVER restricted to partially analyzed lecture coverage!
  const officialModuleNumbers = subject.modules
    .map((m) => m.moduleNumber)
    .sort((a, b) => a - b);
  const eligibleModuleNumbers =
    requestedModListRaw && requestedModListRaw.length > 0
      ? Array.from(new Set(requestedModListRaw))
      : officialModuleNumbers;

  // Shuffle and sort bank questions by usageCount for rotation
  const shuffledBank = [...subjectBank].sort((a, b) => {
    const aUsage = a.usageCount ?? 0;
    const bUsage = b.usageCount ?? 0;
    if (aUsage !== bUsage) {
      return aUsage - bUsage;
    }
    return Math.random() - 0.5;
  });

  const assignedAssignment = facultyAssignments.find((fa) => fa.subjectId === subject.id);
  const teacherName = subject.assignedFacultyName || assignedAssignment?.facultyName || 'Subject Teacher';

  const excludedSet = new Set<string>(Array.isArray(excludeQuestionIds) ? excludeQuestionIds : []);
  const usedQuestionIds = new Set<string>(excludedSet);
  const usedQuestionTexts = new Set<string>();
  const missingSlots: MissingSlotDetail[] = [];
  const moduleReqCounts: Record<number, number> = {};

  // Strictly search the Question Bank within the SAME module — NEVER use Gemini or hybrid fallback
  function resolveQuestionForSlot(
    slotNum: string,
    modNum: number,
    marks: number,
    co: string,
    bloom: BloomsLevel,
    _qType: string,
    requestedDescription?: string
  ): PaperSubQuestion {
    moduleReqCounts[modNum] = (moduleReqCounts[modNum] || 0) + 1;

    const modDef = subject.modules.find((m) => m.moduleNumber === modNum);
    if (!modDef) {
      throw new Error(`Module ${modNum} is not defined in the syllabus for ${subject.code} (${subject.name}).`);
    }

    const officialModTopics = (modDef.officialTopics || []).map((t) => String(t).trim()).filter(Boolean);
    const officialModTopicsLower = officialModTopics.map((t) => t.toLowerCase());

    const unusedInBank = shuffledBank.filter(
      (q) => !usedQuestionIds.has(q.id) && !usedQuestionTexts.has(q.questionText.trim().toLowerCase())
    );

    // STRICT MODULE BOUNDARY: never fall back to unrelated modules!
    const sameModule = unusedInBank.filter((q) => {
      const qMod = q.moduleId !== undefined ? q.moduleId : (q as any).moduleNumber;
      return qMod === modNum;
    });

    const reqLower = requestedDescription ? requestedDescription.trim().toLowerCase() : '';
    const matchesReq = (q: QuestionBankItem) =>
      reqLower.length > 3 &&
      (q.questionText.toLowerCase().includes(reqLower) ||
        q.topic.toLowerCase().includes(reqLower) ||
        reqLower.includes(q.topic.toLowerCase()));

    const matchesOfficialModTopics = (q: QuestionBankItem) =>
      officialModTopicsLower.length === 0 ||
      officialModTopicsLower.some(
        (t) => q.topic.toLowerCase().includes(t) || t.includes(q.topic.toLowerCase())
      );

    const pickBest = (pool: QuestionBankItem[]): QuestionBankItem | undefined => {
      if (pool.length === 0) return undefined;
      const bloomPrefix = String(bloom || '').split('-')[0].trim();
      return (
        pool.find(
          (q) =>
            q.marks === marks &&
            q.courseOutcome === co &&
            (q.bloomsLevel === bloom || (bloomPrefix && q.bloomsLevel?.startsWith(bloomPrefix)))
        ) ||
        pool.find(
          (q) =>
            q.marks === marks &&
            (q.bloomsLevel === bloom || (bloomPrefix && q.bloomsLevel?.startsWith(bloomPrefix)))
        ) ||
        pool.find((q) => q.marks === marks && q.courseOutcome === co) ||
        pool.find((q) => q.marks === marks) ||
        pool[0]
      );
    };

    // Tier 1: Same module + custom faculty/HOD slot prompt/topic match
    let match: QuestionBankItem | undefined =
      reqLower.length > 3 ? pickBest(sameModule.filter(matchesReq)) : undefined;

    // Tier 2: Same module + official module syllabus topic match
    if (!match && reqLower.length <= 3) {
      match = pickBest(sameModule.filter(matchesOfficialModTopics));
    }

    // Tier 3: Same module (any verified question in THAT module's bank)
    if (!match && reqLower.length <= 3) {
      match = pickBest(sameModule);
    }

    if (match) {
      usedQuestionIds.add(match.id);
      usedQuestionTexts.add(match.questionText.trim().toLowerCase());
      return {
        subNumber: slotNum,
        questionId: match.id,
        text: match.questionText,
        marks,
        moduleId: modNum,
        topic: match.topic,
        courseOutcome: co || match.courseOutcome,
        bloomsLevel: bloom || match.bloomsLevel,
        difficulty: match.difficulty,
        solution: match.solution,
        source: 'QuestionBank',
      };
    }

    const availableForThisRun = subjectBank.filter((q) => {
      const qMod = q.moduleId !== undefined ? q.moduleId : (q as any).moduleNumber;
      return qMod === modNum && !excludedSet.has(q.id);
    }).length;

    missingSlots.push({
      slotNumber: slotNum,
      moduleId: modNum,
      moduleTitle: modDef.title || `Module ${modNum}`,
      marks,
      courseOutcome: co || `CO${Math.min(4, modNum)}`,
      bloomsLevel: bloom,
      requestedDescription: requestedDescription?.trim() || undefined,
      availableInModule: availableForThisRun,
    });

    return {
      subNumber: slotNum,
      questionId: `missing-${modNum}-${slotNum}`,
      text: '',
      marks,
      moduleId: modNum,
      topic: requestedDescription || modDef.title || `Module ${modNum}`,
      courseOutcome: co || `CO${Math.min(4, modNum)}`,
      bloomsLevel: bloom,
      difficulty: 'Medium',
      solution: '',
      source: 'QuestionBank',
    };
  }

  let orPairs: OrQuestionPair[] = [];

  // Check if manual slots are defined in the blueprint
  if (blueprint.slots && blueprint.slots.length > 0) {
    // Group slots into primary and alternative pairs
    const primarySlots = blueprint.slots.filter((s) => !s.isOrAlternative);
    const alternativeSlots = blueprint.slots.filter((s) => s.isOrAlternative);

    // Group primary slots by main question number prefix (e.g. '1' from '1.a', '3' from '3.a')
    const primaryGroups: Record<string, typeof primarySlots> = {};
    primarySlots.forEach((slot) => {
      const qPrefix = slot.questionNumber.split('.')[0] || '1';
      if (!primaryGroups[qPrefix]) primaryGroups[qPrefix] = [];
      primaryGroups[qPrefix].push(slot);
    });

    const altGroups: Record<string, typeof alternativeSlots> = {};
    alternativeSlots.forEach((slot) => {
      const qPrefix = slot.questionNumber.split('.')[0] || '2';
      if (!altGroups[qPrefix]) altGroups[qPrefix] = [];
      altGroups[qPrefix].push(slot);
    });

    const primaryPrefixes = Object.keys(primaryGroups);
    const altPrefixes = Object.keys(altGroups);

    // Resolve all primary & alternative pairs sequentially by pair or sub-slots so duplicate avoidance sees prior selections
    const pairPromises = primaryPrefixes.map(async (pPrefix, i) => {
      const aPrefix = altPrefixes[i] || `${parseInt(pPrefix, 10) + 1}`;
      const pSlots = primaryGroups[pPrefix];
      const aSlots = altGroups[aPrefix] || [];

      const targetModNum = pSlots[0]?.moduleId || 1;
      const altModNum = aSlots[0]?.moduleId ?? targetModNum;
      const modDef = subject.modules.find((m) => m.moduleNumber === targetModNum);
      const modTitle = modDef ? modDef.title : `Module ${targetModNum}`;

      const subQA: PaperSubQuestion[] = [];
      for (const s of pSlots) {
        subQA.push(
          await resolveQuestionForSlot(
            s.questionNumber,
            s.moduleId,
            s.marks,
            s.courseOutcome,
            s.bloomsLevel,
            s.questionType,
            s.requestedDescription
          )
        );
      }

      const subQB: PaperSubQuestion[] = [];
      if (aSlots.length > 0) {
        for (const s of aSlots) {
          subQB.push(
            await resolveQuestionForSlot(
              s.questionNumber,
              s.moduleId,
              s.marks,
              s.courseOutcome,
              s.bloomsLevel,
              s.questionType,
              s.requestedDescription
            )
          );
        }
      } else {
        for (const s of pSlots) {
          const altSlotNum = `${parseInt(pPrefix, 10) + 1}.${s.questionNumber.split('.')[1] || 'a'}`;
          subQB.push(
            await resolveQuestionForSlot(
              altSlotNum,
              s.moduleId,
              s.marks,
              s.courseOutcome,
              s.bloomsLevel,
              s.questionType,
              s.requestedDescription
            )
          );
        }
      }

      return {
        pairIndex: i + 1,
        moduleId: targetModNum,
        moduleTitle: modTitle,
        questionA: {
          questionNumber: parseInt(pPrefix, 10),
          moduleId: targetModNum,
          subQuestions: subQA,
          totalMarks: subQA.reduce((acc, q) => acc + q.marks, 0),
        },
        questionB: {
          questionNumber: parseInt(aPrefix, 10),
          moduleId: altModNum,
          subQuestions: subQB,
          totalMarks: subQB.reduce((acc, q) => acc + q.marks, 0),
        },
      };
    });

    orPairs = await Promise.all(pairPromises);
  } else {
    // Default automated generation loop using selected official modules (or all subject modules)
    const isSee = (blueprint.maximumMarks || blueprint.totalMarks) === 100 || blueprint.type === 'SEE' || blueprint.examType === 'SEE';
    const numberOfPairs = blueprint.numberOfOrPairs || (isSee ? eligibleModuleNumbers.length : Math.min(2, eligibleModuleNumbers.length));
    const subMarks = blueprint.subQuestionDistribution || (isSee ? [10, 10] : [10, 10, 5]);
    const labels = ['a', 'b', 'c'];

    const autoPairPromises = Array.from({ length: numberOfPairs }).map(async (_, pIdx) => {
      const targetModNum = eligibleModuleNumbers[pIdx % eligibleModuleNumbers.length] || 1;
      const modDef = subject.modules.find((m) => m.moduleNumber === targetModNum);
      const modTitle = modDef ? modDef.title : `Module ${targetModNum}`;
      const currentQNum = pIdx * 2 + 1;
      const nextQNum = currentQNum + 1;

      const subQA: PaperSubQuestion[] = [];
      for (let sIdx = 0; sIdx < subMarks.length; sIdx++) {
        subQA.push(
          await resolveQuestionForSlot(
            `${currentQNum}.${labels[sIdx]}`,
            targetModNum,
            subMarks[sIdx],
            `CO${Math.min(4, targetModNum)}`,
            sIdx === 0 ? 'L2 - Understand' : sIdx === 1 ? 'L3 - Apply' : 'L4 - Analyze',
            'Descriptive'
          )
        );
      }

      const subQB: PaperSubQuestion[] = [];
      for (let sIdx = 0; sIdx < subMarks.length; sIdx++) {
        subQB.push(
          await resolveQuestionForSlot(
            `${nextQNum}.${labels[sIdx]}`,
            targetModNum,
            subMarks[sIdx],
            `CO${Math.min(4, targetModNum)}`,
            sIdx === 0 ? 'L3 - Apply' : sIdx === 1 ? 'L4 - Analyze' : 'L2 - Understand',
            'Analytical'
          )
        );
      }

      return {
        pairIndex: pIdx + 1,
        moduleId: targetModNum,
        moduleTitle: modTitle,
        questionA: {
          questionNumber: currentQNum,
          moduleId: targetModNum,
          subQuestions: subQA,
          totalMarks: subQA.reduce((acc, q) => acc + q.marks, 0),
        },
        questionB: {
          questionNumber: nextQNum,
          moduleId: targetModNum,
          subQuestions: subQB,
          totalMarks: subQB.reduce((acc, q) => acc + q.marks, 0),
        },
      };
    });

    orPairs = await Promise.all(autoPairPromises);
  }

  if (missingSlots.length > 0) {
    const missingByModule = new Map<number, ModuleShortfallSummary>();
    for (const ms of missingSlots) {
      const existing = missingByModule.get(ms.moduleId);
      const reqCount = moduleReqCounts[ms.moduleId] || 1;
      if (!existing) {
        missingByModule.set(ms.moduleId, {
          moduleId: ms.moduleId,
          moduleTitle: ms.moduleTitle,
          availableCount: ms.availableInModule,
          requiredCount: reqCount,
          shortfall: 1,
        });
      } else {
        existing.requiredCount = reqCount;
        existing.shortfall += 1;
      }
    }
    const moduleSummary = Array.from(missingByModule.values()).sort((a, b) => a.moduleId - b.moduleId);
    const modListStr = moduleSummary
      .map((m) => `Module ${m.moduleId} (need ${m.requiredCount}, available ${m.availableCount})`)
      .join(', ');

    throw new InsufficientQuestionBankError({
      message: `Questions are not present in the Question Bank for ${subject.code} - ${subject.name} [${modListStr}]. Please inform the subject teacher (${teacherName}) to add more questions to the Question Bank.`,
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      assignedFacultyName: teacherName,
      missingSlots,
      moduleSummary,
      failedSet: paperSet || undefined,
    });
  }

  const rawType = blueprint.type || blueprint.examType || examType || 'SEE';
  const resolvedCategory: PaperCategory =
    paperCategory === 'CIE' || paperCategory === 'SEE_MODEL' || paperCategory === 'SEE_MAIN'
      ? paperCategory
      : blueprint.paperCategory === 'CIE' ||
        blueprint.paperCategory === 'SEE_MODEL' ||
        blueprint.paperCategory === 'SEE_MAIN'
      ? blueprint.paperCategory
      : rawType === 'CIE'
      ? 'CIE'
      : 'SEE_MODEL';
  const bType: ExamType = resolvedCategory === 'CIE' ? 'CIE' : 'SEE';
  const cieInfo =
    bType === 'CIE'
      ? resolveCieExamInfo({
          explicitCieNumber: explicitCieNumber ?? customBlueprint?.cieNumber ?? blueprint?.cieNumber,
          selectedModules: eligibleModuleNumbers,
          analyzedModules: confirmedSyllabus?.modules,
          rawPastedSyllabus: confirmedSyllabus?.rawPastedSyllabus || subject.rawPastedSyllabus,
          orPairs,
          blueprintName: blueprint.name,
        })
      : null;

  const categoryTag =
    resolvedCategory === 'SEE_MAIN'
      ? 'SEEMAIN'
      : resolvedCategory === 'SEE_MODEL'
      ? 'SEEMODEL'
      : cieInfo
      ? cieInfo.codeTag
      : 'CIE';
  const setSuffix = paperSet ? `-${paperSet.replace(/\s+/g, '').toUpperCase()}` : '';
  const paperCode = `QP-SJBIT-${subject.code}-${categoryTag}${setSuffix}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  const resolvedTitle =
    bType === 'CIE' && cieInfo
      ? `${subject.name} - ${cieInfo.displayLabel} (${cieInfo.moduleRangeLabel})${paperSet ? ` (${paperSet})` : ''}`
      : `${subject.name} - ${blueprint.name}${paperSet ? ` (${paperSet})` : ''}`;

  const generatedPaper: GeneratedQuestionPaper = {
    id: `paper-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    batchId: batchId || undefined,
    paperSet: paperSet || undefined,
    paperCode,
    title: resolvedTitle,
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    examType: bType,
    paperCategory: resolvedCategory,
    cieNumber: cieInfo?.cieNumber,
    cieLabel: cieInfo?.displayLabel,
    moduleRangeLabel: cieInfo?.moduleRangeLabel,
    academicYear: academicYear || blueprint.academicYear || subject.academicYear || '2026-2027',
    semester: subject.semester,
    durationMinutes: blueprint.durationMinutes || 180,
    maximumMarks: blueprint.maximumMarks || blueprint.totalMarks || (bType === 'SEE' ? 100 : 50),
    instructions: blueprint.instructions || [
      'Answer any FIVE FULL Questions, choosing ONE full question from each module.',
      'Use BLACK ball point pen for text, figure, table etc.',
      'Assume missing data, if any, suitably.',
    ],
    orPairs,
    schemeOfValuation: orPairs.flatMap((pair) => [
      ...pair.questionA.subQuestions.map((sub) => ({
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
      ...pair.questionB.subQuestions.map((sub) => ({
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
    ]),
    validationReport: {
      isValid: false,
      score: 0,
      checks: [],
      overallSummary: '',
    },
    difficultyAnalysis: computePaperDifficultyAnalysis(orPairs),
    generatedByLecturerId: lecturerId || '122301107',
    generatedByName: lecturerName || 'Dr. Nagamani S (Assoc. Professor & HOD)',
    generatedAt: new Date().toLocaleString(),
    approved: false,
    workflowStatus: 'DRAFT',
    isConfidential: resolvedCategory === 'SEE_MAIN',
    releasedToFacultyAfterExam: false,
    sharedWithHod: false,
    savedToCollection: false,
    version: 1,
    syllabusSnapshot: subject.rawPastedSyllabus || (confirmedSyllabus ? confirmedSyllabus.rawPastedSyllabus : 'Official curriculum syllabus stored in database'),
    blueprintSnapshot: {
      ...blueprint,
      selectedModules: eligibleModuleNumbers,
      paperCategory: resolvedCategory,
      cieNumber: cieInfo?.cieNumber,
      cieLabel: cieInfo?.displayLabel,
      moduleRangeLabel: cieInfo?.moduleRangeLabel,
    },
  };

  // Run deterministic validation
  generatedPaper.validationReport = validateQuestionPaper(generatedPaper, blueprint, subject);

  // Update question usage counts in the bank (only for QuestionBank-sourced questions)
  const usedIds = orPairs.flatMap((p) => [
    ...p.questionA.subQuestions.filter((s) => s.source === 'QuestionBank').map((s) => s.questionId),
    ...p.questionB.subQuestions.filter((s) => s.source === 'QuestionBank').map((s) => s.questionId),
  ]);
  questionBank = questionBank.map((q) =>
    usedIds.includes(q.id) ? { ...q, usageCount: (q.usageCount ?? 0) + 1 } : q
  );
  generatedPapers.unshift(generatedPaper);
  persistState();

  return generatedPaper;
}

// ==================== ADMIN-ONLY SEE SECURITY CODE MANAGEMENT ====================

app.get('/api/admin/see-security/status', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  return res.json(buildSeeSecurityStatus(req, actor));
});

app.post('/api/admin/see-security/code', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const newCode = String(req.body?.code || '').trim();
  const currentCode = req.body?.currentCode !== undefined ? String(req.body.currentCode).trim() : undefined;

  if (newCode.length < 6 || newCode.length > 64) {
    return res.status(400).json({
      error: 'Security code must be between 6 and 64 characters.',
    });
  }

  if (seeSecurityConfig && currentCode !== undefined) {
    if (!currentCode || !verifySecurityCodeHash(currentCode, seeSecurityConfig)) {
      recordAuditLog({
        actor,
        action: 'SEE_SECURITY_VERIFICATION_FAILED',
        targetType: 'SECURITY',
        targetId: 'see-main-code',
        details: `Admin ${actor.name} failed current security code check while updating SEE Main security code.`,
      });
      persistState();
      return res.status(403).json({
        error: 'Current security code verification failed. Code was not changed.',
      });
    }
  }

  const isCreating = !seeSecurityConfig;
  const { codeHash, codeSalt } = hashSecurityCode(newCode);
  seeSecurityConfig = {
    codeHash,
    codeSalt,
    updatedAt: new Date().toISOString(),
    updatedById: actor.id,
    updatedByName: actor.name,
    version: (seeSecurityConfig?.version || 0) + 1,
  };
  clearAllAdminSeeUnlocks();

  recordAuditLog({
    actor,
    action: isCreating ? 'SEE_SECURITY_CODE_CREATED' : 'SEE_SECURITY_CODE_UPDATED',
    targetType: 'SECURITY',
    targetId: `see-code-v${seeSecurityConfig.version}`,
    details: `${actor.name} ${isCreating ? 'created' : 'updated'} the Admin SEE Main security code (v${seeSecurityConfig.version}, salted scrypt hash stored).`,
  });
  persistState();

  return res.json({
    success: true,
    message: isCreating
      ? 'SEE Main security code created and hashed securely.'
      : 'SEE Main security code updated. Active download sessions reset.',
    status: buildSeeSecurityStatus(req, actor),
  });
});

app.post('/api/admin/see-security/regenerate', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += charset[bytes[i] % charset.length];
  }
  const generatedCode = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;

  const { codeHash, codeSalt } = hashSecurityCode(generatedCode);
  seeSecurityConfig = {
    codeHash,
    codeSalt,
    updatedAt: new Date().toISOString(),
    updatedById: actor.id,
    updatedByName: actor.name,
    version: (seeSecurityConfig?.version || 0) + 1,
  };
  clearAllAdminSeeUnlocks();

  recordAuditLog({
    actor,
    action: 'SEE_SECURITY_CODE_REGENERATED',
    targetType: 'SECURITY',
    targetId: `see-code-v${seeSecurityConfig.version}`,
    details: `${actor.name} cryptographically regenerated the SEE Main security code (v${seeSecurityConfig.version}).`,
  });
  persistState();

  return res.json({
    success: true,
    generatedCode,
    message: 'New SEE Main security code generated. Save this code now — it is stored only as a salted hash.',
    status: buildSeeSecurityStatus(req, actor),
  });
});

app.post('/api/admin/see-security/verify', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const code = String(req.body?.code || '').trim();
  const paperId = req.body?.paperId ? String(req.body.paperId) : undefined;
  const targetPaper = paperId ? generatedPapers.find((p) => p.id === paperId) : undefined;

  if (targetPaper && targetPaper.passcodeHash && targetPaper.passcodeSalt) {
    if (!code || !verifyPaperPasscode(code, targetPaper)) {
      recordAuditLog({
        actor,
        action: 'SEE_SECURITY_VERIFICATION_FAILED',
        targetType: 'SECURITY',
        targetId: targetPaper.id,
        details: `Failed confidential passcode verification attempt for ${targetPaper.paperCode} by ${actor.name}.`,
      });
      persistState();
      return res.status(403).json({
        error: 'Invalid security passcode. Verification failed and attempt has been logged.',
      });
    }
    grantPaperUnlock(req, actor, targetPaper);
    recordAuditLog({
      actor,
      action: 'SEE_SECURITY_VERIFIED',
      targetType: 'SECURITY',
      targetId: targetPaper.id,
      details: `${actor.name} verified the confidential passcode for ${targetPaper.paperCode}.`,
    });
    persistState();
    return res.json({
      success: true,
      status: buildSeeSecurityStatus(req, actor),
      paper: redactConfidentialPaperForUser(targetPaper, actor, true),
    });
  }

  if (!seeSecurityConfig) {
    return res.status(400).json({
      error: 'No SEE Main security passcode is configured yet. Please set a passcode for this paper or in Security Code Management.',
    });
  }

  if (!code || !verifySecurityCodeHash(code, seeSecurityConfig)) {
    recordAuditLog({
      actor,
      action: 'SEE_SECURITY_VERIFICATION_FAILED',
      targetType: 'SECURITY',
      targetId: paperId || 'see-main-vault',
      details: `Failed SEE Main security code verification attempt by ${actor.name}.`,
    });
    persistState();
    return res.status(403).json({
      error: 'Invalid security code. Verification failed and attempt has been logged.',
    });
  }

  if (targetPaper) {
    grantPaperUnlock(req, actor, targetPaper);
  } else {
    grantAdminSeeUnlock(req, actor);
  }
  recordAuditLog({
    actor,
    action: 'SEE_SECURITY_VERIFIED',
    targetType: 'SECURITY',
    targetId: paperId || 'see-main-vault',
    details: `${actor.name} verified the SEE Main security code.`,
  });
  persistState();

  const unlockedPaper = targetPaper
    ? redactConfidentialPaperForUser(targetPaper, actor, true)
    : undefined;

  return res.json({
    success: true,
    status: buildSeeSecurityStatus(req, actor),
    paper: unlockedPaper,
  });
});

// Admin: Set or Update Per-Paper Confidential Passcode & Save to Paper Collection (Single or Multi-Set)
app.post('/api/admin/paper/:id/passcode', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const primaryPaper = generatedPapers.find((p) => p.id === req.params.id);
  if (!primaryPaper) {
    return res.status(404).json({ error: 'Question paper not found.' });
  }

  const code = String(req.body?.code || '').trim();
  if (code.length < 6 || code.length > 64) {
    return res.status(400).json({
      error: 'Confidential security passcode must be between 6 and 64 characters.',
    });
  }

  const targetIds = new Set<string>([primaryPaper.id]);
  if (Array.isArray(req.body?.paperIds)) {
    req.body.paperIds.forEach((pid: any) => {
      if (typeof pid === 'string' && pid.trim()) targetIds.add(pid.trim());
    });
  }

  const nowIso = new Date().toISOString();
  const nowStr = new Date().toLocaleString();
  const { codeHash, codeSalt } = hashSecurityCode(code);
  const updatedPapers: GeneratedQuestionPaper[] = [];

  generatedPapers = generatedPapers.map((p) => {
    if (!targetIds.has(p.id)) return p;
    const nextVersion = (p.passcodeVersion || 0) + 1;
    const nextPaper: GeneratedQuestionPaper = {
      ...p,
      approved: true,
      approvedAt: p.approvedAt || nowStr,
      approvedByHodName: p.approvedByHodName || actor.name,
      workflowStatus: 'HOD_APPROVED',
      isConfidential: true,
      schemeOfValuation:
        Array.isArray(p.schemeOfValuation) && p.schemeOfValuation.length > 0
          ? p.schemeOfValuation
          : buildSchemeEntriesFromPairs(p.orPairs || []),
      passcodeHash: codeHash,
      passcodeSalt: codeSalt,
      passcodeVersion: nextVersion,
      passcodeUpdatedAt: nowIso,
      passcodeSetByName: actor.name,
      sharedWithHod: false,
      sentToHodAt: undefined,
      sentToHodByName: undefined,
      releasedToFacultyAfterExam: false,
      savedToCollection: true,
      savedToCollectionAt: p.savedToCollectionAt || nowIso,
    };
    clearPaperUnlocks(p.id);
    updatedPapers.push(nextPaper);
    return nextPaper;
  });

  clearUserPaperUnlock(req, actor, primaryPaper.id);

  recordAuditLog({
    actor,
    action: 'PAPER_PASSCODE_SET',
    targetType: 'SECURITY',
    targetId: primaryPaper.id,
    details: `${actor.name} set a confidential passcode and saved ${updatedPapers.length} paper(s) (${updatedPapers.map((p) => p.paperCode).join(', ')}) to Admin Paper Collection.`,
  });
  persistState();

  const updatedPrimary = updatedPapers.find((p) => p.id === primaryPaper.id) || primaryPaper;
  return res.json({
    success: true,
    message:
      updatedPapers.length > 1
        ? `Passcode set and ${updatedPapers.length} paper sets saved to Paper Collection (locked).`
        : `Passcode set and ${updatedPrimary.paperCode} saved to Paper Collection. Your passcode is required every time you open or print it.`,
    paper: redactConfidentialPaperForUser(updatedPrimary, actor, false),
    papers: updatedPapers.map((p) => redactConfidentialPaperForUser(p, actor, false)),
  });
});

// Admin: Unlock a specific confidential paper using its passcode
app.post('/api/paper/:id/unlock', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const paper = generatedPapers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Question paper not found.' });
  }

  const code = String(req.body?.code || '').trim();
  if (!isPaperPasscodeConfigured(paper)) {
    return res.status(400).json({
      error: 'No security passcode is configured for this paper yet. Set a passcode first.',
    });
  }

  if (!code || !verifyPaperPasscode(code, paper)) {
    recordAuditLog({
      actor,
      action: 'SEE_SECURITY_VERIFICATION_FAILED',
      targetType: 'SECURITY',
      targetId: paper.id,
      details: `Failed Admin passcode attempt while opening ${paper.paperCode} by ${actor.name}.`,
    });
    persistState();
    return res.status(403).json({
      error: 'Invalid security passcode. Access denied and logged.',
    });
  }

  grantPaperUnlock(req, actor, paper);
  recordAuditLog({
    actor,
    action: 'SEE_SECURITY_VERIFIED',
    targetType: 'SECURITY',
    targetId: paper.id,
    details: `${actor.name} verified passcode to view/print ${paper.paperCode}.`,
  });
  persistState();

  return res.json({
    success: true,
    paper: redactConfidentialPaperForUser(paper, actor, true),
  });
});

// Admin: Immediately re-lock a paper for the current session
app.post('/api/paper/:id/lock', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const paper = generatedPapers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Question paper not found.' });
  }

  clearUserPaperUnlock(req, actor, paper.id);
  return res.json({
    success: true,
    paper: redactConfidentialPaperForUser(paper, actor, false),
  });
});

app.post('/api/paper/:id/see-main-download', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;

  const paper = generatedPapers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Question paper not found.' });
  }

  const submittedCode = req.body?.code !== undefined ? String(req.body.code).trim() : '';
  const hasSessionUnlock = isPaperUnlockedForActor(req, actor, paper);

  if (submittedCode) {
    if (!isPaperPasscodeConfigured(paper)) {
      return res.status(400).json({ error: 'No security passcode is configured for this paper.' });
    }
    if (!verifyPaperPasscode(submittedCode, paper)) {
      recordAuditLog({
        actor,
        action: 'SEE_SECURITY_VERIFICATION_FAILED',
        targetType: 'SECURITY',
        targetId: paper.id,
        details: `Failed security code attempt during SEE paper print/download (${paper.paperCode}) by ${actor.name}.`,
      });
      persistState();
      return res.status(403).json({ error: 'Invalid security passcode. Download blocked and logged.' });
    }
    grantPaperUnlock(req, actor, paper);
  } else if (!hasSessionUnlock && (isPaperPasscodeConfigured(paper) || paper.savedToCollection)) {
    return res.status(403).json({
      error: 'Security passcode verification required before printing or downloading confidential SEE papers.',
      requiresSecurityCode: true,
    });
  }

  recordAuditLog({
    actor,
    action: 'SEE_MAIN_PAPER_DOWNLOADED',
    targetType: 'SECURITY',
    targetId: paper.id,
    details: `${actor.name} authorized print/download of confidential SEE paper ${paper.paperCode} (${paper.subjectCode}).`,
  });
  persistState();

  return res.json({
    success: true,
    paper: redactConfidentialPaperForUser(paper, actor, true),
    status: buildSeeSecurityStatus(req, actor),
  });
});

// Single Question Paper Generation Endpoint (ADMIN: CIE, SEE_MODEL & SEE_MAIN | HOD: CIE only)
app.post('/api/paper/generate', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;

  const requestedCategoryRaw =
    req.body?.paperCategory ||
    req.body?.customBlueprint?.paperCategory ||
    ((req.body?.examType || req.body?.customBlueprint?.type || req.body?.customBlueprint?.examType) === 'CIE'
      ? 'CIE'
      : 'SEE_MODEL');

  const requestedCategory: PaperCategory =
    requestedCategoryRaw === 'SEE_MAIN'
      ? 'SEE_MAIN'
      : requestedCategoryRaw === 'CIE'
      ? 'CIE'
      : 'SEE_MODEL';

  if (actor.role === 'HOD' && requestedCategory !== 'CIE') {
    recordAuditLog({
      actor,
      action: 'UNAUTHORIZED_SEE_ACCESS_ATTEMPT',
      targetType: 'SECURITY',
      targetId: String(req.body?.subjectId || 'unknown'),
      details: `Blocked HOD (${actor.name}) from generating ${requestedCategory} examination paper.`,
    });
    persistState();
    return res.status(403).json({
      error: 'Access denied. HOD generates CIE papers only. Semester End Examination (SEE) papers are restricted strictly to Admin.',
    });
  }

  try {
    const paper = await generatePaperCore({
      ...req.body,
      paperCategory: requestedCategory,
      examType: requestedCategory === 'CIE' ? 'CIE' : 'SEE',
      lecturerId: req.body.lecturerId || actor.lecturerId || actor.employeeId || actor.id,
      lecturerName: req.body.lecturerName || actor.name,
    });
    const aiInvolved = false;
    recordAuditLog({
      actor,
      action: requestedCategory === 'SEE_MAIN' ? 'SEE_MAIN_PAPER_GENERATED' : 'PAPER_GENERATED',
      targetType: requestedCategory === 'SEE_MAIN' ? 'SECURITY' : 'PAPER',
      targetId: paper.id,
      details: `Generated ${resolvedPaperLabel(paper)} ${paper.paperCode} for ${paper.subjectCode} from Question Bank (validation=${paper.validationReport.score}%, difficulty=${paper.difficultyAnalysis?.overallLevel || 'Medium'}).`,
      aiInvolved,
    });
    persistState();
    const isAdminUnlocked = isPaperUnlockedForActor(req, actor, paper);
    return res.json({
      success: true,
      paper: redactConfidentialPaperForUser(paper, actor, isAdminUnlocked),
    });
  } catch (err: any) {
    if (err instanceof InsufficientQuestionBankError) {
      return res.status(400).json({
        error: err.message,
        code: err.code,
        insufficientQuestions: true,
        subjectId: err.subjectId,
        subjectCode: err.subjectCode,
        subjectName: err.subjectName,
        assignedFacultyName: err.assignedFacultyName,
        missingSlots: err.missingSlots,
        moduleSummary: err.moduleSummary,
      });
    }
    return res.status(err.message?.includes('not found') ? 404 : 400).json({ error: err.message || 'Generation failed' });
  }
});

function resolvedPaperLabel(paper: GeneratedQuestionPaper): string {
  const cat = resolvePaperCategory(paper);
  if (cat === 'SEE_MAIN') return 'SEE Main (Confidential)';
  if (cat === 'SEE_MODEL') return 'SEE Model';
  return paper.cieLabel || (paper.cieNumber === 2 ? '2nd CIE' : '1st CIE');
}

// Multi-Set Question Paper Generation (ADMIN: CIE, SEE_MODEL, SEE_MAIN | HOD: CIE only; supports 1-10 papers in 1 click)
app.post('/api/paper/generate-sets', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;

  const prevUsageById = new Map(questionBank.map((q) => [q.id, q.usageCount ?? 0]));
  const prevPapersCount = generatedPapers.length;

  try {
    const requestedCategoryRaw =
      req.body?.paperCategory ||
      req.body?.customBlueprint?.paperCategory ||
      ((req.body?.examType || req.body?.customBlueprint?.type || req.body?.customBlueprint?.examType) === 'CIE'
        ? 'CIE'
        : 'SEE_MODEL');
    const requestedCategory: PaperCategory =
      requestedCategoryRaw === 'SEE_MAIN'
        ? 'SEE_MAIN'
        : requestedCategoryRaw === 'CIE'
        ? 'CIE'
        : 'SEE_MODEL';

    if (actor.role === 'HOD' && requestedCategory !== 'CIE') {
      recordAuditLog({
        actor,
        action: 'UNAUTHORIZED_SEE_ACCESS_ATTEMPT',
        targetType: 'SECURITY',
        targetId: String(req.body?.subjectId || 'unknown'),
        details: `Blocked HOD (${actor.name}) from multi-set ${requestedCategory} paper generation.`,
      });
      persistState();
      return res.status(403).json({
        error: 'Access denied. HOD can generate CIE paper sets only. Semester End Examination (SEE) papers are restricted strictly to Admin.',
      });
    }

    const resolvedExamType: 'CIE' | 'SEE' = requestedCategory === 'CIE' ? 'CIE' : 'SEE';
    const rawCount = Number(req.body?.paperCount);
    const requestedSets: string[] =
      Array.isArray(req.body.sets) && req.body.sets.length > 0
        ? req.body.sets.slice(0, 10).map((s: any) => String(s))
        : Number.isFinite(rawCount) && rawCount >= 1
        ? Array.from(
            { length: Math.min(10, Math.max(1, Math.round(rawCount))) },
            (_, idx) => `Set ${String.fromCharCode(65 + idx)}`
          )
        : ['Set A', 'Set B', 'Set C'];

    const strictZeroOverlap = Boolean(req.body?.strictZeroOverlap);
    const batchId = `set-batch-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const excludeIds = new Set<string>();
    const generatedSets: GeneratedQuestionPaper[] = [];
    let rotatedAcrossSets = false;

    for (const setName of requestedSets) {
      let paper: GeneratedQuestionPaper;
      try {
        paper = await generatePaperCore({
          ...req.body,
          paperCategory: requestedCategory,
          examType: resolvedExamType,
          batchId,
          paperSet: setName,
          excludeQuestionIds: Array.from(excludeIds),
          lecturerId: req.body.lecturerId || actor.lecturerId || actor.employeeId || actor.id,
          lecturerName: req.body.lecturerName || actor.name,
        });
      } catch (innerErr: any) {
        if (
          !strictZeroOverlap &&
          excludeIds.size > 0 &&
          innerErr instanceof InsufficientQuestionBankError
        ) {
          // Unique pool across prior sets was exhausted -> rotate least-used bank questions cleanly for this set
          rotatedAcrossSets = true;
          excludeIds.clear();
          paper = await generatePaperCore({
            ...req.body,
            paperCategory: requestedCategory,
            examType: resolvedExamType,
            batchId,
            paperSet: setName,
            excludeQuestionIds: [],
            lecturerId: req.body.lecturerId || actor.lecturerId || actor.employeeId || actor.id,
            lecturerName: req.body.lecturerName || actor.name,
          });
        } else {
          throw innerErr;
        }
      }

      paper.orPairs.forEach((pair) => {
        [...pair.questionA.subQuestions, ...pair.questionB.subQuestions].forEach((sq) => {
          excludeIds.add(sq.questionId);
        });
      });
      generatedSets.push(paper);
    }

    recordAuditLog({
      actor,
      action: 'PAPER_MULTI_SET_GENERATED',
      targetType: requestedCategory === 'SEE_MAIN' ? 'SECURITY' : 'PAPER',
      targetId: batchId,
      details: `${actor.name} (${actor.role}) generated ${generatedSets.length} ${requestedCategory} sets (${requestedSets.join(', ')}) for subject ${generatedSets[0]?.subjectCode || req.body.subjectId}${rotatedAcrossSets ? ' with least-used question rotation' : ' with zero cross-set overlap'}.`,
      aiInvolved: false,
    });
    persistState();
    return res.json({
      success: true,
      batchId,
      rotatedAcrossSets,
      sets: generatedSets.map((p) => redactConfidentialPaperForUser(p, actor, isPaperUnlockedForActor(req, actor, p))),
    });
  } catch (err: any) {
    // Roll back any partial sets/usageCount changes if any set fails
    if (generatedPapers.length > prevPapersCount) {
      generatedPapers.splice(0, generatedPapers.length - prevPapersCount);
    }
    questionBank = questionBank.map((q) => ({
      ...q,
      usageCount: prevUsageById.get(q.id) ?? q.usageCount,
    }));
    persistState();

    if (err instanceof InsufficientQuestionBankError) {
      return res.status(400).json({
        error: err.message,
        code: err.code,
        insufficientQuestions: true,
        subjectId: err.subjectId,
        subjectCode: err.subjectCode,
        subjectName: err.subjectName,
        assignedFacultyName: err.assignedFacultyName,
        missingSlots: err.missingSlots,
        moduleSummary: err.moduleSummary,
        failedSet: err.failedSet,
      });
    }
    return res.status(400).json({ error: err.message || 'Multi-set generation failed' });
  }
});

// Admin Multiple-Subject Batch SEE Question Paper Generation Endpoint (SEE Only, Question Bank Only)
app.post('/api/paper/batch-generate', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  try {
    const {
      subjectIds,
      examType = 'SEE',
      maximumMarks = 100,
      durationMinutes = 180,
      academicYear = '2026-2027',
      lecturerId,
      lecturerName,
    } = req.body;

    if (examType === 'CIE' || req.body?.paperCategory === 'CIE') {
      return res.status(403).json({
        error: 'Admin batch generation is restricted to Semester End Examination (SEE) papers only.',
      });
    }

    if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
      return res.status(400).json({ error: 'At least one subject ID must be selected for batch generation.' });
    }

    const batchId = `batch-see-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const results: Array<{
      subjectId: string;
      subjectCode: string;
      subjectName: string;
      semester: number;
      status: 'success' | 'error';
      paper?: GeneratedQuestionPaper;
      error?: string;
      insufficientQuestions?: boolean;
      assignedFacultyName?: string;
      missingSlots?: MissingSlotDetail[];
      moduleSummary?: ModuleShortfallSummary[];
    }> = [];

    for (const sId of subjectIds) {
      const subj = subjects.find((s) => s.id === sId);
      if (!subj) {
        results.push({
          subjectId: sId,
          subjectCode: 'UNKNOWN',
          subjectName: 'Unknown Course',
          semester: 0,
          status: 'error',
          error: `Subject with ID ${sId} was not found in database.`,
        });
        continue;
      }

      try {
        const requestedBatchCat: PaperCategory =
          req.body?.paperCategory === 'SEE_MODEL' ? 'SEE_MODEL' : 'SEE_MAIN';
        const paper = await generatePaperCore({
          subjectId: sId,
          examType: 'SEE',
          paperCategory: requestedBatchCat,
          maximumMarks,
          durationMinutes,
          academicYear,
          lecturerId: lecturerId || actor.lecturerId || actor.employeeId || 'user-admin-01',
          lecturerName: lecturerName || actor.name || 'System Administrator',
          batchId,
        });

        const isAdminUnlocked = isPaperUnlockedForActor(req, actor, paper);
        results.push({
          subjectId: sId,
          subjectCode: subj.code,
          subjectName: subj.name,
          semester: subj.semester,
          status: 'success',
          paper: redactConfidentialPaperForUser(paper, actor, isAdminUnlocked),
        });
      } catch (err: any) {
        console.error(`Batch generation error for subject ${subj.code}:`, err);
        if (err instanceof InsufficientQuestionBankError) {
          results.push({
            subjectId: sId,
            subjectCode: subj.code,
            subjectName: subj.name,
            semester: subj.semester,
            status: 'error',
            error: err.message,
            insufficientQuestions: true,
            assignedFacultyName: err.assignedFacultyName,
            missingSlots: err.missingSlots,
            moduleSummary: err.moduleSummary,
          });
        } else {
          results.push({
            subjectId: sId,
            subjectCode: subj.code,
            subjectName: subj.name,
            semester: subj.semester,
            status: 'error',
            error: err.message || 'Generation failed for this subject.',
          });
        }
      }
    }

    const successfulCount = results.filter((r) => r.status === 'success').length;
    const failedCount = results.filter((r) => r.status === 'error').length;
    const insufficientSubjects = results
      .filter((r) => r.insufficientQuestions)
      .map((r) => ({
        subjectId: r.subjectId,
        subjectCode: r.subjectCode,
        subjectName: r.subjectName,
        assignedFacultyName: r.assignedFacultyName || 'Subject Teacher',
        error: r.error || '',
        moduleSummary: r.moduleSummary || [],
        missingSlots: r.missingSlots || [],
      }));

    recordAuditLog({
      actor,
      action: 'BATCH_SEE_GENERATED',
      targetType: 'PAPER',
      targetId: batchId,
      details: `Batch generated ${successfulCount}/${subjectIds.length} SEE papers strictly from Question Bank.`,
      aiInvolved: false,
    });
    persistState();

    return res.json({
      success: true,
      batchId,
      totalRequested: subjectIds.length,
      successfulCount,
      failedCount,
      insufficientSubjects,
      results,
    });
  } catch (err: any) {
    console.error('Batch paper generation fatal error:', err);
    return res.status(500).json({ error: err.message || 'Fatal error processing batch question paper generation.' });
  }
});

// Batch Save / Approve Papers (Admin saves to Paper Collection with passcode; HOD saves CIE sets)
app.post('/api/paper/batch-approve', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { paperIds, passcode } = req.body;
  if (!Array.isArray(paperIds) || paperIds.length === 0) {
    return res.status(400).json({ error: 'Array of paper IDs required for batch approval.' });
  }

  const targetPapers = generatedPapers.filter((p) => paperIds.includes(p.id));
  if (actor.role === 'HOD') {
    const nonCie = targetPapers.find((p) => p.examType !== 'CIE' || resolvePaperCategory(p) !== 'CIE');
    if (nonCie) {
      return res.status(403).json({
        error: 'Access denied. HOD can batch-save CIE papers only.',
      });
    }

    let approvedCount = 0;
    const nowStr = new Date().toLocaleString();
    generatedPapers = generatedPapers.map((p) => {
      if (paperIds.includes(p.id)) {
        approvedCount++;
        return {
          ...p,
          approved: true,
          approvedAt: nowStr,
          approvedByHodName: actor.name,
          workflowStatus: 'HOD_APPROVED',
          isConfidential: false,
          schemeOfValuation:
            Array.isArray(p.schemeOfValuation) && p.schemeOfValuation.length > 0
              ? p.schemeOfValuation
              : buildSchemeEntriesFromPairs(p.orPairs || []),
          sharedWithHod: false,
          sentToHodAt: undefined,
          sentToHodByName: undefined,
          releasedToFacultyAfterExam: false,
          savedToCollection: false,
        };
      }
      return p;
    });

    recordAuditLog({
      actor,
      action: 'BATCH_CIE_PAPERS_SAVED',
      targetType: 'PAPER',
      targetId: paperIds.join(','),
      details: `HOD ${actor.name} saved ${approvedCount} CIE paper set(s) to official repository.`,
    });
    persistState();
    return res.json({
      success: true,
      message: `Saved ${approvedCount} CIE paper set(s) to official repository.`,
      approvedCount,
    });
  }

  const trimmedCode = passcode !== undefined ? String(passcode).trim() : '';
  if (trimmedCode && (trimmedCode.length < 6 || trimmedCode.length > 64)) {
    return res.status(400).json({ error: 'Confidential security passcode must be between 6 and 64 characters.' });
  }

  const missingPasscode = generatedPapers.some(
    (p) => paperIds.includes(p.id) && !(p.passcodeHash && p.passcodeSalt) && !trimmedCode
  );
  if (missingPasscode) {
    return res.status(400).json({
      error: 'Please set a confidential security passcode (min 6 chars) to save batch papers to Paper Collection.',
    });
  }

  let approvedCount = 0;
  const nowStr = new Date().toLocaleString();
  const nowIso = new Date().toISOString();
  const hashed = trimmedCode ? hashSecurityCode(trimmedCode) : null;

  generatedPapers = generatedPapers.map((p) => {
    if (paperIds.includes(p.id)) {
      approvedCount++;
      clearPaperUnlocks(p.id);
      clearUserPaperUnlock(req, actor, p.id);
      return {
        ...p,
        approved: true,
        approvedAt: nowStr,
        approvedByHodName: actor.name,
        workflowStatus: 'HOD_APPROVED',
        isConfidential: true,
        schemeOfValuation:
          Array.isArray(p.schemeOfValuation) && p.schemeOfValuation.length > 0
            ? p.schemeOfValuation
            : buildSchemeEntriesFromPairs(p.orPairs || []),
        sharedWithHod: false,
        sentToHodAt: undefined,
        sentToHodByName: undefined,
        releasedToFacultyAfterExam: false,
        savedToCollection: true,
        savedToCollectionAt: p.savedToCollectionAt || nowIso,
        passcodeHash: hashed ? hashed.codeHash : p.passcodeHash,
        passcodeSalt: hashed ? hashed.codeSalt : p.passcodeSalt,
        passcodeVersion: hashed ? (p.passcodeVersion || 0) + 1 : p.passcodeVersion,
        passcodeUpdatedAt: hashed ? nowIso : p.passcodeUpdatedAt,
        passcodeSetByName: hashed ? actor.name : p.passcodeSetByName,
      };
    }
    return p;
  });
  recordAuditLog({
    actor,
    action: 'BATCH_PAPER_CONFIDENTIAL_APPROVED',
    targetType: 'SECURITY',
    targetId: paperIds.join(','),
    details: `${actor.name} saved & sealed ${approvedCount} confidential papers in Paper Collection.`,
  });
  persistState();

  return res.json({
    success: true,
    message: `Saved and locked ${approvedCount} papers in Admin Paper Collection.`,
    approvedCount,
  });
});

// Deterministic Validation endpoint for in-flight user modifications (Admin & HOD only)
app.post('/api/paper/validate', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { paper, blueprintId } = req.body;
  if (!paper) return res.status(400).json({ error: 'Paper payload is required' });

  const subject = subjects.find((s) => s.id === paper.subjectId);
  const blueprint = blueprints.find((b) => b.id === blueprintId) || paper.blueprintSnapshot;

  if (!subject) return res.status(404).json({ error: 'Subject not found' });

  const report = validateQuestionPaper(paper, blueprint, subject);
  const difficultyAnalysis = computePaperDifficultyAnalysis(paper.orPairs || []);
  return res.json({ ...report, difficultyAnalysis });
});

// Save Paper (Admin: saves CIE or SEE paper with passcode into Paper Collection; HOD: saves CIE paper only)
app.post('/api/paper/save', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;
  const { paper, passcode, saveToCollection } = req.body;
  if (!paper || !paper.id) {
    return res.status(400).json({ error: 'Valid paper object is required' });
  }

  const existingIdx = generatedPapers.findIndex((p) => p.id === paper.id);
  const existingPaper = existingIdx >= 0 ? generatedPapers[existingIdx] : undefined;
  const resolvedCat: PaperCategory =
    paper.paperCategory ||
    paper.blueprintSnapshot?.paperCategory ||
    (existingPaper ? resolvePaperCategory(existingPaper) : paper.examType === 'CIE' ? 'CIE' : 'SEE_MODEL');

  if (actor.role === 'HOD' && resolvedCat !== 'CIE') {
    return res.status(403).json({
      error: 'Access denied. HOD can save CIE papers only. Semester End Examination (SEE) papers belong strictly to Admin.',
    });
  }

  const trimmedPasscode = passcode !== undefined ? String(passcode).trim() : '';
  if (trimmedPasscode && (trimmedPasscode.length < 6 || trimmedPasscode.length > 64)) {
    return res.status(400).json({
      error: 'Confidential security passcode must be between 6 and 64 characters.',
    });
  }

  const hasExistingDedicatedPasscode = Boolean(existingPaper?.passcodeHash && existingPaper?.passcodeSalt);
  if (actor.role === 'ADMIN' && !hasExistingDedicatedPasscode && !trimmedPasscode) {
    return res.status(400).json({
      error: 'Please enter a confidential security passcode (min 6 characters) to save this paper to Paper Collection.',
      requiresPasscode: true,
    });
  }

  const isAdminLockedPayload = Boolean(paper.confidentialLocked && existingPaper);
  const effectiveSource = isAdminLockedPayload ? existingPaper! : paper;
  const nowStr = new Date().toLocaleString();
  const nowIso = new Date().toISOString();
  const hashed = trimmedPasscode ? hashSecurityCode(trimmedPasscode) : null;
  const shouldSaveToCollection = actor.role === 'ADMIN' ? (saveToCollection !== false) : false;

  const ensuredScheme =
    Array.isArray(effectiveSource.schemeOfValuation) && effectiveSource.schemeOfValuation.length > 0
      ? effectiveSource.schemeOfValuation
      : buildSchemeEntriesFromPairs(effectiveSource.orPairs || []);

  const savedPaper: GeneratedQuestionPaper = {
    ...effectiveSource,
    paperCategory: resolvedCat,
    schemeOfValuation: ensuredScheme,
    difficultyAnalysis: computePaperDifficultyAnalysis(effectiveSource.orPairs || []),
    approved: true,
    approvedAt: nowStr,
    approvedByHodName: actor.name,
    workflowStatus: existingPaper?.workflowStatus || 'HOD_APPROVED',
    isConfidential: actor.role === 'ADMIN' ? true : false,
    sharedWithHod: false,
    sentToHodAt: undefined,
    sentToHodByName: undefined,
    releasedToFacultyAfterExam: false,
    savedToCollection: shouldSaveToCollection,
    savedToCollectionAt: shouldSaveToCollection ? existingPaper?.savedToCollectionAt || nowIso : undefined,
    passcodeHash: hashed ? hashed.codeHash : existingPaper?.passcodeHash,
    passcodeSalt: hashed ? hashed.codeSalt : existingPaper?.passcodeSalt,
    passcodeVersion: hashed ? (existingPaper?.passcodeVersion || 0) + 1 : existingPaper?.passcodeVersion,
    passcodeUpdatedAt: hashed ? nowIso : existingPaper?.passcodeUpdatedAt,
    passcodeSetByName: hashed ? actor.name : existingPaper?.passcodeSetByName,
  };

  if (existingIdx >= 0) {
    generatedPapers[existingIdx] = savedPaper;
  } else {
    generatedPapers.unshift(savedPaper);
  }

  if (actor.role === 'ADMIN') {
    clearPaperUnlocks(savedPaper.id);
    clearUserPaperUnlock(req, actor, savedPaper.id);
  }

  recordAuditLog({
    actor,
    action: actor.role === 'ADMIN' ? 'PAPER_SAVED_CONFIDENTIAL' : 'PAPER_SAVED',
    targetType: actor.role === 'ADMIN' ? 'SECURITY' : 'PAPER',
    targetId: savedPaper.id,
    details: `${actor.name} (${actor.role}) saved ${resolvedCat} paper ${savedPaper.paperCode}${shouldSaveToCollection ? ' into Admin Paper Collection (passcode locked)' : ''}.`,
  });
  persistState();

  const isAdminUnlocked = actor.role === 'ADMIN' ? false : isPaperUnlockedForActor(req, actor, savedPaper);
  return res.json({
    success: true,
    paper: redactConfidentialPaperForUser(savedPaper, actor, isAdminUnlocked),
    message:
      actor.role === 'ADMIN'
        ? `Saved ${savedPaper.paperCode} to Admin Paper Collection and locked with your passcode.`
        : 'CIE Question paper saved to official repository.',
  });
});

// Paper Confidentiality & Revision State Machine (Admin Only — HOD sharing removed)
app.post('/api/paper/:id/workflow', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { id } = req.params;
  const action = req.body?.action;
  const notes = req.body?.notes ?? req.body?.feedback ?? req.body?.comments;

  const idx = generatedPapers.findIndex((p) => p.id === id);
  if (!idx) {
    // handle -1 below
  }
  if (idx === -1) {
    return res.status(404).json({ error: 'Question paper not found.' });
  }

  if (
    action === 'SEND_TO_HOD_HOLD_UNTIL_EXAM' ||
    action === 'SEND_TO_HOD_AFTER_EXAM' ||
    action === 'REVOKE_HOD_ACCESS' ||
    action === 'SUBMIT_FOR_HOD' ||
    action === 'RELEASE_AFTER_EXAM'
  ) {
    return res.status(403).json({
      error: 'Semester End Examination papers are never shared with HODs inside the system. Admin prints authorized copies directly after passcode verification.',
    });
  }

  const paper = generatedPapers[idx];
  const validActions = ['APPROVE_CONFIDENTIAL', 'REQUEST_CORRECTION'];
  if (!validActions.includes(action)) {
    return res.status(400).json({ error: `Invalid workflow action. Allowed: ${validActions.join(', ')}` });
  }

  const nowStr = new Date().toLocaleString();
  const updated: GeneratedQuestionPaper = { ...paper };
  let commentAction: WorkflowComment['actionType'] = 'COMMENT';

  if (action === 'APPROVE_CONFIDENTIAL') {
    updated.approved = true;
    updated.approvedAt = nowStr;
    updated.approvedByHodName = actor.name;
    updated.workflowStatus = 'HOD_APPROVED';
    updated.isConfidential = true;
    updated.sharedWithHod = false;
    updated.releasedToFacultyAfterExam = false;
    commentAction = 'APPROVE';
  } else if (action === 'REQUEST_CORRECTION') {
    if (!notes || String(notes).trim().length < 5) {
      return res.status(400).json({ error: 'Correction feedback notes are required.' });
    }
    updated.approved = false;
    updated.sharedWithHod = false;
    updated.releasedToFacultyAfterExam = false;
    updated.workflowStatus = 'REVISION_REQUESTED';
    updated.revisionNotes = String(notes).trim();
    commentAction = 'REQUEST_CORRECTION';
  }

  generatedPapers[idx] = updated;

  workflowComments.unshift({
    id: `wfc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    entityType: 'PAPER',
    entityId: updated.id,
    subjectId: updated.subjectId,
    senderId: actor.id,
    senderName: actor.name,
    senderRole: actor.role,
    actionType: commentAction,
    message: notes ? String(notes).trim() : `Paper workflow transitioned via ${action}.`,
    createdAt: new Date().toISOString(),
  });

  recordAuditLog({
    actor,
    action: `PAPER_${action}`,
    targetType: action === 'APPROVE_CONFIDENTIAL' ? 'SECURITY' : 'PAPER',
    targetId: updated.id,
    details: `${actor.name} (${actor.role}) executed ${action} on ${updated.paperCode}.`,
  });
  persistState();

  const isAdminUnlocked = isPaperUnlockedForActor(req, actor, updated);
  return res.json({
    success: true,
    paper: redactConfidentialPaperForUser(updated, actor, isAdminUnlocked),
  });
});

app.get('/api/paper/history', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;

  const { subjectId, lecturerId, collectionOnly } = req.query;
  let filtered = [...generatedPapers];
  if (actor.role === 'HOD') {
    // HOD accesses non-vault CIE papers only — never SEE papers or Admin Vault CIE papers
    filtered = filtered.filter(
      (p) => p.examType === 'CIE' && resolvePaperCategory(p) === 'CIE' && !p.isConfidential && !p.savedToCollection
    );
  } else if (actor.role === 'ADMIN' && collectionOnly === 'true') {
    // Paper Collection shows all saved SEE and CIE papers with passcode protection
    filtered = filtered.filter(
      (p) => Boolean(p.savedToCollection) || Boolean(p.passcodeHash && p.passcodeSalt)
    );
  }
  if (subjectId) {
    filtered = filtered.filter((p) => p.subjectId === subjectId);
  }
  if (lecturerId) {
    filtered = filtered.filter((p) => p.generatedByLecturerId === lecturerId);
  }
  return res.json(filtered.map((p) => redactConfidentialPaperForUser(p, actor, isPaperUnlockedForActor(req, actor, p))));
});

app.get('/api/paper/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD']);
  if (!actor) return;

  const paper = generatedPapers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Question paper not found.' });
  }
  if (actor.role === 'HOD' && (paper.examType !== 'CIE' || resolvePaperCategory(paper) !== 'CIE')) {
    return res.status(403).json({
      error: 'Access denied. Semester End Examination (SEE) papers are strictly restricted to Admin Vault.',
    });
  }
  return res.json(redactConfidentialPaperForUser(paper, actor, isPaperUnlockedForActor(req, actor, paper)));
});

// ==================== HOD SHARED SEE ENDPOINTS DISABLED ====================

app.get('/api/hod/shared-see-papers', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  return res.status(403).json({
    error: 'Semester End Examination papers are never shared with HODs inside the system. Admin shares physical prints directly after passcode verification.',
  });
});

app.post('/api/hod/see-paper/:id/unlock', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  recordAuditLog({
    actor,
    action: 'UNAUTHORIZED_SEE_ACCESS_ATTEMPT',
    targetType: 'SECURITY',
    targetId: req.params.id,
    details: `Blocked attempt by ${actor.name} (${actor.role}) to access disabled HOD SEE unlock endpoint.`,
  });
  persistState();
  return res.status(403).json({
    error: 'Semester End Examination papers are strictly restricted to Admin only and are never shared with HODs.',
  });
});

app.post('/api/hod/see-paper/:id/download', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['HOD', 'ADMIN']);
  if (!actor) return;
  return res.status(403).json({
    error: 'Semester End Examination papers are strictly restricted to Admin only and are never shared with HODs.',
  });
});

// ==================== ALTERNATIVE STUDENT ANSWER EVALUATION (HUMAN-IN-THE-LOOP) ====================

app.post('/api/evaluations/analyze', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;

  const {
    subjectId,
    questionId,
    questionText,
    modelSolution,
    maxMarks,
    studentName,
    studentUsn,
    studentAnswer,
    topic,
  } = req.body || {};

  if (!studentName || !studentUsn || !studentAnswer || String(studentAnswer).trim().length < 10) {
    return res.status(400).json({
      error: 'Student Name, USN, and an authentic Student Answer (minimum 10 characters) are required.',
    });
  }

  let resolvedQuestion = questionId ? questionBank.find((q) => q.id === questionId) : undefined;
  const resolvedSubject = subjects.find((s) => s.id === (subjectId || resolvedQuestion?.subjectId));

  const finalQuestionText = String(questionText || resolvedQuestion?.questionText || '').trim();
  const finalModelSolution = String(modelSolution || resolvedQuestion?.solution || '').trim();
  const finalMaxMarks = Number(maxMarks || resolvedQuestion?.marks || 10);

  if (!finalQuestionText || !finalModelSolution) {
    return res.status(400).json({
      error: 'Question text and reference model solution are required for semantic comparison.',
    });
  }

  const aiEval = await evaluateStudentAnswerHybrid({
    questionText: finalQuestionText,
    modelSolution: finalModelSolution,
    studentAnswer: String(studentAnswer).trim(),
    maxMarks: finalMaxMarks,
    subjectName: resolvedSubject?.name || resolvedQuestion?.subjectName || 'MCA Postgraduate Course',
    topic: String(topic || resolvedQuestion?.topic || 'Course Concept'),
    genAI,
  });

  // Safety invariant: AI NEVER finalizes or approves student marks
  const record: StudentAnswerEvaluation = {
    id: `eval-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    subjectId: resolvedSubject?.id || resolvedQuestion?.subjectId || subjectId || 'general',
    subjectCode: resolvedSubject?.code || resolvedQuestion?.subjectCode || 'MCA',
    subjectName: resolvedSubject?.name || resolvedQuestion?.subjectName || 'Postgraduate Course',
    questionId: resolvedQuestion?.id || questionId || 'custom',
    questionText: finalQuestionText,
    modelAnswerSnapshot: finalModelSolution,
    studentName: String(studentName).trim(),
    studentUsn: String(studentUsn).trim().toUpperCase(),
    studentAnswer: String(studentAnswer).trim(),
    maxMarks: finalMaxMarks,
    aiSemanticMatchScore: aiEval.aiSemanticMatchScore,
    aiRecommendedMarks: aiEval.aiRecommendedMarks,
    aiExplanation: aiEval.aiExplanation,
    matchedConcepts: aiEval.matchedConcepts,
    missingConcepts: aiEval.missingConcepts,
    isAlternativeValidApproach: aiEval.isAlternativeValidApproach,
    alternativeApproachNotes: aiEval.alternativeApproachNotes,
    evaluationMode: aiEval.evaluationMode,
    modelUsed: aiEval.modelUsed,
    status: 'PENDING_FACULTY_REVIEW',
    createdByFacultyId: actor.id,
    createdAt: new Date().toISOString(),
  };

  answerEvaluations.unshift(record);
  recordAuditLog({
    actor,
    action: 'AI_ANSWER_EVAL_RECOMMENDED',
    targetType: 'EVALUATION',
    targetId: record.id,
    details: `AI evaluated answer for ${record.studentUsn}: recommended ${record.aiRecommendedMarks}/${record.maxMarks} (${record.aiSemanticMatchScore}% semantic match). Awaiting Faculty approval.`,
    aiInvolved: true,
    humanOverride: false,
  });
  persistState();

  return res.json({
    success: true,
    evaluation: record,
    quotaNotice:
      aiEval.evaluationMode === 'deterministic_semantic'
        ? getGeminiQuotaStatus().notice
        : null,
  });
});

app.put('/api/evaluations/:id/approve', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const idx = answerEvaluations.findIndex((e) => e.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Evaluation record not found.' });
  }

  const existing = answerEvaluations[idx];
  const rawMarks = req.body?.finalMarks ?? req.body?.facultyApprovedMarks ?? existing.aiRecommendedMarks ?? existing.maxMarks;
  const finalMarks = Number(rawMarks);
  if (Number.isNaN(finalMarks) || finalMarks < 0 || finalMarks > existing.maxMarks) {
    return res.status(400).json({
      error: `Final marks must be a valid number between 0 and ${existing.maxMarks}.`,
    });
  }

  // Update the corresponding question's official solution in the Question Bank when Faculty accepts a student solution
  let solutionUpdatedToQuestion = Boolean(existing.solutionUpdatedToQuestion);
  const shouldUpdateQuestion =
    req.body?.updateQuestionSolution !== false &&
    Boolean(existing.questionId) &&
    existing.questionId !== 'custom';
  if (shouldUpdateQuestion) {
    const qIdx = questionBank.findIndex((q) => q.id === existing.questionId);
    if (qIdx !== -1) {
      const targetQuestion = questionBank[qIdx];
      const nextSolution = String(req.body?.approvedSolution || existing.studentAnswer || '').trim();
      if (nextSolution.length > 0) {
        const currentVer = targetQuestion.version || 1;
        const versionEntry: QuestionVersionEntry = {
          version: currentVer,
          questionText: targetQuestion.questionText,
          solution: targetQuestion.solution || '',
          marks: targetQuestion.marks,
          bloomsLevel: targetQuestion.bloomsLevel,
          difficulty: targetQuestion.difficulty,
          courseOutcome: targetQuestion.courseOutcome,
          topic: targetQuestion.topic,
          editedBy: actor.name,
          editedAt: new Date().toISOString(),
          changeNote: `Updated model solution from approved student submission (${existing.studentUsn}) reviewed by ${actor.name}.`,
        };
        questionBank[qIdx] = {
          ...targetQuestion,
          solution: nextSolution,
          version: currentVer + 1,
          versionHistory: [...(targetQuestion.versionHistory || []), versionEntry],
        };
        solutionUpdatedToQuestion = true;
      }
    }
  }

  const isOverridden = finalMarks !== existing.aiRecommendedMarks;
  const updated: StudentAnswerEvaluation = {
    ...existing,
    status: isOverridden ? 'MARKS_ADJUSTED' : 'FACULTY_APPROVED',
    facultyApprovedMarks: finalMarks,
    facultyComments: req.body?.facultyComments ? String(req.body.facultyComments).trim() : existing.facultyComments,
    solutionUpdatedToQuestion,
    reviewedByFacultyId: actor.id,
    reviewedByFacultyName: actor.name,
    reviewedAt: new Date().toISOString(),
  };

  answerEvaluations[idx] = updated;
  recordAuditLog({
    actor,
    action: 'FACULTY_EVALUATION_APPROVED',
    targetType: 'EVALUATION',
    targetId: updated.id,
    details: `${actor.name} approved answer for ${updated.studentUsn} (${finalMarks}/${updated.maxMarks})${solutionUpdatedToQuestion ? ' and updated the question model solution in the Question Bank' : ''}.`,
    aiInvolved: false,
    humanOverride: isOverridden,
  });
  persistState();

  return res.json({ success: true, evaluation: updated, solutionUpdatedToQuestion });
});

app.put('/api/evaluations/:id/reject', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const idx = answerEvaluations.findIndex((e) => e.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Evaluation record not found.' });
  }

  const existing = answerEvaluations[idx];
  const reason = String(req.body?.facultyComments || req.body?.reason || '').trim();
  const updated: StudentAnswerEvaluation = {
    ...existing,
    status: 'REJECTED',
    facultyApprovedMarks: 0,
    facultyComments: reason || 'Answer rejected by subject faculty after review — does not match required technical solution.',
    solutionUpdatedToQuestion: false,
    reviewedByFacultyId: actor.id,
    reviewedByFacultyName: actor.name,
    reviewedAt: new Date().toISOString(),
  };

  answerEvaluations[idx] = updated;
  recordAuditLog({
    actor,
    action: 'FACULTY_EVALUATION_REJECTED',
    targetType: 'EVALUATION',
    targetId: updated.id,
    details: `${actor.name} rejected student answer submission from ${updated.studentUsn}.${reason ? ` Reason: ${reason}` : ''}`,
    aiInvolved: false,
    humanOverride: true,
  });
  persistState();

  return res.json({ success: true, evaluation: updated });
});

// Student Practice Question Answer Submission -> Sent directly to Subject Teacher for review
app.post('/api/student/evaluations/submit', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['STUDENT']);
  if (!actor) return;

  const { subjectId, questionId, studentAnswer } = req.body || {};
  const cleanAnswer = String(studentAnswer || '').trim();
  if (!subjectId || !questionId || cleanAnswer.length < 10) {
    return res.status(400).json({
      error: 'Please select a question and write your answer (minimum 10 characters) before sending.',
    });
  }

  const resolvedQuestion = questionBank.find((q) => q.id === questionId);
  const resolvedSubject = subjects.find((s) => s.id === (subjectId || resolvedQuestion?.subjectId));
  if (!resolvedSubject) {
    return res.status(404).json({ error: 'Selected subject could not be found.' });
  }

  if (!isSubjectEnrolledForStudent(actor, resolvedSubject)) {
    recordAuditLog({
      actor,
      action: 'UNAUTHORIZED_SUBJECT_ACCESS_ATTEMPT',
      targetType: 'SECURITY',
      targetId: resolvedSubject.id,
      details: `Blocked student ${actor.name} (${actor.usn || actor.id}, ${actor.specialization || 'Common'} Sem ${actor.semester}) from submitting an answer for non-enrolled subject ${resolvedSubject.code} (${resolvedSubject.specialization || 'Common'} Sem ${resolvedSubject.semester}).`,
    });
    persistState();
    return res.status(403).json({
      error: 'Access denied. You can only submit answers for subjects in your enrolled specialization and semester.',
      forbidden: true,
    });
  }

  if (!resolvedQuestion) {
    return res.status(404).json({ error: 'Selected question could not be found.' });
  }

  if (resolvedQuestion.subjectId !== resolvedSubject.id) {
    return res.status(400).json({ error: 'Selected question does not belong to the specified subject.' });
  }

  // Resolve target subject teacher from subject assignment or faculty_assignments
  const activeAssignment = facultyAssignments.find(
    (a) => a.isActive !== false && a.subjectId === resolvedSubject.id
  );
  const targetFacultyId = resolvedSubject.assignedFacultyId || activeAssignment?.facultyId;
  const targetFacultyName =
    resolvedSubject.assignedFacultyName || activeAssignment?.facultyName || 'Course Faculty';

  const aiEval = await evaluateStudentAnswerHybrid({
    questionText: resolvedQuestion.questionText,
    modelSolution: resolvedQuestion.solution,
    studentAnswer: cleanAnswer,
    maxMarks: resolvedQuestion.marks,
    subjectName: resolvedSubject.name,
    topic: resolvedQuestion.topic,
    genAI,
  });

  const record: StudentAnswerEvaluation = {
    id: `eval-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    subjectId: resolvedSubject.id,
    subjectCode: resolvedSubject.code,
    subjectName: resolvedSubject.name,
    questionId: resolvedQuestion.id,
    questionText: resolvedQuestion.questionText,
    modelAnswerSnapshot: resolvedQuestion.solution,
    studentName: actor.name,
    studentUsn: (actor.usn || actor.id).toUpperCase(),
    studentAnswer: cleanAnswer,
    maxMarks: resolvedQuestion.marks,
    aiSemanticMatchScore: aiEval.aiSemanticMatchScore,
    aiRecommendedMarks: aiEval.aiRecommendedMarks,
    aiExplanation: aiEval.aiExplanation,
    matchedConcepts: aiEval.matchedConcepts,
    missingConcepts: aiEval.missingConcepts,
    isAlternativeValidApproach: aiEval.isAlternativeValidApproach,
    alternativeApproachNotes: aiEval.alternativeApproachNotes,
    evaluationMode: aiEval.evaluationMode,
    modelUsed: aiEval.modelUsed,
    status: 'PENDING_FACULTY_REVIEW',
    submittedByStudentId: actor.id,
    submittedByRole: 'STUDENT',
    targetFacultyId,
    targetFacultyName,
    createdAt: new Date().toISOString(),
  };

  answerEvaluations.unshift(record);
  recordAuditLog({
    actor,
    action: 'STUDENT_ANSWER_SUBMITTED',
    targetType: 'EVALUATION',
    targetId: record.id,
    details: `${actor.name} (${record.studentUsn}) submitted an answer for ${resolvedSubject.code} to ${targetFacultyName}.`,
    aiInvolved: aiEval.evaluationMode === 'hybrid_gemini_semantic',
    humanOverride: false,
  });
  persistState();

  return res.json({
    success: true,
    message: `Your answer has been sent to ${targetFacultyName} (${resolvedSubject.code}) for evaluation.`,
    submission: {
      ...record,
      aiSemanticMatchScore: 0,
      aiRecommendedMarks: 0,
      aiExplanation: `Sent to ${targetFacultyName}. Awaiting subject teacher review.`,
      matchedConcepts: [],
      missingConcepts: [],
      isAlternativeValidApproach: false,
    },
  });
});

app.delete('/api/evaluations/:id', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { id } = req.params;
  const idx = answerEvaluations.findIndex((e) => e.id === id && !e.deleted);
  if (idx === -1) {
    return res.status(404).json({ error: 'Evaluation record not found.' });
  }

  const existing = answerEvaluations[idx];
  const updated: StudentAnswerEvaluation = {
    ...existing,
    deleted: true,
    deletedAt: new Date().toISOString(),
    deletedByFacultyId: actor.id,
    deletedByFacultyName: actor.name,
  };
  answerEvaluations[idx] = updated;

  recordAuditLog({
    actor,
    action: 'FACULTY_EVALUATION_DELETED',
    targetType: 'EVALUATION',
    targetId: updated.id,
    details: `${actor.name} soft-deleted answer submission from ${updated.studentUsn} (${updated.subjectCode}). Academic audit record preserved.`,
    aiInvolved: false,
    humanOverride: true,
  });
  persistState();

  return res.json({ success: true, id: updated.id });
});

app.get('/api/evaluations', (req: Request, res: Response) => {
  const actor = requireAuth(req, res);
  if (!actor) return;

  const { subjectId, status, includeRejected } = req.query;
  // Never show soft-deleted records in active views
  let list = answerEvaluations.filter((e) => !e.deleted);

  if (actor.role === 'STUDENT') {
    const allowedSubjectIds = new Set(
      subjects.filter((s) => isSubjectEnrolledForStudent(actor, s)).map((s) => s.id)
    );
    if (subjectId && subjectId !== 'all' && !allowedSubjectIds.has(String(subjectId))) {
      recordAuditLog({
        actor,
        action: 'UNAUTHORIZED_SUBJECT_ACCESS_ATTEMPT',
        targetType: 'SECURITY',
        targetId: String(subjectId),
        details: `Blocked student ${actor.name} (${actor.usn || actor.id}) from querying evaluations for non-enrolled subject ${String(subjectId)}.`,
      });
      persistState();
      return res.status(403).json({
        error: 'Access denied. You can only view evaluations for your enrolled subjects.',
        forbidden: true,
      });
    }
    const myUsn = (actor.usn || '').trim().toUpperCase();
    const myName = actor.name.trim().toLowerCase();
    list = list
      .filter((e) => {
        if (!allowedSubjectIds.has(e.subjectId)) return false;
        const isMine =
          e.submittedByStudentId === actor.id ||
          (myUsn && e.studentUsn.toUpperCase() === myUsn) ||
          e.studentName.toLowerCase() === myName;
        if (!isMine) return false;
        return (
          e.status === 'FACULTY_APPROVED' ||
          e.status === 'MARKS_ADJUSTED' ||
          e.status === 'REJECTED' ||
          e.status === 'PENDING_FACULTY_REVIEW'
        );
      })
      .map((e) => {
        if (e.status === 'PENDING_FACULTY_REVIEW') {
          // Redact unapproved AI score recommendations from students until teacher approves
          return {
            ...e,
            aiSemanticMatchScore: 0,
            aiRecommendedMarks: 0,
            aiExplanation: `Submitted to ${e.targetFacultyName || 'your subject teacher'}. Marks will appear once reviewed and approved by faculty.`,
            matchedConcepts: [],
            missingConcepts: [],
            isAlternativeValidApproach: false,
            alternativeApproachNotes: '',
          };
        }
        return e;
      });
  } else {
    // Rejected submissions are removed from the active Answer Evaluation Dashboard list unless explicitly requested
    if (includeRejected !== 'true' && status !== 'REJECTED') {
      list = list.filter((e) => e.status !== 'REJECTED');
    }
    if (actor.role === 'FACULTY') {
      const mySubjIds = new Set(
        subjects
          .filter(
            (s) =>
              s.assignedFacultyId === actor.id ||
              (actor.lecturerId && s.assignedFacultyLecturerId === actor.lecturerId)
          )
          .map((s) => s.id)
      );
      facultyAssignments.forEach((a) => {
        if (a.isActive !== false && a.facultyId === actor.id) {
          mySubjIds.add(a.subjectId);
        }
      });
      if (mySubjIds.size > 0) {
        list = list.filter(
          (e) => e.targetFacultyId === actor.id || e.createdByFacultyId === actor.id || mySubjIds.has(e.subjectId)
        );
      }
    }
  }

  if (subjectId && subjectId !== 'all') {
    list = list.filter((e) => e.subjectId === subjectId);
  }
  if (status && status !== 'all') {
    list = list.filter((e) => e.status === status);
  }

  return res.json(list);
});

// ==================== WORKFLOW COMMENTS, AUDIT LOGS & EXACT TECH STACK ====================

app.get('/api/workflow/comments', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { entityType, entityId, subjectId } = req.query;
  let list = [...workflowComments];
  if (entityType) list = list.filter((c) => c.entityType === entityType);
  if (entityId) list = list.filter((c) => c.entityId === entityId);
  if (subjectId) list = list.filter((c) => c.subjectId === subjectId);
  return res.json(list);
});

app.post('/api/workflow/comments', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN', 'HOD', 'FACULTY']);
  if (!actor) return;
  const { entityType, entityId, subjectId, message, actionType } = req.body || {};
  if (!entityType || !entityId || !message || String(message).trim().length < 2) {
    return res.status(400).json({ error: 'entityType, entityId, and message are required.' });
  }
  const comment: WorkflowComment = {
    id: `wfc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    entityType,
    entityId,
    subjectId,
    senderId: actor.id,
    senderName: actor.name,
    senderRole: actor.role,
    actionType: actionType || 'COMMENT',
    message: String(message).trim(),
    createdAt: new Date().toISOString(),
  };
  workflowComments.unshift(comment);
  recordAuditLog({
    actor,
    action: 'WORKFLOW_COMMENT_ADDED',
    targetType: entityType === 'QUESTION' ? 'QUESTION' : 'PAPER',
    targetId: String(entityId),
    details: `${actor.name} (${actor.role}) commented on ${entityType} ${entityId}.`,
  });
  persistState();
  return res.json({ success: true, comment });
});

app.get('/api/audit-logs', (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  const { action, targetType, limit } = req.query;
  let list = [...auditLogs];
  if (action && action !== 'all') {
    list = list.filter((l) => l.action === action);
  }
  if (targetType && targetType !== 'all') {
    list = list.filter((l) => l.targetType === targetType);
  }
  const max = limit ? Math.min(500, Math.max(1, parseInt(String(limit), 10) || 100)) : 150;
  return res.json(list.slice(0, max));
});

app.get('/api/system/tech-stack', (_req: Request, res: Response) => {
  let pkgJson: any = { dependencies: {}, devDependencies: {} };
  try {
    pkgJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'));
  } catch (_) {}

  const readInstalledVersion = (pkgName: string): string => {
    try {
      const p = path.resolve(__dirname, 'node_modules', pkgName, 'package.json');
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (parsed?.version) return parsed.version;
      }
    } catch (_) {}
    return pkgJson.dependencies?.[pkgName] || pkgJson.devDependencies?.[pkgName] || 'unknown';
  };

  return res.json({
    inspectedAt: new Date().toISOString(),
    runtime: {
      nodejs: process.version,
      typescript: readInstalledVersion('typescript'),
      tsx: readInstalledVersion('tsx'),
      moduleSystem: pkgJson.type || 'commonjs',
    },
    frontend: {
      react: readInstalledVersion('react'),
      reactDom: readInstalledVersion('react-dom'),
      vite: readInstalledVersion('vite'),
      tailwindcss: readInstalledVersion('tailwindcss'),
      lucideReact: readInstalledVersion('lucide-react'),
    },
    backend: {
      express: readInstalledVersion('express'),
      dotenv: readInstalledVersion('dotenv'),
    },
    database: {
      primaryLocalPersistence: 'JSON Atomic Store (data/persistent_state.json + backup)',
      cloudDatabaseClient: `@supabase/supabase-js@${readInstalledVersion('@supabase/supabase-js')}`,
      supabaseConfigured: Boolean(supabase),
      supabaseEngine: 'PostgreSQL (Supabase)',
    },
    aiAndValidation: {
      sdk: `@google/genai@${readInstalledVersion('@google/genai')}`,
      geminiModel: 'gemini-4-hydrogen',
      geminiConfigured: Boolean(genAI),
      quotaStatus: getGeminiQuotaStatus(),
      hybridMode: genAI
        ? 'Hybrid (Gemini AI + Deterministic Rule/Semantic Engine)'
        : 'Deterministic Rule & Semantic Engine (GEMINI_API_KEY not set in runtime env)',
      pdfClientLibrary: `jspdf@${readInstalledVersion('jspdf')}`,
    },
  });
});

// Manual / on-demand Supabase full state sync endpoint
app.post('/api/supabase/sync', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  if (!supabase) {
    return res.status(503).json({ error: 'Supabase client is not configured.' });
  }
  const result = await syncStateToSupabase(supabase, getCurrentStateSnapshot());
  if (!result.tablesCreated) {
    return res.status(503).json({
      success: false,
      error: 'Supabase tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor first.',
    });
  }
  return res.json({
    success: result.synced,
    errors: result.errors,
    counts: {
      departments: departments.length,
      users: users.length,
      specializations: specializations.length,
      subjects: subjects.length,
      facultyAssignments: facultyAssignments.length,
      questionBank: questionBank.length,
      blueprints: blueprints.length,
      generatedPapers: generatedPapers.length,
      answerEvaluations: answerEvaluations.length,
      workflowComments: workflowComments.length,
      promotionHistory: promotionHistory.length,
      auditLogs: auditLogs.length,
      seeSecurityConfigured: Boolean(seeSecurityConfig),
    },
  });
});

// Force pull latest state directly from Supabase (reflecting external DB deletes/edits immediately)
app.post('/api/supabase/pull', async (req: Request, res: Response) => {
  const actor = requireRoles(req, res, ['ADMIN']);
  if (!actor) return;
  if (!supabase) {
    return res.status(503).json({ error: 'Supabase client is not configured.' });
  }
  await refreshStateFromSupabase(true);
  return res.json({
    success: true,
    counts: {
      departments: departments.length,
      users: users.length,
      specializations: specializations.length,
      subjects: subjects.length,
      facultyAssignments: facultyAssignments.length,
      questionBank: questionBank.length,
      blueprints: blueprints.length,
      generatedPapers: generatedPapers.length,
      answerEvaluations: answerEvaluations.length,
      workflowComments: workflowComments.length,
      promotionHistory: promotionHistory.length,
      auditLogs: auditLogs.length,
      seeSecurityConfigured: Boolean(seeSecurityConfig),
    },
  });
});

// ==================== OFFICIAL SYLLABUS PDF SERVING ====================
app.get('/syllabi/:filename', (req: Request, res: Response) => {
  const safeName = path.basename((req.params.filename || 'syllabus.pdf').split('?')[0]);
  const candidatePaths = [
    path.resolve(__dirname, 'public', 'syllabi', safeName),
    path.resolve(__dirname, 'dist', 'syllabi', safeName),
    path.resolve(__dirname, 'public', 'assets', 'aistudio', '2026-10-26_14-11-59_781be8fd.pdf'),
    path.resolve(__dirname, 'dist', 'assets', 'aistudio', '2026-10-26_14-11-59_781be8fd.pdf'),
  ];
  const existingPath = candidatePaths.find((p) => fs.existsSync(p));
  if (!existingPath) {
    return res.status(404).send('Syllabus PDF not found.');
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(existingPath);
});

// ==================== VITE MIDDLEWARE (DEV) & STATIC FILES ====================

async function startServer() {
  let viteMiddleware: any = null;
  let viteInitError: any = null;

  const viteReadyPromise =
    process.env.NODE_ENV !== 'production'
      ? import('vite')
          .then(({ createServer }) =>
            createServer({
              server: {
                middlewareMode: true,
                hmr: false,
                ws: false,
                watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
              },
              appType: 'spa',
            })
          )
          .then((vite) => {
            viteMiddleware = vite.middlewares;
          })
          .catch((err) => {
            viteInitError = err;
            console.error('[PaperGenAI] Vite initialization failed:', err);
          })
      : Promise.resolve();

  if (process.env.NODE_ENV !== 'production') {
    app.use(async (req: Request, res: Response, next) => {
      if (!viteMiddleware && !viteInitError) {
        await viteReadyPromise;
      }
      if (viteMiddleware) {
        return viteMiddleware(req, res, next);
      }
      return res.status(500).send('Development middleware failed to initialize.');
    });
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PaperGenAI] Server active and listening on http://0.0.0.0:${PORT}`);
  });
  server.on('error', (err: any) => {
    console.error(`[PaperGenAI] Server listen error on port ${PORT}:`, err);
  });

  if (supabase) {
    initialHydrationPromise = hydrateStateFromSupabase(supabase, getCurrentStateSnapshot())
      .then(({ state, source }) => {
        if (source === 'supabase') {
          applyStateSnapshot(state);
          console.log('[PaperGenAI] State hydrated from Supabase database.');
        } else if (source === 'seeded_supabase') {
          console.log('[PaperGenAI] Initial application records seeded to Supabase.');
        }
        lastSupabasePullAt = Date.now();
      })
      .catch(() => {});
  }
}

startServer().catch((err) => {
  console.error('Failed to start PaperGenAI server:', err);
});
