/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  BloomsLevel,
  Difficulty,
  QuestionBankItem,
  QuestionValidationAssessment,
  Subject,
} from '../src/types/index.ts';

const STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in',
  'for', 'with', 'by', 'as', 'from', 'that', 'this', 'are', 'be', 'it', 'into',
  'explain', 'describe', 'discuss', 'write', 'what', 'how', 'why', 'define',
  'compare', 'contrast', 'illustrate', 'using', 'example', 'examples', 'suitable',
]);

// Shared Gemini rate-limit / quota circuit breaker so 429 responses never spam logs or retry doomed requests
let geminiCooldownUntil = 0;
let geminiQuotaNotice: string | null = null;
let lastCooldownLogAt = 0;

export function shouldSkipGemini(): boolean {
  if (Date.now() < geminiCooldownUntil) {
    return true;
  }
  if (geminiCooldownUntil !== 0) {
    geminiCooldownUntil = 0;
    geminiQuotaNotice = null;
  }
  return false;
}

export function getGeminiQuotaStatus(): {
  coolingDown: boolean;
  cooldownUntil: number | null;
  notice: string | null;
} {
  const active = shouldSkipGemini();
  return {
    coolingDown: active,
    cooldownUntil: active ? geminiCooldownUntil : null,
    notice: active ? geminiQuotaNotice : null,
  };
}

export function noteGeminiQuotaError(
  err: unknown,
  contextLabel: string
): { isQuotaError: boolean; notice: string } {
  const rawMsg = String((err as any)?.message || err || '');
  const lower = rawMsg.toLowerCase();
  const isQuotaError =
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('rate-limit');

  if (isQuotaError) {
    const isDaily =
      lower.includes('perday') ||
      lower.includes('per day') ||
      lower.includes('requestsperday');
    const retryMatch = rawMsg.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i) || rawMsg.match(/retry in\s+(\d+)s/i);
    const parsedDelaySec = retryMatch ? parseInt(retryMatch[1], 10) : 0;
    const cooldownMs = isDaily
      ? Math.min(60 * 60 * 1000, Math.max(10 * 60 * 1000, parsedDelaySec * 1000))
      : Math.min(5 * 60 * 1000, Math.max(65 * 1000, parsedDelaySec * 1000));

    geminiCooldownUntil = Date.now() + cooldownMs;
    geminiQuotaNotice = isDaily
      ? 'Gemini free-tier daily quota reached. Deterministic rule & semantic validation remains active; select a billing-enabled API key in Settings > Secrets to resume Gemini AI enhancement.'
      : 'Gemini free-tier per-minute rate limit reached. Using deterministic validation briefly before automatically resuming Gemini AI.';

    const now = Date.now();
    if (now - lastCooldownLogAt > 30000) {
      lastCooldownLogAt = now;
      console.info(
        `[PaperGenAI] Gemini quota limit reached during ${contextLabel}; switched to deterministic fallback for ${Math.round(cooldownMs / 1000)}s.`
      );
    }
    return { isQuotaError: true, notice: geminiQuotaNotice };
  }

  return {
    isQuotaError: false,
    notice: `Gemini ${contextLabel} timed out or unavailable; deterministic rule engine applied.`,
  };
}

export function tokenizeNormalized(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function bigrams(str: string): Set<string> {
  const clean = String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const set = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) {
    set.add(clean.slice(i, i + 2));
  }
  return set;
}

export function computeQuestionSimilarity(a: string, b: string): number {
  const normA = String(a || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const normB = String(b || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normA || !normB) return 0;
  if (normA === normB) return 100;

  const tokA = new Set(tokenizeNormalized(normA));
  const tokB = new Set(tokenizeNormalized(normB));
  let tokInter = 0;
  tokA.forEach((t) => {
    if (tokB.has(t)) tokInter++;
  });
  const tokUnion = new Set([...tokA, ...tokB]).size;
  const jaccard = tokUnion > 0 ? tokInter / tokUnion : 0;

  const bgA = bigrams(normA);
  const bgB = bigrams(normB);
  let bgInter = 0;
  bgA.forEach((g) => {
    if (bgB.has(g)) bgInter++;
  });
  const dice = bgA.size + bgB.size > 0 ? (2 * bgInter) / (bgA.size + bgB.size) : 0;

  return Math.round(Math.min(100, (jaccard * 0.65 + dice * 0.35) * 100));
}

export function findBestDuplicateMatch(
  target: Pick<QuestionBankItem, 'id' | 'subjectId' | 'questionText'>,
  allQuestions: QuestionBankItem[]
): {
  duplicateRisk: 'none' | 'possible' | 'duplicate';
  duplicateOfId?: string;
  duplicateOfText?: string;
  similarityScore: number;
} {
  let maxSim = 0;
  let bestMatch: QuestionBankItem | undefined;

  for (const candidate of allQuestions) {
    if (candidate.id === target.id) continue;
    if (candidate.subjectId !== target.subjectId) continue;
    const sim = computeQuestionSimilarity(target.questionText, candidate.questionText);
    if (sim > maxSim) {
      maxSim = sim;
      bestMatch = candidate;
    }
  }

  if (maxSim >= 72 && bestMatch) {
    return {
      duplicateRisk: 'duplicate',
      duplicateOfId: bestMatch.id,
      duplicateOfText: bestMatch.questionText,
      similarityScore: maxSim,
    };
  }
  if (maxSim >= 50 && bestMatch) {
    return {
      duplicateRisk: 'possible',
      duplicateOfId: bestMatch.id,
      duplicateOfText: bestMatch.questionText,
      similarityScore: maxSim,
    };
  }
  return {
    duplicateRisk: 'none',
    similarityScore: maxSim,
  };
}

export function inferBloomsLevelFromText(text: string): BloomsLevel {
  const lower = String(text || '').toLowerCase();
  if (/\b(create|design|architect|formulate|construct|propose|develop|synthesize)\b/.test(lower)) {
    return 'L6 - Create';
  }
  if (/\b(evaluate|justify|critique|assess|benchmark|defend|recommend|validate|judge)\b/.test(lower)) {
    return 'L5 - Evaluate';
  }
  if (/\b(analyze|analyse|compare|contrast|differentiate|examine|inspect|deconstruct|trace|diagnose)\b/.test(lower)) {
    return 'L4 - Analyze';
  }
  if (/\b(apply|implement|solve|compute|calculate|demonstrate|execute|write an algorithm|construct a|derive|use)\b/.test(lower)) {
    return 'L3 - Apply';
  }
  if (/\b(explain|describe|summarize|discuss|illustrate|classify|interpret|outline)\b/.test(lower)) {
    return 'L2 - Understand';
  }
  if (/\b(define|list|state|recall|name|identify|what is|mention)\b/.test(lower)) {
    return 'L1 - Remember';
  }
  return 'L2 - Understand';
}

export function inferDifficulty(bloom: BloomsLevel, marks: number): Difficulty {
  const levelNum = parseInt(bloom.replace(/\D/g, ''), 10) || 2;
  if (levelNum >= 5 || (levelNum === 4 && marks >= 10)) return 'Hard';
  if (levelNum >= 3 || marks >= 7) return 'Medium';
  return 'Easy';
}

export function normalizeBloomsLevel(raw?: string, fallbackText?: string): BloomsLevel {
  const str = String(raw || '').trim().toLowerCase();
  if (str.startsWith('l1') || str.includes('remember')) return 'L1 - Remember';
  if (str.startsWith('l2') || str.includes('understand')) return 'L2 - Understand';
  if (str.startsWith('l3') || str.includes('apply')) return 'L3 - Apply';
  if (str.startsWith('l4') || str.includes('analyze') || str.includes('analyse')) return 'L4 - Analyze';
  if (str.startsWith('l5') || str.includes('evaluate')) return 'L5 - Evaluate';
  if (str.startsWith('l6') || str.includes('create')) return 'L6 - Create';
  return inferBloomsLevelFromText(fallbackText || '');
}

export function evaluateQuestionDeterministically(
  q: QuestionBankItem,
  subject: Subject | undefined,
  allQuestions: QuestionBankItem[]
): QuestionValidationAssessment {
  const issues: QuestionValidationAssessment['issuesDetected'] = [];
  const dup = findBestDuplicateMatch(q, allQuestions);

  if (dup.duplicateRisk === 'duplicate') {
    issues.push({
      code: 'DUPLICATE',
      severity: 'error',
      message: `High similarity (${dup.similarityScore}%) with existing question (${dup.duplicateOfId}).`,
    });
  } else if (dup.duplicateRisk === 'possible') {
    issues.push({
      code: 'REPEATED',
      severity: 'warning',
      message: `Moderate overlap (${dup.similarityScore}%) with existing question (${dup.duplicateOfId}). Consider rewording for variety.`,
    });
  }

  // Syllabus alignment check (strictly read-only against approved subject syllabus)
  let syllabusRelevanceScore = 50;
  let syllabusAligned = true;
  let matchedModuleNumber: number | undefined = q.moduleId;
  let matchedTopic: string | undefined = q.topic;

  const qTokens = new Set(tokenizeNormalized(`${q.questionText} ${q.topic} ${q.solution}`));

  if (subject && Array.isArray(subject.modules) && subject.modules.length > 0) {
    const assignedMod = subject.modules.find((m) => m.moduleNumber === q.moduleId);
    let bestModScore = 0;
    let bestModNum = q.moduleId;
    let bestTopicMatch = q.topic;

    for (const mod of subject.modules) {
      const modTexts = [mod.title, ...(mod.officialTopics || [])];
      for (const t of modTexts) {
        const tTokens = tokenizeNormalized(t);
        if (tTokens.length === 0) continue;
        let overlap = 0;
        tTokens.forEach((tok) => {
          if (qTokens.has(tok)) overlap++;
        });
        const score = Math.round((overlap / tTokens.length) * 100);
        if (score > bestModScore) {
          bestModScore = score;
          bestModNum = mod.moduleNumber;
          bestTopicMatch = t;
        }
      }
    }

    if (!assignedMod) {
      syllabusAligned = false;
      syllabusRelevanceScore = 20;
      issues.push({
        code: 'IRRELEVANT',
        severity: 'error',
        message: `Assigned Module ${q.moduleId} does not exist in approved syllabus for ${subject.code}.`,
      });
    } else {
      const assignedTokens = tokenizeNormalized(
        `${assignedMod.title} ${(assignedMod.officialTopics || []).join(' ')}`
      );
      let assignedOverlap = 0;
      assignedTokens.forEach((tok) => {
        if (qTokens.has(tok)) assignedOverlap++;
      });
      const assignedRatio = assignedTokens.length > 0 ? assignedOverlap / Math.min(8, assignedTokens.length) : 0;
      syllabusRelevanceScore = Math.min(100, Math.max(bestModScore, Math.round(assignedRatio * 100) + 35));

      if (bestModScore < 20 && assignedOverlap === 0) {
        syllabusAligned = false;
        syllabusRelevanceScore = Math.min(35, syllabusRelevanceScore);
        issues.push({
          code: 'IRRELEVANT',
          severity: 'error',
          message: `Question & topic "${q.topic}" show minimal keyword alignment with approved ${subject.code} Module ${q.moduleId} syllabus.`,
        });
      } else if (bestModNum !== q.moduleId && bestModScore >= 60) {
        issues.push({
          code: 'IRRELEVANT',
          severity: 'warning',
          message: `Question aligns more closely with Module ${bestModNum} ("${bestTopicMatch}") than assigned Module ${q.moduleId}.`,
        });
      }
      matchedModuleNumber = bestModNum;
      matchedTopic = bestTopicMatch;
    }
  }

  // Completeness & clarity checks
  const qLen = String(q.questionText || '').trim().length;
  const solLen = String(q.solution || '').trim().length;
  let clarityScore = 88;
  let technicalCorrectnessScore = 85;

  if (qLen < 25) {
    clarityScore -= 35;
    issues.push({
      code: 'INCOMPLETE',
      severity: 'error',
      message: 'Question stem is too brief (< 25 characters) for unambiguous postgraduate assessment.',
    });
  }
  if (solLen < 35) {
    technicalCorrectnessScore -= 35;
    issues.push({
      code: 'INCOMPLETE',
      severity: 'error',
      message: 'Model solution / answer key is missing or overly brief (< 35 characters).',
    });
  }
  if (/todo|tbd|placeholder|sample question/i.test(`${q.questionText} ${q.solution}`)) {
    technicalCorrectnessScore -= 45;
    issues.push({
      code: 'INCORRECT',
      severity: 'error',
      message: 'Placeholder or unfinished text detected inside question or solution.',
    });
  }

  // PG Suitability & Bloom / Marks alignment
  const inferredBloom = inferBloomsLevelFromText(q.questionText);
  const inferredNum = parseInt(inferredBloom.replace(/\D/g, ''), 10) || 2;
  const taggedNum = parseInt(String(q.bloomsLevel || 'L2').replace(/\D/g, ''), 10) || 2;

  let marksSuitability: QuestionValidationAssessment['marksSuitability'] = 'Appropriate';
  if (q.marks >= 8 && inferredNum === 1) {
    marksSuitability = 'Over-marked';
    issues.push({
      code: 'MARKS_MISMATCH',
      severity: 'warning',
      message: `${q.marks} marks allocated to an L1-Remember style prompt. Postgraduate ${q.marks}M questions should test analysis, design, or derivation.`,
    });
  } else if (q.marks <= 3 && inferredNum >= 5) {
    marksSuitability = 'Under-marked';
    issues.push({
      code: 'MARKS_MISMATCH',
      severity: 'warning',
      message: `Only ${q.marks} marks allocated to an L${inferredNum} evaluation/design prompt.`,
    });
  }

  if (Math.abs(inferredNum - taggedNum) >= 2) {
    issues.push({
      code: 'BLOOM_MISMATCH',
      severity: 'warning',
      message: `Tagged as ${q.bloomsLevel}, but verb structure aligns with ${inferredBloom}.`,
    });
  }

  let pgSuitabilityScore = 82;
  let conceptualDepth: QuestionValidationAssessment['conceptualDepth'] = 'Moderate';
  if (inferredNum >= 4 || qLen >= 90) {
    pgSuitabilityScore = 92;
    conceptualDepth = 'Deep Postgraduate';
  } else if (inferredNum === 1 && q.marks >= 6) {
    pgSuitabilityScore = 54;
    conceptualDepth = 'Surface';
    issues.push({
      code: 'SHALLOW_PG_DEPTH',
      severity: 'warning',
      message: 'Postgraduate MCA rigor recommends architectural reasoning, real-world scenarios, or algorithmic trade-offs over pure recall.',
    });
  }

  const coNum = Math.min(4, Math.max(1, Number(q.moduleId) || 1));
  const suggestedCO = /^CO[1-4]$/i.test(String(q.courseOutcome || ''))
    ? String(q.courseOutcome).toUpperCase()
    : `CO${coNum}`;

  const hasError = issues.some((i) => i.severity === 'error');
  const overallScore = Math.max(
    15,
    Math.min(
      100,
      Math.round(
        syllabusRelevanceScore * 0.3 +
          pgSuitabilityScore * 0.25 +
          technicalCorrectnessScore * 0.25 +
          clarityScore * 0.2 -
          (dup.duplicateRisk === 'duplicate' ? 25 : dup.duplicateRisk === 'possible' ? 8 : 0)
      )
    )
  );

  const reasoningParts = [
    `Syllabus check (${syllabusRelevanceScore}% match against ${subject?.code || 'syllabus'} Module ${q.moduleId})`,
    `PG depth classified as ${conceptualDepth} (${inferredBloom}, ${q.marks}M ${marksSuitability})`,
    dup.duplicateRisk === 'none'
      ? `No duplicate conflict detected (max similarity ${dup.similarityScore}%)`
      : `Similarity alert: ${dup.similarityScore}% match with ${dup.duplicateOfId}`,
  ];

  return {
    isValid: !hasError && overallScore >= 60,
    overallScore,
    syllabusAligned,
    syllabusRelevanceScore,
    matchedModuleNumber,
    matchedTopic,
    pgSuitabilityScore,
    technicalCorrectnessScore,
    clarityScore,
    marksSuitability,
    conceptualDepth,
    suggestedBloomsLevel: inferredBloom,
    suggestedDifficulty: inferDifficulty(inferredBloom, q.marks),
    suggestedCO,
    duplicateRisk: dup.duplicateRisk,
    duplicateOfId: dup.duplicateOfId,
    duplicateOfText: dup.duplicateOfText,
    similarityScore: dup.similarityScore,
    issuesDetected: issues,
    explainableReasoning: reasoningParts.join(' · ') + '.',
    validationMode: 'deterministic_rule_engine',
    validatedAt: new Date().toISOString(),
  };
}

export async function validateQuestionHybrid(
  q: QuestionBankItem,
  subject: Subject | undefined,
  allQuestions: QuestionBankItem[],
  genAI: GoogleGenAI | null
): Promise<QuestionValidationAssessment> {
  const det = evaluateQuestionDeterministically(q, subject, allQuestions);
  if (!genAI || shouldSkipGemini()) {
    return det;
  }

  try {
    const syllabusSummary = subject
      ? subject.modules
          .map((m) => `Module ${m.moduleNumber} (${m.title}): ${(m.officialTopics || []).join(', ')}`)
          .join('\n')
      : 'Approved syllabus metadata unavailable.';

    const prompt = `You are a Senior Postgraduate Academic Quality & Syllabus Auditor for an MCA degree program.
Evaluate the following Question Bank item strictly against the approved syllabus WITHOUT suggesting changes to the syllabus.

Approved Syllabus (${subject?.code} - ${subject?.name}):
${syllabusSummary}

Question Record:
- Assigned Module: Module ${q.moduleId}
- Topic: ${q.topic}
- Course Outcome: ${q.courseOutcome}
- Tagged Bloom Level: ${q.bloomsLevel}
- Tagged Difficulty: ${q.difficulty}
- Marks: ${q.marks}
- Question Text: "${q.questionText}"
- Model Solution: "${q.solution}"
- Deterministic Duplicate Check: similarity=${det.similarityScore}%, risk=${det.duplicateRisk}

Evaluate carefully and return JSON:
1. syllabusAligned (boolean) & syllabusRelevanceScore (0-100)
2. technicalCorrectnessScore (0-100) & clarityScore (0-100) & pgSuitabilityScore (0-100)
3. marksSuitability: "Appropriate" | "Under-marked" | "Over-marked"
4. conceptualDepth: "Surface" | "Moderate" | "Deep Postgraduate"
5. suggestedBloomsLevel: one of "L1 - Remember", "L2 - Understand", "L3 - Apply", "L4 - Analyze", "L5 - Evaluate", "L6 - Create"
6. suggestedDifficulty: "Easy" | "Medium" | "Hard"
7. suggestedCO: one of "CO1", "CO2", "CO3", "CO4"
8. issueCodes: array of detected issues from ["IRRELEVANT","INCORRECT","INCOMPLETE","MARKS_MISMATCH","BLOOM_MISMATCH","SHALLOW_PG_DEPTH"]
9. issueMessages: matching human-readable explanations for each detected issue
10. explainableReasoning: 2-3 clear sentences explaining the recommendation transparently for faculty/HOD review.`;

    const aiPromise = genAI.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            syllabusAligned: { type: Type.BOOLEAN },
            syllabusRelevanceScore: { type: Type.INTEGER },
            technicalCorrectnessScore: { type: Type.INTEGER },
            clarityScore: { type: Type.INTEGER },
            pgSuitabilityScore: { type: Type.INTEGER },
            marksSuitability: { type: Type.STRING },
            conceptualDepth: { type: Type.STRING },
            suggestedBloomsLevel: { type: Type.STRING },
            suggestedDifficulty: { type: Type.STRING },
            suggestedCO: { type: Type.STRING },
            issueCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
            issueMessages: { type: Type.ARRAY, items: { type: Type.STRING } },
            explainableReasoning: { type: Type.STRING },
          },
        },
      },
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Gemini validation timeout')), 9000)
    );
    const response = (await Promise.race([aiPromise, timeoutPromise])) as any;
    if (response?.text) {
      const parsed = JSON.parse(response.text);
      const mergedIssues = [...det.issuesDetected];
      if (Array.isArray(parsed.issueCodes)) {
        parsed.issueCodes.forEach((code: string, idx: number) => {
          const validCodes = ['IRRELEVANT', 'INCORRECT', 'INCOMPLETE', 'DUPLICATE', 'REPEATED', 'MARKS_MISMATCH', 'BLOOM_MISMATCH', 'SHALLOW_PG_DEPTH'];
          if (!validCodes.includes(code)) return;
          if (!mergedIssues.some((m) => m.code === code)) {
            mergedIssues.push({
              code: code as any,
              severity: ['IRRELEVANT', 'INCORRECT', 'INCOMPLETE', 'DUPLICATE'].includes(code) ? 'error' : 'warning',
              message: String(parsed.issueMessages?.[idx] || `${code} flagged by AI quality audit.`),
            });
          }
        });
      }

      const relScore = Math.max(0, Math.min(100, Number(parsed.syllabusRelevanceScore) || det.syllabusRelevanceScore));
      const techScore = Math.max(0, Math.min(100, Number(parsed.technicalCorrectnessScore) || det.technicalCorrectnessScore));
      const clarScore = Math.max(0, Math.min(100, Number(parsed.clarityScore) || det.clarityScore));
      const pgScore = Math.max(0, Math.min(100, Number(parsed.pgSuitabilityScore) || det.pgSuitabilityScore));
      const overall = Math.max(
        10,
        Math.min(
          100,
          Math.round(
            relScore * 0.3 +
              pgScore * 0.25 +
              techScore * 0.25 +
              clarScore * 0.2 -
              (det.duplicateRisk === 'duplicate' ? 25 : det.duplicateRisk === 'possible' ? 8 : 0)
          )
        )
      );

      const hasError = mergedIssues.some((i) => i.severity === 'error');
      const suggestedBloom = normalizeBloomsLevel(parsed.suggestedBloomsLevel, q.questionText);
      const suggestedDiff: Difficulty = ['Easy', 'Medium', 'Hard'].includes(parsed.suggestedDifficulty)
        ? (parsed.suggestedDifficulty as Difficulty)
        : det.suggestedDifficulty;
      const suggestedCO = /^CO[1-4]$/i.test(String(parsed.suggestedCO || ''))
        ? String(parsed.suggestedCO).toUpperCase()
        : det.suggestedCO;
      const marksSuit = ['Appropriate', 'Under-marked', 'Over-marked'].includes(parsed.marksSuitability)
        ? (parsed.marksSuitability as QuestionValidationAssessment['marksSuitability'])
        : det.marksSuitability;
      const depth = ['Surface', 'Moderate', 'Deep Postgraduate'].includes(parsed.conceptualDepth)
        ? (parsed.conceptualDepth as QuestionValidationAssessment['conceptualDepth'])
        : det.conceptualDepth;

      return {
        ...det,
        isValid: !hasError && overall >= 60,
        overallScore: overall,
        syllabusAligned: typeof parsed.syllabusAligned === 'boolean' ? parsed.syllabusAligned : det.syllabusAligned,
        syllabusRelevanceScore: relScore,
        technicalCorrectnessScore: techScore,
        clarityScore: clarScore,
        pgSuitabilityScore: pgScore,
        marksSuitability: marksSuit,
        conceptualDepth: depth,
        suggestedBloomsLevel: suggestedBloom,
        suggestedDifficulty: suggestedDiff,
        suggestedCO,
        issuesDetected: mergedIssues,
        explainableReasoning: String(parsed.explainableReasoning || det.explainableReasoning).trim(),
        validationMode: 'hybrid_gemini_deterministic',
        modelUsed: 'gemini-4-hydrogen',
        validatedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    noteGeminiQuotaError(err, 'question validation');
  }

  return det;
}

/**
 * Validates an entire subject's question bank in at most 1-2 batched Gemini calls
 * (instead of 1 request per question) so free-tier RPM/RPD quotas are respected.
 */
export async function validateSubjectBatchHybrid(
  targetQuestions: QuestionBankItem[],
  subject: Subject | undefined,
  allQuestions: QuestionBankItem[],
  genAI: GoogleGenAI | null
): Promise<{
  assessmentsById: Map<string, QuestionValidationAssessment>;
  geminiEnhancedCount: number;
  quotaNotice: string | null;
}> {
  const assessmentsById = new Map<string, QuestionValidationAssessment>();
  for (const q of targetQuestions) {
    assessmentsById.set(q.id, evaluateQuestionDeterministically(q, subject, allQuestions));
  }

  if (!genAI || targetQuestions.length === 0 || shouldSkipGemini()) {
    return {
      assessmentsById,
      geminiEnhancedCount: 0,
      quotaNotice: getGeminiQuotaStatus().notice,
    };
  }

  const syllabusSummary = subject
    ? subject.modules
        .map((m) => `Module ${m.moduleNumber} (${m.title}): ${(m.officialTopics || []).slice(0, 12).join(', ')}`)
        .join('\n')
    : 'Approved syllabus metadata unavailable.';

  const CHUNK_SIZE = 15;
  const MAX_CHUNKS = 2;
  const chunks: QuestionBankItem[][] = [];
  for (let i = 0; i < targetQuestions.length && chunks.length < MAX_CHUNKS; i += CHUNK_SIZE) {
    chunks.push(targetQuestions.slice(i, i + CHUNK_SIZE));
  }

  let geminiEnhancedCount = 0;
  let quotaNotice: string | null = null;

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    if (shouldSkipGemini()) {
      quotaNotice = getGeminiQuotaStatus().notice;
      break;
    }
    if (cIdx > 0) {
      await new Promise((r) => setTimeout(r, 1200));
    }

    const chunk = chunks[cIdx];
    const itemsPayload = chunk.map((q) => {
      const det = assessmentsById.get(q.id)!;
      return {
        id: q.id,
        moduleId: q.moduleId,
        topic: q.topic,
        courseOutcome: q.courseOutcome,
        bloomsLevel: q.bloomsLevel,
        marks: q.marks,
        questionText: String(q.questionText || '').slice(0, 320),
        solutionSnippet: String(q.solution || '').slice(0, 220),
        duplicateSimilarityPct: det.similarityScore,
        duplicateRisk: det.duplicateRisk,
      };
    });

    try {
      const prompt = `You are a Senior Postgraduate Academic Quality & Syllabus Auditor for an MCA degree program.
Audit each question strictly against the approved syllabus WITHOUT modifying the syllabus.

Approved Syllabus (${subject?.code || ''} - ${subject?.name || ''}):
${syllabusSummary}

Questions to audit (JSON array):
${JSON.stringify(itemsPayload)}

Return a JSON object with an "items" array containing one entry per input question id.`;

      const aiPromise = genAI.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    syllabusAligned: { type: Type.BOOLEAN },
                    syllabusRelevanceScore: { type: Type.INTEGER },
                    technicalCorrectnessScore: { type: Type.INTEGER },
                    clarityScore: { type: Type.INTEGER },
                    pgSuitabilityScore: { type: Type.INTEGER },
                    marksSuitability: { type: Type.STRING },
                    conceptualDepth: { type: Type.STRING },
                    suggestedBloomsLevel: { type: Type.STRING },
                    suggestedDifficulty: { type: Type.STRING },
                    suggestedCO: { type: Type.STRING },
                    issueCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    issueMessages: { type: Type.ARRAY, items: { type: Type.STRING } },
                    explainableReasoning: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Batch Gemini validation timeout')), 15000)
      );
      const response = (await Promise.race([aiPromise, timeoutPromise])) as any;
      if (response?.text) {
        const parsed = JSON.parse(response.text);
        const rows = Array.isArray(parsed?.items) ? parsed.items : [];
        for (const row of rows) {
          const q = chunk.find((item) => item.id === row.id);
          const det = q ? assessmentsById.get(q.id) : undefined;
          if (!q || !det) continue;

          const mergedIssues = [...det.issuesDetected];
          if (Array.isArray(row.issueCodes)) {
            row.issueCodes.forEach((code: string, idx: number) => {
              const validCodes = ['IRRELEVANT', 'INCORRECT', 'INCOMPLETE', 'DUPLICATE', 'REPEATED', 'MARKS_MISMATCH', 'BLOOM_MISMATCH', 'SHALLOW_PG_DEPTH'];
              if (!validCodes.includes(code)) return;
              if (!mergedIssues.some((m) => m.code === code)) {
                mergedIssues.push({
                  code: code as any,
                  severity: ['IRRELEVANT', 'INCORRECT', 'INCOMPLETE', 'DUPLICATE'].includes(code) ? 'error' : 'warning',
                  message: String(row.issueMessages?.[idx] || `${code} flagged by AI quality audit.`),
                });
              }
            });
          }

          const relScore = Math.max(0, Math.min(100, Number(row.syllabusRelevanceScore) || det.syllabusRelevanceScore));
          const techScore = Math.max(0, Math.min(100, Number(row.technicalCorrectnessScore) || det.technicalCorrectnessScore));
          const clarScore = Math.max(0, Math.min(100, Number(row.clarityScore) || det.clarityScore));
          const pgScore = Math.max(0, Math.min(100, Number(row.pgSuitabilityScore) || det.pgSuitabilityScore));
          const overall = Math.max(
            10,
            Math.min(
              100,
              Math.round(
                relScore * 0.3 +
                  pgScore * 0.25 +
                  techScore * 0.25 +
                  clarScore * 0.2 -
                  (det.duplicateRisk === 'duplicate' ? 25 : det.duplicateRisk === 'possible' ? 8 : 0)
              )
            )
          );
          const hasError = mergedIssues.some((i) => i.severity === 'error');
          const suggestedBloom = normalizeBloomsLevel(row.suggestedBloomsLevel, q.questionText);
          const suggestedDiff: Difficulty = ['Easy', 'Medium', 'Hard'].includes(row.suggestedDifficulty)
            ? (row.suggestedDifficulty as Difficulty)
            : det.suggestedDifficulty;
          const suggestedCO = /^CO[1-4]$/i.test(String(row.suggestedCO || ''))
            ? String(row.suggestedCO).toUpperCase()
            : det.suggestedCO;
          const marksSuit = ['Appropriate', 'Under-marked', 'Over-marked'].includes(row.marksSuitability)
            ? (row.marksSuitability as QuestionValidationAssessment['marksSuitability'])
            : det.marksSuitability;
          const depth = ['Surface', 'Moderate', 'Deep Postgraduate'].includes(row.conceptualDepth)
            ? (row.conceptualDepth as QuestionValidationAssessment['conceptualDepth'])
            : det.conceptualDepth;

          assessmentsById.set(q.id, {
            ...det,
            isValid: !hasError && overall >= 60,
            overallScore: overall,
            syllabusAligned: typeof row.syllabusAligned === 'boolean' ? row.syllabusAligned : det.syllabusAligned,
            syllabusRelevanceScore: relScore,
            technicalCorrectnessScore: techScore,
            clarityScore: clarScore,
            pgSuitabilityScore: pgScore,
            marksSuitability: marksSuit,
            conceptualDepth: depth,
            suggestedBloomsLevel: suggestedBloom,
            suggestedDifficulty: suggestedDiff,
            suggestedCO,
            issuesDetected: mergedIssues,
            explainableReasoning: String(row.explainableReasoning || det.explainableReasoning).trim(),
            validationMode: 'hybrid_gemini_deterministic',
            modelUsed: 'gemini-4-hydrogen',
            validatedAt: new Date().toISOString(),
          });
          geminiEnhancedCount++;
        }
      }
    } catch (err) {
      const info = noteGeminiQuotaError(err, 'batch subject audit');
      if (info.isQuotaError) {
        quotaNotice = info.notice;
        break;
      }
    }
  }

  return {
    assessmentsById,
    geminiEnhancedCount,
    quotaNotice: quotaNotice || getGeminiQuotaStatus().notice,
  };
}

export async function evaluateStudentAnswerHybrid(params: {
  questionText: string;
  modelSolution: string;
  studentAnswer: string;
  maxMarks: number;
  subjectName: string;
  topic: string;
  genAI: GoogleGenAI | null;
}): Promise<{
  aiSemanticMatchScore: number;
  aiRecommendedMarks: number;
  aiExplanation: string;
  matchedConcepts: string[];
  missingConcepts: string[];
  isAlternativeValidApproach: boolean;
  alternativeApproachNotes: string;
  evaluationMode: 'hybrid_gemini_semantic' | 'deterministic_semantic';
  modelUsed?: string;
}> {
  const { questionText, modelSolution, studentAnswer, maxMarks, subjectName, topic, genAI } = params;

  // Deterministic semantic concept baseline
  const modelTokens = Array.from(new Set(tokenizeNormalized(modelSolution)));
  const studentTokens = new Set(tokenizeNormalized(studentAnswer));
  const matched = modelTokens.filter((t) => studentTokens.has(t));
  const missing = modelTokens.filter((t) => !studentTokens.has(t));
  const rawCoverage = modelTokens.length > 0 ? matched.length / modelTokens.length : 0;
  const lengthFactor = Math.min(1, String(studentAnswer || '').trim().length / Math.max(40, String(modelSolution || '').trim().length * 0.45));
  const baseScore = Math.round(Math.min(100, (rawCoverage * 0.7 + lengthFactor * 0.3) * 100));
  const roundHalf = (n: number) => Math.round(Math.max(0, Math.min(maxMarks, n)) * 2) / 2;

  if (genAI && !shouldSkipGemini()) {
    try {
      const prompt = `You are a fair, impartial postgraduate university examiner evaluating a student's answer for "${subjectName}" (Topic: ${topic}).
CRITICAL FAIRNESS RULE: Recognize technically valid ALTERNATIVE student answers, algorithms, notations, or real-world formulations even if wording differs from the reference model solution! Your marks are ONLY a recommendation—human faculty approve final marks.

Question (${maxMarks} Marks):
"${questionText}"

Reference Model Solution:
"${modelSolution}"

Student Submitted Answer:
"${studentAnswer}"

Evaluate conceptually and return strictly JSON:
- semanticMatchScore (integer 0-100)
- recommendedMarks (number 0 to ${maxMarks}, steps of 0.5)
- isAlternativeValidApproach (boolean — true if student used a valid alternative technical approach/reasoning)
- alternativeApproachNotes (string explaining any alternative valid reasoning recognized, or "Standard alignment with marking key")
- matchedConcepts (array of key technical concepts accurately covered by the student)
- missingConcepts (array of important concepts omitted or inaccurate)
- explanation (clear 2-4 sentence rubric-based explanation for faculty review explaining why this mark is recommended).`;

      const aiPromise = genAI.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              semanticMatchScore: { type: Type.INTEGER },
              recommendedMarks: { type: Type.NUMBER },
              isAlternativeValidApproach: { type: Type.BOOLEAN },
              alternativeApproachNotes: { type: Type.STRING },
              matchedConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
              explanation: { type: Type.STRING },
            },
          },
        },
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Answer evaluation timeout')), 12000)
      );
      const res = (await Promise.race([aiPromise, timeoutPromise])) as any;
      if (res?.text) {
        const parsed = JSON.parse(res.text);
        return {
          aiSemanticMatchScore: Math.max(0, Math.min(100, Number(parsed.semanticMatchScore) || baseScore)),
          aiRecommendedMarks: roundHalf(Number(parsed.recommendedMarks ?? (baseScore / 100) * maxMarks)),
          aiExplanation: String(parsed.explanation || 'Evaluated semantically against rubric concepts.'),
          matchedConcepts: Array.isArray(parsed.matchedConcepts) ? parsed.matchedConcepts.slice(0, 8).map(String) : matched.slice(0, 6),
          missingConcepts: Array.isArray(parsed.missingConcepts) ? parsed.missingConcepts.slice(0, 8).map(String) : missing.slice(0, 6),
          isAlternativeValidApproach: Boolean(parsed.isAlternativeValidApproach),
          alternativeApproachNotes: String(parsed.alternativeApproachNotes || ''),
          evaluationMode: 'hybrid_gemini_semantic',
          modelUsed: 'gemini-4-hydrogen',
        };
      }
    } catch (err) {
      noteGeminiQuotaError(err, 'answer evaluation');
    }
  }

  const quotaStatus = getGeminiQuotaStatus();
  return {
    aiSemanticMatchScore: baseScore,
    aiRecommendedMarks: roundHalf((baseScore / 100) * maxMarks),
    aiExplanation: `Deterministic concept-overlap evaluation matched ${matched.length} of ${modelTokens.length} core technical concepts (${baseScore}% coverage). Faculty verification is required before finalizing marks.`,
    matchedConcepts: matched.slice(0, 8),
    missingConcepts: missing.slice(0, 8),
    isAlternativeValidApproach: false,
    alternativeApproachNotes:
      quotaStatus.notice ||
      'Deterministic concept matcher applied (Gemini semantic expansion unavailable).',
    evaluationMode: 'deterministic_semantic',
  };
}

export function computeQuestionBankAnalytics(
  subjects: Subject[],
  questions: QuestionBankItem[],
  filterSubjectId?: string
) {
  const scopedSubjects = filterSubjectId
    ? subjects.filter((s) => s.id === filterSubjectId)
    : subjects;
  const scopedIds = new Set(scopedSubjects.map((s) => s.id));
  const scopedQuestions = questions.filter((q) => scopedIds.has(q.subjectId));

  const bloomLevels: BloomsLevel[] = [
    'L1 - Remember',
    'L2 - Understand',
    'L3 - Apply',
    'L4 - Analyze',
    'L5 - Evaluate',
    'L6 - Create',
  ];
  const bloomDistribution: Record<string, number> = {};
  bloomLevels.forEach((b) => (bloomDistribution[b] = 0));

  const difficultyDistribution: Record<string, number> = { Easy: 0, Medium: 0, Hard: 0 };
  const coDistribution: Record<string, number> = { CO1: 0, CO2: 0, CO3: 0, CO4: 0 };
  const reviewStatusDistribution: Record<string, number> = {
    DRAFT: 0,
    PENDING_HOD_REVIEW: 0,
    REVISION_REQUESTED: 0,
    APPROVED: 0,
    REJECTED: 0,
  };

  let validatedCount = 0;
  let totalQualityScore = 0;
  let totalPgScore = 0;
  let flaggedIssuesCount = 0;
  const duplicatePairs: Array<{
    subjectCode: string;
    questionIdA: string;
    questionIdB: string;
    similarityScore: number;
    textA: string;
    textB: string;
  }> = [];
  const seenPairKeys = new Set<string>();

  scopedQuestions.forEach((q) => {
    const normBloom = normalizeBloomsLevel(q.bloomsLevel, q.questionText);
    bloomDistribution[normBloom] = (bloomDistribution[normBloom] || 0) + 1;
    difficultyDistribution[q.difficulty] = (difficultyDistribution[q.difficulty] || 0) + 1;
    const coKey = /^CO[1-4]$/i.test(q.courseOutcome || '') ? q.courseOutcome.toUpperCase() : 'CO4';
    coDistribution[coKey] = (coDistribution[coKey] || 0) + 1;

    const rStatus = q.reviewStatus || 'APPROVED';
    reviewStatusDistribution[rStatus] = (reviewStatusDistribution[rStatus] || 0) + 1;

    const assessment = q.aiValidation;
    if (assessment) {
      validatedCount++;
      totalQualityScore += assessment.overallScore;
      totalPgScore += assessment.pgSuitabilityScore;
      if (assessment.issuesDetected.length > 0) flaggedIssuesCount++;
    }

    const dup = findBestDuplicateMatch(q, scopedQuestions);
    if (dup.duplicateRisk !== 'none' && dup.duplicateOfId) {
      const pairKey = [q.id, dup.duplicateOfId].sort().join('::');
      if (!seenPairKeys.has(pairKey)) {
        seenPairKeys.add(pairKey);
        duplicatePairs.push({
          subjectCode: q.subjectCode,
          questionIdA: q.id,
          questionIdB: dup.duplicateOfId,
          similarityScore: dup.similarityScore,
          textA: q.questionText,
          textB: dup.duplicateOfText || '',
        });
      }
    }
  });

  const subjectCoverage = scopedSubjects.map((subj) => {
    const subjQs = scopedQuestions.filter((q) => q.subjectId === subj.id);
    const modules = (subj.modules || []).map((mod) => {
      const modQs = subjQs.filter((q) => q.moduleId === mod.moduleNumber);
      const topics = mod.officialTopics || [];
      const coveredTopics = topics.filter((topic) => {
        const tTokens = tokenizeNormalized(topic);
        return modQs.some((q) => {
          const qt = `${q.topic} ${q.questionText}`.toLowerCase();
          if (qt.includes(topic.toLowerCase())) return true;
          return tTokens.length > 0 && tTokens.filter((tk) => qt.includes(tk)).length >= Math.min(2, tTokens.length);
        });
      });
      const coveragePct = topics.length > 0 ? Math.round((coveredTopics.length / topics.length) * 100) : 0;
      return {
        moduleNumber: mod.moduleNumber,
        title: mod.title,
        questionCount: modQs.length,
        totalTopics: topics.length,
        coveredTopicsCount: coveredTopics.length,
        uncoveredTopics: topics.filter((t) => !coveredTopics.includes(t)),
        coveragePercentage: coveragePct,
      };
    });

    const avgModCoverage =
      modules.length > 0
        ? Math.round(modules.reduce((acc, m) => acc + m.coveragePercentage, 0) / modules.length)
        : 0;

    return {
      subjectId: subj.id,
      subjectCode: subj.code,
      subjectName: subj.name,
      semester: subj.semester,
      totalQuestions: subjQs.length,
      syllabusCoveragePercentage: avgModCoverage,
      modules,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    totalSubjects: scopedSubjects.length,
    totalQuestions: scopedQuestions.length,
    validatedQuestions: validatedCount,
    averageQualityScore: validatedCount > 0 ? Math.round(totalQualityScore / validatedCount) : null,
    averagePgSuitabilityScore: validatedCount > 0 ? Math.round(totalPgScore / validatedCount) : null,
    flaggedQuestionsCount: flaggedIssuesCount,
    duplicatePairsCount: duplicatePairs.length,
    duplicatePairs: duplicatePairs.sort((a, b) => b.similarityScore - a.similarityScore),
    bloomDistribution,
    difficultyDistribution,
    coDistribution,
    reviewStatusDistribution,
    subjectCoverage,
  };
}

export function analyticsToCsv(
  questions: QuestionBankItem[],
  analytics: ReturnType<typeof computeQuestionBankAnalytics>
): string {
  const esc = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines: string[] = [];
  lines.push('SECTION,SUBJECT,MODULE,TOPIC,CO,BLOOM_LEVEL,DIFFICULTY,MARKS,REVIEW_STATUS,AI_QUALITY_SCORE,PG_SUITABILITY,DUPLICATE_SIMILARITY,QUESTION_TEXT');

  for (const q of questions) {
    lines.push(
      [
        'QUESTION_ITEM',
        q.subjectCode,
        `Module ${q.moduleId}`,
        q.topic,
        q.courseOutcome,
        q.bloomsLevel,
        q.difficulty,
        q.marks,
        q.reviewStatus || 'APPROVED',
        q.aiValidation?.overallScore ?? 'Not Audited',
        q.aiValidation?.pgSuitabilityScore ?? 'Not Audited',
        q.aiValidation?.similarityScore !== undefined ? `${q.aiValidation.similarityScore}%` : '0%',
        q.questionText,
      ]
        .map(esc)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SUMMARY_METRIC,VALUE');
  lines.push(`Total Subjects,${analytics.totalSubjects}`);
  lines.push(`Total Questions,${analytics.totalQuestions}`);
  lines.push(`Validated Questions,${analytics.validatedQuestions}`);
  lines.push(`Duplicate / Repeated Pairs,${analytics.duplicatePairsCount}`);
  return lines.join('\n');
}

export interface ExtractedPdfQuestion {
  moduleId: number;
  topic: string;
  questionText: string;
  marks: number;
  bloomsLevel: BloomsLevel;
  courseOutcome: string;
  difficulty: Difficulty;
  solution: string;
}

function matchBestTopicForModule(
  subject: Subject,
  moduleId: number,
  textHint: string
): string {
  const mod = (subject.modules || []).find((m) => m.moduleNumber === moduleId);
  const topics = (mod?.officialTopics || []).filter(Boolean);
  if (topics.length === 0) {
    return mod?.title || `Module ${moduleId}`;
  }
  const tokens = new Set(tokenizeNormalized(textHint));
  let bestTopic = topics[0];
  let bestScore = -1;
  for (const t of topics) {
    const tTokens = tokenizeNormalized(t);
    let score = 0;
    for (const tk of tTokens) {
      if (tokens.has(tk)) score += 1;
    }
    if (textHint.toLowerCase().includes(t.toLowerCase())) {
      score += 5;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = t;
    }
  }
  return bestTopic;
}

function normalizeExtractedMarks(rawMarks: number | undefined, fallbackText: string): number {
  if (rawMarks && Number.isFinite(rawMarks)) {
    const rounded = Math.round(rawMarks);
    if (rounded >= 8 && rounded <= 20) return 10;
    if (rounded >= 4 && rounded <= 7) return 5;
    if (rounded >= 2 && rounded <= 25) return rounded;
  }
  const lower = fallbackText.toLowerCase();
  if (/\b(compare|derive|architect|design|trace|algorithm|construct|prove|illustrate.*diagram)\b/.test(lower)) {
    return 10;
  }
  return fallbackText.length > 125 ? 10 : 5;
}

function synthesizeFallbackSolution(questionText: string, topic: string, subjectName: string, marks: number): string {
  const cleanTopic = topic || subjectName;
  const verbs = questionText.trim().slice(0, 120);
  if (marks >= 10) {
    return `Comprehensive ${marks}-mark ${subjectName} solution covering ${cleanTopic}: Define the core principles behind "${verbs}", illustrate the architecture/algorithmic workflow step-by-step with neat notation, analyze complexity or operational trade-offs, and conclude with a practical enterprise use-case.`;
  }
  return `Structured ${marks}-mark answer on ${cleanTopic} (${subjectName}): State the formal definition, highlight key mechanisms and properties relevant to "${verbs}", and provide a concise technical example.`;
}

function romanToNumber(roman: string): number | null {
  const map: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
  return map[roman.toUpperCase()] || null;
}

export function parseQuestionsFromPdfTextDeterministically(
  rawText: string,
  subject: Subject,
  defaultModuleId: number = 1
): ExtractedPdfQuestion[] {
  const validMods = new Set((subject.modules || []).map((m) => m.moduleNumber));
  const fallbackMod = validMods.has(defaultModuleId) ? defaultModuleId : (subject.modules?.[0]?.moduleNumber || 1);

  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);

  let activeModuleId = fallbackMod;
  const rawBlocks: Array<{
    moduleId: number;
    text: string;
    solutionLines: string[];
    marksHint?: number;
    coHint?: string;
    bloomHint?: string;
  }> = [];

  let currentBlock: (typeof rawBlocks)[number] | null = null;
  let inSolutionSection = false;

  const moduleHeaderRegex = /^(?:module|unit|mod)\s*[-–—:]?\s*([1-5]|I{1,3}|IV|V)\b/i;
  const qStartRegex = /^(?:Q\.?\s*\d+[a-z]?|\d+\s*[.)]|\d+\s*\.\s*[a-z]\s*[.)]?|\([a-z0-9]{1,3}\))\s+(.+)$/i;
  const solStartRegex = /^(?:answer|ans|solution|model\s*(?:answer|solution)|key)\s*[:\-–—]\s*(.*)$/i;

  const flushBlock = () => {
    if (!currentBlock) return;
    const cleanedText = currentBlock.text.trim();
    if (cleanedText.length >= 16 && !/^(?:page\s+\d+|usn|subject\s*code|semester|time:|max\.?\s*marks)/i.test(cleanedText)) {
      rawBlocks.push(currentBlock);
    }
    currentBlock = null;
    inSolutionSection = false;
  };

  for (const line of lines) {
    const modMatch = line.match(moduleHeaderRegex);
    if (modMatch && line.length < 110) {
      const parsedNum = /^\d+$/.test(modMatch[1]) ? parseInt(modMatch[1], 10) : (romanToNumber(modMatch[1]) || fallbackMod);
      if (validMods.size === 0 || validMods.has(parsedNum)) {
        flushBlock();
        activeModuleId = parsedNum;
        continue;
      }
    }

    const solMatch = line.match(solStartRegex);
    if (solMatch && currentBlock) {
      inSolutionSection = true;
      if (solMatch[1]?.trim()) {
        currentBlock.solutionLines.push(solMatch[1].trim());
      }
      continue;
    }

    const qMatch = line.match(qStartRegex);
    if (qMatch) {
      flushBlock();
      let qBody = qMatch[1].trim();
      let marksHint: number | undefined;
      let coHint: string | undefined;
      let bloomHint: string | undefined;

      const marksMatch = qBody.match(/(?:\[|\()?\b(\d{1,2})\s*(?:M|Marks?)\b(?:\]|\))?/i);
      if (marksMatch) {
        marksHint = parseInt(marksMatch[1], 10);
        qBody = qBody.replace(marksMatch[0], '').trim();
      }
      const coMatch = qBody.match(/\b(CO\s*[1-4])\b/i);
      if (coMatch) {
        coHint = coMatch[1].replace(/\s+/g, '').toUpperCase();
        qBody = qBody.replace(coMatch[0], '').trim();
      }
      const bloomMatch = qBody.match(/\b(L[1-6])\b/i);
      if (bloomMatch) {
        bloomHint = bloomMatch[1].toUpperCase();
        qBody = qBody.replace(bloomMatch[0], '').trim();
      }

      qBody = qBody.replace(/^[\[\](),\-–—:|]+|[\[\],\-–—:|]+$/g, '').trim();
      currentBlock = {
        moduleId: activeModuleId,
        text: qBody,
        solutionLines: [],
        marksHint,
        coHint,
        bloomHint,
      };
      continue;
    }

    if (currentBlock) {
      if (inSolutionSection) {
        currentBlock.solutionLines.push(line);
      } else if (currentBlock.text.length < 450 && !/^(?:OR|module\s+\d|part\s+[a-z])/i.test(line)) {
        currentBlock.text += ' ' + line;
      }
    } else if (line.endsWith('?') && line.length >= 22) {
      currentBlock = {
        moduleId: activeModuleId,
        text: line,
        solutionLines: [],
      };
    }
  }
  flushBlock();

  // Deduplicate and format results
  const seenTexts = new Set<string>();
  const results: ExtractedPdfQuestion[] = [];
  for (const blk of rawBlocks) {
    let qText = blk.text.replace(/\s+/g, ' ').trim();
    const inlineMarks = qText.match(/(?:\[|\()\s*(\d{1,2})\s*(?:M|Marks?)?\s*(?:\]|\))\s*$/i);
    if (inlineMarks) {
      if (!blk.marksHint) blk.marksHint = parseInt(inlineMarks[1], 10);
      qText = qText.slice(0, inlineMarks.index).trim();
    }
    const normKey = qText.toLowerCase();
    if (qText.length < 16 || seenTexts.has(normKey)) continue;
    seenTexts.add(normKey);

    const moduleId = validMods.size === 0 || validMods.has(blk.moduleId) ? blk.moduleId : fallbackMod;
    const topic = matchBestTopicForModule(subject, moduleId, qText);
    const marks = normalizeExtractedMarks(blk.marksHint, qText);
    const bloomsLevel = normalizeBloomsLevel(blk.bloomHint, qText);
    const difficulty = inferDifficulty(bloomsLevel, marks);
    const courseOutcome = blk.coHint && /^CO[1-4]$/.test(blk.coHint) ? blk.coHint : `CO${Math.min(4, moduleId)}`;
    const parsedSol = blk.solutionLines.join(' ').replace(/\s+/g, ' ').trim();
    const solution =
      parsedSol.length >= 15
        ? parsedSol
        : synthesizeFallbackSolution(qText, topic, subject.name, marks);

    results.push({
      moduleId,
      topic,
      questionText: qText,
      marks,
      bloomsLevel,
      courseOutcome,
      difficulty,
      solution,
    });
  }

  return results;
}

export async function extractQuestionsFromPdfTextHybrid(params: {
  rawText: string;
  subject: Subject;
  defaultModuleId?: number;
  genAI?: GoogleGenAI | null;
}): Promise<{
  questions: ExtractedPdfQuestion[];
  method: 'hybrid_gemini_pdf' | 'deterministic_pdf_parser';
  quotaNotice?: string;
}> {
  const { rawText, subject, defaultModuleId = 1, genAI } = params;
  const deterministicQuestions = parseQuestionsFromPdfTextDeterministically(rawText, subject, defaultModuleId);
  const validMods = new Set((subject.modules || []).map((m) => m.moduleNumber));
  const fallbackMod = validMods.has(defaultModuleId) ? defaultModuleId : (subject.modules?.[0]?.moduleNumber || 1);

  if (genAI && !shouldSkipGemini() && rawText.trim().length >= 30) {
    try {
      const syllabusGuide = (subject.modules || [])
        .map((m) => `Module ${m.moduleNumber} (${m.title}): ${(m.officialTopics || []).join(', ')}`)
        .join('\n');

      const trimmedText = rawText.slice(0, 22000);
      const prompt = `Extract ALL academic examination / question bank questions from the following PDF text for "${subject.code} - ${subject.name}".

Official Modules & Syllabus Topics:
${syllabusGuide}

Rules:
1. Extract every distinct question cleanly without numbering prefixes (like "1.", "Q1.", "a)").
2. Map each question to the most relevant moduleId (1 to 5; use ${fallbackMod} if uncertain) and closest official topic string.
3. Determine marks (prefer 5 or 10 based on question scope or PDF annotations), bloomsLevel ("L1 - Remember", "L2 - Understand", "L3 - Apply", "L4 - Analyze", "L5 - Evaluate", "L6 - Create"), courseOutcome (CO1..CO4), and difficulty ("Easy", "Medium", "Hard").
4. If the PDF includes an Answer/Solution, extract it; otherwise write a crisp, accurate postgraduate model solution (at least 25 words).

PDF Text:
"""
${trimmedText}
"""`;

      const aiPromise = genAI.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    moduleId: { type: Type.INTEGER },
                    topic: { type: Type.STRING },
                    questionText: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                    bloomsLevel: { type: Type.STRING },
                    courseOutcome: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    solution: { type: Type.STRING },
                  },
                  required: ['moduleId', 'questionText', 'marks', 'solution'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('PDF question extraction timeout')), 20000)
      );
      const res = (await Promise.race([aiPromise, timeoutPromise])) as any;
      if (res?.text) {
        const parsed = JSON.parse(res.text);
        if (Array.isArray(parsed?.questions) && parsed.questions.length > 0) {
          const seen = new Set<string>();
          const normalized: ExtractedPdfQuestion[] = [];
          for (const item of parsed.questions) {
            const qText = String(item.questionText || '').replace(/\s+/g, ' ').trim();
            if (qText.length < 12 || seen.has(qText.toLowerCase())) continue;
            seen.add(qText.toLowerCase());

            const rawMod = Number(item.moduleId);
            const moduleId = validMods.size === 0 || validMods.has(rawMod) ? (rawMod || fallbackMod) : fallbackMod;
            const marks = normalizeExtractedMarks(Number(item.marks), qText);
            const bloomsLevel = normalizeBloomsLevel(item.bloomsLevel, qText);
            const diffRaw = String(item.difficulty || '').toLowerCase();
            const difficulty: Difficulty =
              diffRaw === 'hard'
                ? 'Hard'
                : diffRaw === 'easy'
                ? 'Easy'
                : diffRaw === 'medium'
                ? 'Medium'
                : inferDifficulty(bloomsLevel, marks);
            const coRaw = String(item.courseOutcome || '').toUpperCase().trim();
            const courseOutcome = /^CO[1-4]$/.test(coRaw) ? coRaw : `CO${Math.min(4, moduleId)}`;
            const topic = String(item.topic || '').trim() || matchBestTopicForModule(subject, moduleId, qText);
            const rawSol = String(item.solution || '').trim();
            const solution =
              rawSol.length >= 15
                ? rawSol
                : synthesizeFallbackSolution(qText, topic, subject.name, marks);

            normalized.push({
              moduleId,
              topic,
              questionText: qText,
              marks,
              bloomsLevel,
              courseOutcome,
              difficulty,
              solution,
            });
          }

          if (normalized.length > 0) {
            return {
              questions: normalized,
              method: 'hybrid_gemini_pdf',
            };
          }
        }
      }
    } catch (err) {
      noteGeminiQuotaError(err, 'PDF question extraction');
    }
  }

  const quotaStatus = getGeminiQuotaStatus();
  return {
    questions: deterministicQuestions,
    method: 'deterministic_pdf_parser',
    quotaNotice: quotaStatus.notice || undefined,
  };
}

