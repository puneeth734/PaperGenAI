/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CourseOutcome, Subject } from '../types/index.ts';

/**
 * Returns the canonical Course Outcomes for a subject as a separate group of 4 COs (CO1–CO4),
 * keeping them clearly decoupled from the 5 Curriculum Modules (Modules 1–5).
 */
export function getSeparateCourseOutcomes(subject?: Subject | null): CourseOutcome[] {
  if (!subject) return [];

  const preferredOrder = ['CO1', 'CO2', 'CO3', 'CO4'];
  const canonicalMap = new Map<string, CourseOutcome>();

  const ingest = (item: CourseOutcome) => {
    if (!item || !item.code) return;
    const upper = item.code.trim().toUpperCase();
    // Map any legacy CO5 entries onto CO4 if CO4 is missing; keep 4 distinct COs (CO1–CO4)
    const targetCode = upper === 'CO5' ? 'CO4' : upper;
    if (!preferredOrder.includes(targetCode)) return;
    if (!canonicalMap.has(targetCode)) {
      canonicalMap.set(targetCode, {
        code: targetCode,
        moduleId: item.moduleId || parseInt(targetCode.replace(/\D/g, ''), 10) || 1,
        description: item.description,
        rbtLevel: item.rbtLevel || 'Understand',
      });
    }
  };

  if (Array.isArray(subject.courseOutcomes) && subject.courseOutcomes.length > 0) {
    subject.courseOutcomes.forEach(ingest);
  }

  if (Array.isArray(subject.modules) && subject.modules.length > 0) {
    subject.modules.forEach((m) => {
      if (Array.isArray(m.courseOutcomes)) {
        m.courseOutcomes.forEach(ingest);
      }
    });
  }

  // Synthesize defaults for any missing slot among CO1–CO4 based on the subject's modules
  const mods = Array.isArray(subject.modules) ? subject.modules : [];
  const defaultDescriptors: { code: string; modIdx: number; rbt: string; verb: string }[] = [
    { code: 'CO1', modIdx: 0, rbt: 'Understand', verb: 'Understand and explain the foundational concepts of' },
    { code: 'CO2', modIdx: 1, rbt: 'Apply', verb: 'Design and apply core models and architectures for' },
    { code: 'CO3', modIdx: 2, rbt: 'Apply', verb: 'Analyze and implement algorithmic techniques across' },
    { code: 'CO4', modIdx: 3, rbt: 'Analyze', verb: 'Evaluate performance and synthesize enterprise solutions in' },
  ];

  defaultDescriptors.forEach((def, idx) => {
    if (!canonicalMap.has(def.code)) {
      const modTitle =
        mods[def.modIdx]?.title ||
        mods[mods.length - 1]?.title ||
        subject.name;
      const tailModTitle =
        idx === 3 && mods[4]?.title && mods[3]?.title
          ? `${mods[3].title} and ${mods[4].title}`
          : modTitle;
      canonicalMap.set(def.code, {
        code: def.code,
        moduleId: def.modIdx + 1,
        description: `${def.verb} ${tailModTitle}.`,
        rbtLevel: def.rbt,
      });
    }
  });

  return preferredOrder
    .map((code) => canonicalMap.get(code)!)
    .filter(Boolean);
}

/**
 * Formats a clean display URL for previewing uploaded or static syllabus PDFs.
 */
export function resolvePreviewPdfUrl(url?: string): string {
  if (!url) return '/assets/aistudio/2026-10-26_14-11-59_781be8fd.pdf';
  return url;
}
