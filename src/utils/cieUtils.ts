/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnalyzedModule, GeneratedQuestionPaper, OrQuestionPair } from '../types/index.ts';

export type CieExamNumber = 1 | 2;

export interface CieExamInfo {
  cieNumber: CieExamNumber;
  shortLabel: 'CIE-1' | 'CIE-2';
  displayLabel: '1st CIE' | '2nd CIE';
  codeTag: 'CIE1' | 'CIE2';
  officialTitle:
    | 'CONTINUOUS INTERNAL EVALUATION - I (1st CIE)'
    | 'CONTINUOUS INTERNAL EVALUATION - II (2nd CIE)';
  moduleRangeLabel: string;
  reason: string;
}

export interface ResolveCieInput {
  explicitCieNumber?: number | string | null;
  selectedModules?: number[] | null;
  analyzedModules?: Array<Pick<AnalyzedModule, 'moduleNumber' | 'isPartial' | 'coverageNote' | 'title'>> | null;
  rawPastedSyllabus?: string | null;
  orPairs?: OrQuestionPair[] | null;
  title?: string | null;
  paperCode?: string | null;
  blueprintName?: string | null;
}

function buildInfo(
  cieNumber: CieExamNumber,
  moduleRangeLabel: string,
  reason: string
): CieExamInfo {
  return cieNumber === 2
    ? {
        cieNumber: 2,
        shortLabel: 'CIE-2',
        displayLabel: '2nd CIE',
        codeTag: 'CIE2',
        officialTitle: 'CONTINUOUS INTERNAL EVALUATION - II (2nd CIE)',
        moduleRangeLabel,
        reason,
      }
    : {
        cieNumber: 1,
        shortLabel: 'CIE-1',
        displayLabel: '1st CIE',
        codeTag: 'CIE1',
        officialTitle: 'CONTINUOUS INTERNAL EVALUATION - I (1st CIE)',
        moduleRangeLabel,
        reason,
      };
}

function formatModuleRange(
  mods: number[],
  analyzedModules?: Array<Pick<AnalyzedModule, 'moduleNumber' | 'isPartial' | 'coverageNote'>> | null,
  rawText?: string | null,
  cieNumber?: CieExamNumber
): string {
  if (!mods || mods.length === 0) {
    return cieNumber === 2 ? 'Modules 3-5' : 'Modules 1-2';
  }
  const sorted = Array.from(new Set(mods)).sort((a, b) => a - b);
  const lowerRaw = String(rawText || '').toLowerCase();
  const mod3Note = String(
    analyzedModules?.find((m) => m.moduleNumber === 3)?.coverageNote || ''
  ).toLowerCase();
  const mod2Note = String(
    analyzedModules?.find((m) => m.moduleNumber === 2)?.coverageNote || ''
  ).toLowerCase();

  const mod3Partial = Boolean(analyzedModules?.find((m) => m.moduleNumber === 3)?.isPartial);
  const mod2Partial = Boolean(analyzedModules?.find((m) => m.moduleNumber === 2)?.isPartial);

  const has35Text =
    /\b3\.5\b/.test(lowerRaw) ||
    /module\s*3[^.\n]*(2nd\s*half|second\s*half)/.test(lowerRaw) ||
    /\b3\.5\b|2nd\s*half|second\s*half/.test(mod3Note);

  const has25Text =
    /\b2\.5\b/.test(lowerRaw) ||
    /module\s*3[^.\n]*(1st\s*half|first\s*half)/.test(lowerRaw) ||
    /1st\s*half|first\s*half/.test(mod3Note);

  const hasMod2HalfText =
    /module\s*2[^.\n]*(2nd\s*half|second\s*half|half)/.test(lowerRaw) ||
    /2nd\s*half|second\s*half|half/.test(mod2Note);

  const minMod = sorted[0];
  const maxMod = sorted[sorted.length - 1];

  if (cieNumber === 2 && minMod === 3 && maxMod === 5 && (has35Text || mod3Partial)) {
    return 'Modules 3.5-5';
  }
  if (cieNumber === 1 && minMod === 1 && maxMod === 3 && (has25Text || mod3Partial)) {
    return 'Modules 1-2.5';
  }
  if (cieNumber === 1 && sorted.length === 1 && sorted[0] === 2 && (hasMod2HalfText || mod2Partial)) {
    return 'Module 2 (2nd Half)';
  }
  if (sorted.length === 1) {
    return `Module ${sorted[0]}`;
  }
  // Check contiguous range
  const isContiguous = sorted.every((val, idx) => idx === 0 || val === sorted[idx - 1] + 1);
  if (isContiguous) {
    return `Modules ${minMod}-${maxMod}`;
  }
  return `Modules ${sorted.join(', ')}`;
}

/**
 * Automatically classifies a CIE exam as 1st CIE (CIE-1) or 2nd CIE (CIE-2):
 * - Modules 1 to 2 (or 2nd half of Module 2, or 1 to 2.5) => 1st CIE (CIE-1)
 * - Modules 3 or 3.5 to 5 (e.g. Modules 3-5, 3.5-5, 4-5) => 2nd CIE (CIE-2)
 */
export function resolveCieExamInfo(input: ResolveCieInput): CieExamInfo {
  const fromPairs = Array.isArray(input.orPairs)
    ? input.orPairs
        .flatMap((p) => [
          p.moduleId,
          ...(p.questionA?.subQuestions || []).map((s) => s.moduleId),
          ...(p.questionB?.subQuestions || []).map((s) => s.moduleId),
        ])
        .filter((n) => Number.isFinite(n) && n > 0)
    : [];

  const fromSelected = Array.isArray(input.selectedModules)
    ? input.selectedModules.filter((n) => Number.isFinite(n) && n > 0)
    : [];

  const fromAnalyzed = Array.isArray(input.analyzedModules)
    ? input.analyzedModules.map((m) => m.moduleNumber).filter((n) => Number.isFinite(n) && n > 0)
    : [];

  const activeMods = Array.from(
    new Set(
      fromPairs.length > 0
        ? fromPairs
        : fromSelected.length > 0
        ? fromSelected
        : fromAnalyzed
    )
  ).sort((a, b) => a - b);

  // 1. Explicit override (1 or 2)
  const rawExplicit = String(input.explicitCieNumber ?? '').trim();
  if (rawExplicit === '1' || rawExplicit === '2') {
    const num = Number(rawExplicit) as CieExamNumber;
    return buildInfo(
      num,
      formatModuleRange(activeMods, input.analyzedModules, input.rawPastedSyllabus, num),
      `Explicitly configured as ${num === 1 ? '1st CIE' : '2nd CIE'}.`
    );
  }

  const lowerRaw = String(input.rawPastedSyllabus || '').toLowerCase();
  const analyzedNotes = (input.analyzedModules || [])
    .map((m) => `${m.moduleNumber}:${m.coverageNote || ''}:${m.title || ''}`)
    .join(' ')
    .toLowerCase();

  // Check explicit text indicators in paper metadata (when module list wasn't provided)
  const metaText = `${input.title || ''} ${input.paperCode || ''} ${input.blueprintName || ''}`.toLowerCase();

  if (activeMods.length > 0) {
    const minMod = activeMods[0];
    const maxMod = activeMods[activeMods.length - 1];

    // Modules starting at 3 or above (3, 3.5, 4, 5) => 2nd CIE
    if (minMod >= 3) {
      const has35 =
        /\b3\.5\b/.test(lowerRaw) ||
        /2nd\s*half|second\s*half/.test(analyzedNotes) ||
        /module\s*3[^.\n]*(2nd\s*half|second\s*half)/.test(lowerRaw);
      const range = formatModuleRange(activeMods, input.analyzedModules, input.rawPastedSyllabus, 2);
      return buildInfo(
        2,
        range,
        has35
          ? `Covers second half of Module 3 through Module ${maxMod} (${range}) — 2nd CIE Exam.`
          : `Covers ${range} (Modules 3 to 5 portion) — 2nd CIE Exam.`
      );
    }

    // Modules strictly within 1..2 (e.g. 1, 2, 1-2, or 2nd half of Module 2) => 1st CIE
    if (maxMod <= 2) {
      const range = formatModuleRange(activeMods, input.analyzedModules, input.rawPastedSyllabus, 1);
      return buildInfo(
        1,
        range,
        `Covers ${range} (Modules 1 to 2 portion) — 1st CIE Exam.`
      );
    }

    // Mixed range across 2 and 3+
    const has4Or5 = activeMods.some((m) => m >= 4);
    const has35Cue =
      /\b3\.5\b/.test(lowerRaw) ||
      /module\s*3[^.\n]*(2nd\s*half|second\s*half)/.test(lowerRaw) ||
      /3:[^;]*(2nd\s*half|second\s*half)/.test(analyzedNotes);

    if (has35Cue && has4Or5) {
      const range = formatModuleRange(activeMods, input.analyzedModules, input.rawPastedSyllabus, 2);
      return buildInfo(2, range, `Covers Modules 3.5 to ${maxMod} — 2nd CIE Exam.`);
    }

    const firstHalfCount = activeMods.filter((m) => m <= 2).length;
    const secondHalfCount = activeMods.filter((m) => m >= 3).length;

    if (has4Or5 && secondHalfCount >= firstHalfCount) {
      const range = formatModuleRange(activeMods, input.analyzedModules, input.rawPastedSyllabus, 2);
      return buildInfo(2, range, `Majority portion covers Modules 3-5 (${range}) — 2nd CIE Exam.`);
    }

    // Default for [1, 2, 3] (e.g. Modules 1 to 2.5) or [2, 3] without Mod 4/5
    const range = formatModuleRange(activeMods, input.analyzedModules, input.rawPastedSyllabus, 1);
    return buildInfo(1, range, `Covers ${range} (first-half syllabus up to Module 2.5) — 1st CIE Exam.`);
  }

  // Fallback to paper title / code cues
  if (/(?:cie[\s\-_]*2|cie[\s\-_]*ii\b|2nd\s*cie|second\s*cie)/.test(metaText)) {
    return buildInfo(2, 'Modules 3-5', 'Detected 2nd CIE from examination title/code.');
  }

  return buildInfo(1, 'Modules 1-2', 'Defaulted to 1st CIE (Modules 1-2).');
}

export function getPaperCieInfo(paper: GeneratedQuestionPaper): CieExamInfo {
  return resolveCieExamInfo({
    explicitCieNumber: paper.cieNumber ?? paper.blueprintSnapshot?.cieNumber,
    selectedModules: paper.blueprintSnapshot?.selectedModules,
    orPairs: paper.orPairs,
    rawPastedSyllabus: paper.syllabusSnapshot,
    title: paper.title,
    paperCode: paper.paperCode,
    blueprintName: paper.blueprintSnapshot?.name,
  });
}
