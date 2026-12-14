/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Subject,
  User,
  ExamBlueprint,
  BlueprintQuestionSlot,
  BloomsLevel,
  Difficulty,
  SyllabusAnalysisResult,
  GeneratedQuestionPaper,
  QuestionBankItem,
  PaperSubQuestion,
  AnalyzedModule,
  PaperCategory,
  ModuleDefinition,
} from '../../types/index.ts';
import {
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Printer,
  ChevronRight,
  BookOpen,
  Sliders,
  ShieldCheck,
  Edit3,
  Copy,
  Layers,
  Check,
  Plus,
  Trash2,
  Save,
  ArrowRight,
  Settings2,
  Tag,
  CheckSquare,
  Upload,
  Download,
  Eye,
  ListChecks,
  ChevronDown,
  ChevronUp,
  Lock,
  KeyRound,
  X,
  UserCheck,
} from 'lucide-react';
import { OfficialPaperPrintView } from './OfficialPaperPrintView.tsx';
import { generateMarkingScheme } from '../../utils/schemeUtils.ts';
import { resolveCieExamInfo, getPaperCieInfo } from '../../utils/cieUtils.ts';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { InstitutionalPaperBanner } from '../common/InstitutionalPaperBanner.tsx';
import { PdfPreviewModal } from '../common/PdfPreviewModal.tsx';
import { PaperDifficultyAnalysisCard } from '../common/PaperDifficultyAnalysisCard.tsx';
import { getSeparateCourseOutcomes } from '../../utils/syllabusUtils.ts';
import { computePaperDifficultyAnalysis } from '../../utils/difficultyUtils.ts';

interface Props {
  currentUser: User;
  assignedSubjects: Subject[];
  blueprints: ExamBlueprint[];
  onPaperApproved: () => void;
}

export const GeneratePaperWorkflow: React.FC<Props> = ({
  currentUser,
  assignedSubjects,
  blueprints,
  onPaperApproved,
}) => {
  const isFacultyOnly = currentUser.role === 'FACULTY';
  const isAdmin = currentUser.role === 'ADMIN';
  const isHod = currentUser.role === 'HOD';

  // Streamlined 5-Step Academic Workflow:
  // 1: Course Selection
  // 2: Paste & Classify Syllabus (with boundary intelligence)
  // 3: Blueprint Pattern Analysis (maps analyzed topics into question pattern)
  // 4: Academic Verification & Review
  // 5: Official Print & PDF Export
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Step 1: Subject Selection
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    assignedSubjects.length > 0 ? assignedSubjects[0].id : ''
  );

  useEffect(() => {
    if (assignedSubjects.length > 0 && (!selectedSubjectId || !assignedSubjects.some((s) => s.id === selectedSubjectId))) {
      setSelectedSubjectId(assignedSubjects[0].id);
    }
  }, [assignedSubjects, selectedSubjectId]);

  // Step 2: Covered Syllabus Pasting & Module Boundary Analysis
  const [pastedSyllabus, setPastedSyllabus] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [syllabusError, setSyllabusError] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<SyllabusAnalysisResult | null>(null);

  // Step 3: Blueprint Pattern State (Admin = SEE only; HOD / Faculty = CIE only)
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    blueprints.length > 0 ? blueprints[0].id : ''
  );
  const [manualExamType, setManualExamType] = useState<'CIE' | 'SEE'>(isAdmin ? 'SEE' : 'CIE');
  const [paperCategory, setPaperCategory] = useState<PaperCategory>(isAdmin ? 'SEE_MAIN' : 'CIE');
  const [cieNumberOverride, setCieNumberOverride] = useState<1 | 2 | null>(null);
  const [manualBlueprintName, setManualBlueprintName] = useState<string>(
    isAdmin
      ? 'SJBIT SEE Main Examination Paper (100 Marks · Confidential)'
      : 'SJBIT 1st CIE Examination Pattern (50 Marks)'
  );
  const [manualMaxMarks, setManualMaxMarks] = useState<number>(isAdmin ? 100 : 50);
  const [manualDuration, setManualDuration] = useState<number>(isAdmin ? 180 : 90);
  const [selectedBlueprintModules, setSelectedBlueprintModules] = useState<number[]>(
    isAdmin ? [1, 2, 3, 4, 5] : [1, 2]
  );
  const [manualSlots, setManualSlots] = useState<BlueprintQuestionSlot[]>([]);
  const [blueprintSaveMsg, setBlueprintSaveMsg] = useState<string>('');
  const [showAdvancedSlots, setShowAdvancedSlots] = useState<boolean>(true);
  const [seeVerifyCode, setSeeVerifyCode] = useState<string>('');
  const [seeVerifyError, setSeeVerifyError] = useState<string>('');
  const [isVerifyingSeeCode, setIsVerifyingSeeCode] = useState<boolean>(false);

  // Guided Sequential Blueprint Slot Builder:
  // Question Number -> Module Number -> Marks -> Question Level -> CO's -> Question Topic
  const [newSlotQNum, setNewSlotQNum] = useState<string>('1.c');
  const [newSlotModuleId, setNewSlotModuleId] = useState<number>(1);
  const [newSlotMarks, setNewSlotMarks] = useState<number>(5);
  const [newSlotBloom, setNewSlotBloom] = useState<BloomsLevel>('L2 - Understand');
  const [newSlotCo, setNewSlotCo] = useState<string>('CO1');
  const [newSlotTopic, setNewSlotTopic] = useState<string>('');
  const [newSlotIsOr, setNewSlotIsOr] = useState<boolean>(false);
  const [slotBuilderMsg, setSlotBuilderMsg] = useState<string>('');

  // Requirement #9: Faculty Typed / Edited Blueprint & PDF Format Reference
  const [blueprintTab, setBlueprintTab] = useState<'visual' | 'typed' | 'pdf'>('visual');
  const [rawBlueprintText, setRawBlueprintText] = useState<string>('');
  const [blueprintPdfUrl, setBlueprintPdfUrl] = useState<string>('/assets/aistudio/2026-10-26_14-11-17_de33f215.pdf');
  const [blueprintPdfName, setBlueprintPdfName] = useState<string>('SJBIT_Official_Exam_Paper_Pattern_SEE_CIE.pdf');
  const [viewingBlueprintPdf, setViewingBlueprintPdf] = useState<boolean>(false);
  const [blueprintSyncNotice, setBlueprintSyncNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Step 4 & 5: Generated Paper & Validation
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [useMultiSet, setUseMultiSet] = useState<boolean>(false);
  const [paperCount, setPaperCount] = useState<number>(3);
  const [strictZeroOverlap, setStrictZeroOverlap] = useState<boolean>(false);
  const [multiSetRotatedNotice, setMultiSetRotatedNotice] = useState<boolean>(false);
  const [isSavingAllSets, setIsSavingAllSets] = useState<boolean>(false);
  const [showBatchSaveModal, setShowBatchSaveModal] = useState<boolean>(false);
  const [batchSavePasscode, setBatchSavePasscode] = useState<string>('');
  const [batchSaveError, setBatchSaveError] = useState<string>('');
  const [generatedSets, setGeneratedSets] = useState<GeneratedQuestionPaper[]>([]);
  const [activeSetIndex, setActiveSetIndex] = useState<number>(0);
  const [generatedPaper, setGeneratedPaper] = useState<GeneratedQuestionPaper | null>(null);
  const [generateError, setGenerateError] = useState<string>('');
  const [missingBankAlert, setMissingBankAlert] = useState<{
    title: string;
    message: string;
    subjectCode?: string;
    subjectName?: string;
    assignedFacultyName?: string;
    failedSet?: string;
    moduleSummary?: Array<{
      moduleId: number;
      moduleTitle: string;
      availableCount: number;
      requiredCount: number;
      shortfall: number;
    }>;
    missingSlots?: Array<{
      slotNumber: string;
      moduleId: number;
      moduleTitle: string;
      marks: number;
      requestedDescription?: string;
    }>;
  } | null>(null);
  const [hodWorkflowMsg, setHodWorkflowMsg] = useState<string>('');
  const [isSubmittingToHod, setIsSubmittingToHod] = useState<boolean>(false);
  const [printMode, setPrintMode] = useState<'paper' | 'scheme' | 'combined'>('paper');
  const [autoPrintRequest, setAutoPrintRequest] = useState<'paper' | 'scheme' | 'combined' | null>(null);
  const [expandedSolutions, setExpandedSolutions] = useState<Record<string, boolean>>({});

  const [liveSubjectOverride, setLiveSubjectOverride] = useState<Subject | null>(null);
  const [isScanningPdf, setIsScanningPdf] = useState<boolean>(false);
  const [viewingStep2Pdf, setViewingStep2Pdf] = useState<boolean>(false);

  const toggleSolution = (key: string) => {
    setExpandedSolutions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const baseSubject = assignedSubjects.find((s) => s.id === selectedSubjectId);
  const selectedSubject =
    liveSubjectOverride && liveSubjectOverride.id === selectedSubjectId
      ? liveSubjectOverride
      : baseSubject;
  const selectedBlueprint = blueprints.find((b) => b.id === selectedBlueprintId) || blueprints[0];

  const getOfficialModules = (subj?: Subject): ModuleDefinition[] => {
    if (subj?.modules && subj.modules.length > 0) {
      return [...subj.modules].sort((a, b) => a.moduleNumber - b.moduleNumber);
    }
    return [1, 2, 3, 4, 5].map((n) => ({
      moduleNumber: n,
      title: `Module ${n}`,
      plannedHours: 10,
      officialTopics: [],
      courseOutcomes: [],
    }));
  };

  // Helper to construct pattern slots based on exam type and explicitly selected official modules
  const buildPatternSlots = (
    type: 'CIE' | 'SEE',
    selectedModNumbers?: number[],
    subj?: Subject,
    analyzedModsOverride?: AnalyzedModule[]
  ): BlueprintQuestionSlot[] => {
    const officialMods = getOfficialModules(subj);
    const officialNums = officialMods.map((m) => m.moduleNumber);
    const defaultNums = type === 'CIE' ? officialNums.slice(0, 2) : officialNums;
    const rawMods =
      selectedModNumbers && selectedModNumbers.length > 0
        ? selectedModNumbers.filter((n) => officialNums.includes(n))
        : defaultNums;
    const mods = Array.from(new Set(rawMods.length > 0 ? rawMods : defaultNums)).sort((a, b) => a - b);

    const slots: BlueprintQuestionSlot[] = [];
    if (type === 'CIE') {
      const refAnalyzed = analyzedModsOverride || analysisResult?.modules || [];
      const mod3Partial = Boolean(refAnalyzed.find((m) => m.moduleNumber === 3)?.isPartial);

      // Compute balanced 50-Mark distribution for CIE regardless of 2 or 3 modules selected
      const pushPair = (
        idx: number,
        modNum: number,
        subMarks: number[]
      ) => {
        const qPrime = idx * 2 + 1;
        const qAlt = idx * 2 + 2;
        const co = `CO${Math.min(4, modNum)}`;
        const groupName = `Group-${idx + 1}`;
        const labels = ['a', 'b', 'c'];
        subMarks.forEach((m, sIdx) => {
          const lbl = labels[sIdx] || String.fromCharCode(97 + sIdx);
          slots.push({
            id: `cie-${qPrime}${lbl}`,
            questionNumber: `${qPrime}.${lbl}`,
            marks: m,
            moduleId: modNum,
            courseOutcome: co,
            bloomsLevel: m >= 10 && sIdx === 1 ? 'L3 - Apply' : 'L2 - Understand',
            questionType: m >= 10 && sIdx === 1 ? 'Analytical' : 'Descriptive',
            isOrAlternative: false,
          });
        });
        subMarks.forEach((m, sIdx) => {
          const lbl = labels[sIdx] || String.fromCharCode(97 + sIdx);
          slots.push({
            id: `cie-${qAlt}${lbl}`,
            questionNumber: `${qAlt}.${lbl}`,
            marks: m,
            moduleId: modNum,
            courseOutcome: co,
            bloomsLevel: m >= 10 && sIdx === 1 ? 'L4 - Analyze' : m >= 10 ? 'L3 - Apply' : 'L2 - Understand',
            questionType: m >= 10 && sIdx === 0 ? 'Algorithmic' : m >= 10 ? 'Analytical' : 'Descriptive',
            isOrAlternative: true,
            orGroup: groupName,
          });
        });
      };

      if (mods.length === 3) {
        // 3 modules in CIE (e.g. Modules 3-5 / 3.5-5 for 2nd CIE, or Modules 1-2.5 for 1st CIE) => Keep 50 Marks total
        let distributions: number[][];
        if (mods[0] >= 3 && mod3Partial) {
          // 3.5 to 5: half Module 3 (10M) + full Module 4 (20M) + full Module 5 (20M)
          distributions = [[5, 5], [10, 10], [10, 10]];
        } else if (mods[0] === 1 && mods[2] === 3) {
          // 1 to 2.5: full Module 1 (20M) + full Module 2 (20M) + half Module 3 (10M)
          distributions = [[10, 10], [10, 10], [5, 5]];
        } else {
          // Standard 3 modules (e.g. 3, 4, 5): 20 + 15 + 15 = 50 Marks
          distributions = [[10, 10], [10, 5], [10, 5]];
        }
        mods.forEach((modNum, idx) => pushPair(idx, modNum, distributions[idx] || [10, 5]));
        return slots;
      }

      if (mods.length >= 4) {
        const distributions = mods.length === 4 ? [[10, 5], [10, 5], [5, 5], [5, 5]] : [[10], [10], [10], [10], [10]];
        mods.forEach((modNum, idx) => pushPair(idx, modNum, distributions[idx] || [10]));
        return slots;
      }

      // 1 or 2 modules: 25 Marks (10 + 10 + 5) per module (50 Marks total for 2 modules)
      mods.forEach((modNum, idx) => pushPair(idx, modNum, [10, 10, 5]));
      return slots;
    }

    // SEE Pattern: 20 Marks per selected module (10 + 10), compulsory Q(2m-1) vs alternative Q(2m)
    mods.forEach((modNum, idx) => {
      const qPrime = idx * 2 + 1;
      const qAlt = idx * 2 + 2;
      const co = `CO${Math.min(4, modNum)}`;
      const groupName = `Group-${idx + 1}`;

      slots.push(
        { id: `see-${qPrime}a`, questionNumber: `${qPrime}.a`, marks: 10, moduleId: modNum, courseOutcome: co, bloomsLevel: 'L2 - Understand', questionType: 'Descriptive', isOrAlternative: false },
        { id: `see-${qPrime}b`, questionNumber: `${qPrime}.b`, marks: 10, moduleId: modNum, courseOutcome: co, bloomsLevel: 'L3 - Apply', questionType: 'Analytical', isOrAlternative: false },
        { id: `see-${qAlt}a`, questionNumber: `${qAlt}.a`, marks: 10, moduleId: modNum, courseOutcome: co, bloomsLevel: 'L3 - Apply', questionType: 'Algorithmic', isOrAlternative: true, orGroup: groupName },
        { id: `see-${qAlt}b`, questionNumber: `${qAlt}.b`, marks: 10, moduleId: modNum, courseOutcome: co, bloomsLevel: 'L4 - Analyze', questionType: 'Analytical', isOrAlternative: true, orGroup: groupName }
      );
    });
    return slots;
  };

  // Normalize Bloom's level string (handles shorthand like L2, L3 - Apply, etc.)
  const normalizeBloomsLevel = (raw?: string, fallbackMarks = 10): BloomsLevel => {
    const val = (raw || '').trim().toLowerCase();
    if (val.startsWith('l1') || val.includes('remember')) return 'L1 - Remember';
    if (val.startsWith('l2') || val.includes('understand')) return 'L2 - Understand';
    if (val.startsWith('l3') || val.includes('apply')) return 'L3 - Apply';
    if (val.startsWith('l4') || val.includes('analyze')) return 'L4 - Analyze';
    if (val.startsWith('l5') || val.includes('evaluate')) return 'L5 - Evaluate';
    if (val.startsWith('l6') || val.includes('create')) return 'L6 - Create';
    return fallbackMarks >= 10 ? 'L3 - Apply' : 'L2 - Understand';
  };

  // Convert blueprint slots to sequential faculty-friendly editable text:
  // question number -> module number -> marks -> question level -> CO's -> question topic
  const formatSlotsToText = (slots: BlueprintQuestionSlot[]): string => {
    if (!slots || slots.length === 0) return '';
    const lines: string[] = [];
    let lastMainQ = '';
    slots.forEach((s) => {
      const parts = s.questionNumber.split('.');
      const mainQ = parts[0];
      const subQ = (parts[1] || 'a').toUpperCase();

      if (s.isOrAlternative && lastMainQ !== mainQ && lines.length > 0 && lines[lines.length - 1] !== 'OR') {
        lines.push('OR');
      } else if (!s.isOrAlternative && lastMainQ && lastMainQ !== mainQ && parseInt(mainQ, 10) % 2 !== 0) {
        lines.push(''); // Blank line between distinct question pairs
      }
      lastMainQ = mainQ;

      const desc = s.requestedDescription?.trim() ? ` -> ${s.requestedDescription.trim()}` : '';
      lines.push(
        `${mainQ}.${subQ} -> Module ${s.moduleId} -> ${s.marks} Marks -> ${s.bloomsLevel} -> ${s.courseOutcome}${desc}`
      );
    });
    return lines.join('\n');
  };

  // Parse faculty typed text into structured blueprint slots (supports both `->` pipeline syntax and legacy colon/dash syntax)
  const parseRawBlueprintText = (text: string): { slots: BlueprintQuestionSlot[]; error?: string } => {
    const rawLines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (rawLines.length === 0) {
      return {
        slots: [],
        error: 'Blueprint text cannot be empty. Enter slots like: 1.A -> Module 1 -> 10 Marks -> L2 - Understand -> CO1 -> Topic',
      };
    }

    const slots: BlueprintQuestionSlot[] = [];
    let inOrAlternative = false;

    const slotPattern = /^([0-9]+)\.([a-zA-Z])\)?\s*(?:module\s*([0-9]+))?\s*[-–—:]?\s*(?:([0-9]+)\s*marks?)?\s*[:\-–—]?\s*(.*)$/i;

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (/^(?:OR|--\s*OR\s*--|\/OR\/)$/i.test(line)) {
        inOrAlternative = true;
        continue;
      }

      // Check structured arrow pipeline:
      // question number -> module number -> marks -> question level -> CO's -> question topic
      if (line.includes('->') || line.includes('→')) {
        const segments = line.split(/->|→/).map((s) => s.trim());
        const qToken = segments[0] || '';
        const qMatch = /^([0-9]+)(?:\.([a-zA-Z]))?\)?$/i.exec(qToken);
        if (qMatch) {
          const qNum = parseInt(qMatch[1], 10);
          const subLetter = (qMatch[2] || 'a').toLowerCase();

          const modToken = segments[1] || '';
          const modMatch = /([0-9]+)/.exec(modToken);
          const modNum = modMatch ? parseInt(modMatch[1], 10) : Math.ceil(qNum / 2);

          const marksToken = segments[2] || '';
          const marksMatch = /([0-9]+)/.exec(marksToken);
          const marks = marksMatch ? parseInt(marksMatch[1], 10) : (subLetter === 'c' ? 5 : 10);

          const bloomToken = segments[3] || '';
          const bloomsLevel = normalizeBloomsLevel(bloomToken, marks);

          const coToken = segments[4] || '';
          const coClean = coToken ? coToken.toUpperCase() : `CO${modNum}`;

          const topicToken = segments.slice(5).join(' -> ').trim();

          inOrAlternative = qNum % 2 === 0;
          const orGroup = `Group-${Math.ceil(qNum / 2)}`;

          slots.push({
            id: `slot-${qNum}${subLetter}-${Date.now()}-${i}`,
            questionNumber: `${qNum}.${subLetter}`,
            marks,
            moduleId: modNum,
            courseOutcome: coClean,
            bloomsLevel,
            questionType: topicToken ? 'Custom Specified' : (marks >= 10 ? 'Analytical' : 'Descriptive'),
            isOrAlternative: inOrAlternative,
            orGroup: inOrAlternative ? orGroup : undefined,
            requestedDescription: topicToken,
          });
          continue;
        }
      }

      const match = slotPattern.exec(line);
      if (match) {
        const qNum = parseInt(match[1], 10);
        const subLetter = match[2].toLowerCase();
        const modNum = match[3] ? parseInt(match[3], 10) : Math.ceil(qNum / 2);
        const marks = match[4] ? parseInt(match[4], 10) : (subLetter === 'c' ? 5 : 10);
        const requestedDesc = match[5]?.trim() || '';

        inOrAlternative = qNum % 2 === 0;
        const orGroup = `Group-${Math.ceil(qNum / 2)}`;

        slots.push({
          id: `slot-${qNum}${subLetter}-${Date.now()}-${i}`,
          questionNumber: `${qNum}.${subLetter}`,
          marks,
          moduleId: modNum,
          courseOutcome: `CO${modNum}`,
          bloomsLevel: marks >= 10 ? 'L3 - Apply' : 'L2 - Understand',
          questionType: requestedDesc ? 'Custom Specified' : (marks >= 10 ? 'Analytical' : 'Descriptive'),
          isOrAlternative: inOrAlternative,
          orGroup: inOrAlternative ? orGroup : undefined,
          requestedDescription: requestedDesc,
        });
      }
    }

    if (slots.length === 0) {
      return {
        slots: [],
        error: 'Unable to parse any question lines. Expected: 1.A -> Module 1 -> 10 Marks -> L2 - Understand -> CO1 -> Topic',
      };
    }

    return { slots };
  };

  // Sync typed text to slots
  const handleApplyTypedBlueprint = () => {
    setBlueprintSyncNotice(null);
    const parsed = parseRawBlueprintText(rawBlueprintText);
    if (parsed.error || parsed.slots.length === 0) {
      setBlueprintSyncNotice({ type: 'error', message: parsed.error || 'Failed to parse blueprint text.' });
    } else {
      setManualSlots(parsed.slots);
      // Compute total attempted marks
      const pSlots = parsed.slots.filter((s) => !s.isOrAlternative);
      const computedMarks = pSlots.reduce((sum, s) => sum + s.marks, 0);
      if (computedMarks > 0) {
        setManualMaxMarks(computedMarks);
      }
      setBlueprintSyncNotice({
        type: 'success',
        message: `Successfully synced ${parsed.slots.length} question slots (${computedMarks} attempted marks) from typed blueprint!`,
      });
      setTimeout(() => setBlueprintSyncNotice(null), 4500);
    }
  };

  // Load preset templates into typed blueprint using official subject modules
  const handleLoadBlueprintTemplate = (type: 'CIE' | 'SEE' | 'CUSTOM') => {
    const resolvedType = isAdmin
      ? type
      : type === 'SEE'
      ? 'CIE'
      : type;
    const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
    let slots: BlueprintQuestionSlot[] = [];
    if (resolvedType === 'CIE') {
      const targetMods = selectedBlueprintModules.length > 0 ? selectedBlueprintModules : officialNums.slice(0, 2);
      setSelectedBlueprintModules(targetMods);
      slots = buildPatternSlots('CIE', targetMods, selectedSubject);
      const totalPrimary = slots.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);
      setManualExamType('CIE');
      setManualBlueprintName(`SJBIT CIE Examination Pattern (${totalPrimary} Marks)`);
      setManualMaxMarks(totalPrimary || 50);
      setManualDuration(90);
    } else if (resolvedType === 'SEE') {
      setSelectedBlueprintModules(officialNums);
      slots = buildPatternSlots('SEE', officialNums, selectedSubject);
      const totalPrimary = slots.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);
      setManualExamType('SEE');
      setManualBlueprintName(`SJBIT SEE Examination (${totalPrimary} Marks)`);
      setManualMaxMarks(totalPrimary || 100);
      setManualDuration(180);
    } else {
      // Mixed Custom pattern across multiple official modules (e.g. Modules 1, 2, 3)
      const mod1 = officialNums[0] || 1;
      const mod2 = officialNums[1] || mod1;
      const mod3 = officialNums[2] || mod2;
      setSelectedBlueprintModules(Array.from(new Set([mod1, mod2, mod3])));
      slots = [
        { id: 'c-1a', questionNumber: '1.a', marks: 10, moduleId: mod1, courseOutcome: `CO${Math.min(4, mod1)}`, bloomsLevel: 'L2 - Understand', questionType: 'Descriptive', isOrAlternative: false, requestedDescription: '' },
        { id: 'c-1b', questionNumber: '1.b', marks: 10, moduleId: mod1, courseOutcome: `CO${Math.min(4, mod1)}`, bloomsLevel: 'L3 - Apply', questionType: 'Analytical', isOrAlternative: false, requestedDescription: '' },
        { id: 'c-1c', questionNumber: '1.c', marks: 5, moduleId: mod3, courseOutcome: `CO${Math.min(4, mod3)}`, bloomsLevel: 'L2 - Understand', questionType: 'Descriptive', isOrAlternative: false, requestedDescription: '' },
        { id: 'c-2a', questionNumber: '2.a', marks: 10, moduleId: mod1, courseOutcome: `CO${Math.min(4, mod1)}`, bloomsLevel: 'L3 - Apply', questionType: 'Algorithmic', isOrAlternative: true, orGroup: 'Group-1', requestedDescription: '' },
        { id: 'c-2b', questionNumber: '2.b', marks: 10, moduleId: mod1, courseOutcome: `CO${Math.min(4, mod1)}`, bloomsLevel: 'L4 - Analyze', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-1', requestedDescription: '' },
        { id: 'c-2c', questionNumber: '2.c', marks: 5, moduleId: mod3, courseOutcome: `CO${Math.min(4, mod3)}`, bloomsLevel: 'L2 - Understand', questionType: 'Descriptive', isOrAlternative: true, orGroup: 'Group-1', requestedDescription: '' },
        { id: 'c-3a', questionNumber: '3.a', marks: 10, moduleId: mod2, courseOutcome: `CO${Math.min(4, mod2)}`, bloomsLevel: 'L3 - Apply', questionType: 'Descriptive', isOrAlternative: false, requestedDescription: '' },
        { id: 'c-3b', questionNumber: '3.b', marks: 10, moduleId: mod2, courseOutcome: `CO${Math.min(4, mod2)}`, bloomsLevel: 'L4 - Analyze', questionType: 'Analytical', isOrAlternative: false, requestedDescription: '' },
        { id: 'c-4a', questionNumber: '4.a', marks: 10, moduleId: mod2, courseOutcome: `CO${Math.min(4, mod2)}`, bloomsLevel: 'L3 - Apply', questionType: 'Algorithmic', isOrAlternative: true, orGroup: 'Group-2', requestedDescription: '' },
        { id: 'c-4b', questionNumber: '4.b', marks: 10, moduleId: mod2, courseOutcome: `CO${Math.min(4, mod2)}`, bloomsLevel: 'L4 - Analyze', questionType: 'Analytical', isOrAlternative: true, orGroup: 'Group-2', requestedDescription: '' },
      ];
      setManualExamType(isAdmin ? 'SEE' : 'CIE');
      setManualMaxMarks(45);
    }

    setManualSlots(slots);
    setRawBlueprintText(formatSlotsToText(slots));
    setBlueprintSyncNotice({ type: 'success', message: `Loaded ${resolvedType} blueprint template.` });
    setTimeout(() => setBlueprintSyncNotice(null), 3000);
  };

  // Switch between role-permitted exam patterns (Admin = CIE, SEE_MODEL & SEE_MAIN; HOD = CIE only)
  const handleSelectPatternType = (target: 'CIE' | 'SEE_MODEL' | 'SEE_MAIN') => {
    const safeCat: PaperCategory = isAdmin ? target : 'CIE';

    const examType: 'CIE' | 'SEE' = safeCat === 'CIE' ? 'CIE' : 'SEE';
    const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
    const defaultMods = examType === 'CIE' ? officialNums.slice(0, 2) : officialNums;

    setPaperCategory(safeCat);
    setManualExamType(examType);
    setCieNumberOverride(null);
    setSelectedBlueprintModules(defaultMods);

    const newSlots = buildPatternSlots(examType, defaultMods, selectedSubject);
    const computedMax = newSlots.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);

    if (safeCat === 'CIE') {
      const cieInfo = resolveCieExamInfo({
        selectedModules: defaultMods,
        analyzedModules: analysisResult?.modules,
        rawPastedSyllabus: pastedSyllabus,
      });
      setManualBlueprintName(`SJBIT ${cieInfo.displayLabel} Examination Pattern (${computedMax || 50} Marks)`);
      setManualMaxMarks(computedMax || 50);
      setManualDuration(90);
    } else if (safeCat === 'SEE_MAIN') {
      setManualBlueprintName(`SJBIT SEE Main Examination Paper (${computedMax || 100} Marks · Confidential)`);
      setManualMaxMarks(computedMax || 100);
      setManualDuration(180);
    } else {
      setManualBlueprintName(`SJBIT SEE Model Question Paper (${computedMax || 100} Marks)`);
      setManualMaxMarks(computedMax || 100);
      setManualDuration(180);
    }
    setManualSlots(newSlots);
    setRawBlueprintText(formatSlotsToText(newSlots));
  };

  const handleToggleBlueprintModule = (modNum: number) => {
    const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
    const nextSelected = selectedBlueprintModules.includes(modNum)
      ? selectedBlueprintModules.filter((n) => n !== modNum)
      : [...selectedBlueprintModules, modNum].filter((n) => officialNums.includes(n));

    if (nextSelected.length === 0) {
      setBlueprintSyncNotice({ type: 'error', message: 'Select at least one module for the examination blueprint.' });
      return;
    }

    const sorted = Array.from(new Set(nextSelected)).sort((a, b) => a - b);
    setBlueprintSyncNotice(null);
    setCieNumberOverride(null);
    setSelectedBlueprintModules(sorted);
    const rebuilt = buildPatternSlots(manualExamType, sorted, selectedSubject);
    const computedMax = rebuilt.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);
    setManualSlots(rebuilt);
    setManualMaxMarks(computedMax);
    setRawBlueprintText(formatSlotsToText(rebuilt));
    if (manualExamType === 'CIE') {
      const cieInfo = resolveCieExamInfo({
        selectedModules: sorted,
        analyzedModules: analysisResult?.modules,
        rawPastedSyllabus: pastedSyllabus,
      });
      setManualBlueprintName(`SJBIT ${cieInfo.displayLabel} Examination Pattern (${computedMax || 50} Marks)`);
    }
  };

  const handleApplyModulePreset = (mods: number[], explicitCie?: 1 | 2) => {
    const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
    const validMods = mods.filter((n) => officialNums.includes(n));
    const sorted = Array.from(new Set(validMods.length > 0 ? validMods : officialNums)).sort((a, b) => a - b);
    setBlueprintSyncNotice(null);
    setCieNumberOverride(explicitCie ?? null);
    setSelectedBlueprintModules(sorted);
    const rebuilt = buildPatternSlots(manualExamType, sorted, selectedSubject);
    const computedMax = rebuilt.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);
    setManualSlots(rebuilt);
    setManualMaxMarks(computedMax);
    setRawBlueprintText(formatSlotsToText(rebuilt));
    if (manualExamType === 'CIE') {
      const cieInfo = resolveCieExamInfo({
        explicitCieNumber: explicitCie ?? null,
        selectedModules: sorted,
        analyzedModules: analysisResult?.modules,
        rawPastedSyllabus: pastedSyllabus,
      });
      setManualBlueprintName(`SJBIT ${cieInfo.displayLabel} Examination Pattern (${computedMax || 50} Marks)`);
    }
  };

  useEffect(() => {
    if (manualSlots.length === 0) {
      const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
      const initialType: 'CIE' | 'SEE' = isAdmin ? 'SEE' : 'CIE';
      const initialMods = isAdmin ? officialNums : officialNums.slice(0, 2);
      setSelectedBlueprintModules(initialMods);
      const initialSlots = buildPatternSlots(initialType, initialMods, selectedSubject);
      setManualSlots(initialSlots);
      setRawBlueprintText(formatSlotsToText(initialSlots));
    }
  }, []);

  const [isSavingSyllabus, setIsSavingSyllabus] = useState<boolean>(false);
  const [syllabusSaveSuccess, setSyllabusSaveSuccess] = useState<string>('');

  // Scan uploaded syllabus PDF from server/Gemini model and auto-fill the textarea
  const handleScanUploadedPdf = async (targetSubj?: Subject) => {
    const s = targetSubj || selectedSubject;
    if (!s) return;
    setIsScanningPdf(true);
    setSyllabusError('');
    try {
      const res = await fetch(`/api/subjects/${s.id}/scan-syllabus`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.syllabusText) {
        setPastedSyllabus(data.syllabusText);
        const updatedSubj: Subject = data.subject || s;
        if (data.subject) {
          setLiveSubjectOverride(data.subject);
        }
        const scannedMods = Array.isArray(data.modules) && data.modules.length > 0
          ? data.modules
          : updatedSubj.modules || [];
        if (scannedMods.length > 0) {
          const preAnalyzedModules: AnalyzedModule[] = scannedMods.map((m: any) => ({
            moduleNumber: m.moduleNumber,
            title: m.title,
            isPartial: false,
            coverageNote: 'Scanned and extracted directly from uploaded syllabus PDF.',
            coveredTopics: (m.officialTopics || []).map((t: string) => ({
              name: t,
              concepts: [t],
              isCovered: true,
              questionCount: 4,
            })),
            availableQuestions: updatedSubj.questionBankCount || 6,
            coDistribution: { [`CO${Math.min(4, m.moduleNumber)}`]: 4 },
            bloomDistribution: { 'L2 - Understand': 2, 'L3 - Apply': 2, 'L4 - Analyze': 2 },
            difficultyDistribution: { Easy: 2, Medium: 2, Hard: 2 },
            status: 'sufficient',
          }));

          const extractedCOs =
            Array.isArray(data.courseOutcomes) && data.courseOutcomes.length > 0
              ? data.courseOutcomes
              : getSeparateCourseOutcomes(updatedSubj);

          setAnalysisResult({
            subjectId: updatedSubj.id,
            subjectName: updatedSubj.name,
            rawPastedSyllabus: data.syllabusText,
            analyzedAt: updatedSubj.syllabusUploadedAt || new Date().toLocaleString(),
            modules: preAnalyzedModules,
            courseOutcomes: extractedCOs,
            totalCoveredTopics: preAnalyzedModules.reduce((acc, m) => acc + m.coveredTopics.length, 0),
            totalAvailableQuestions: updatedSubj.questionBankCount || 12,
            uncoveredModules: [],
            recommendation: 'Scanned uploaded PDF syllabus and synced all 5 modules, topics, and Course Outcomes (CO1–CO4) into editor.',
            canProceedToBlueprint: true,
          });
          const officialNums = getOfficialModules(updatedSubj).map((m) => m.moduleNumber);
          const defaultMods = manualExamType === 'CIE' ? officialNums.slice(0, 2) : officialNums;
          setSelectedBlueprintModules(defaultMods);
          const slots = buildPatternSlots(manualExamType, defaultMods, updatedSubj);
          setManualSlots(slots);
          setRawBlueprintText(formatSlotsToText(slots));
        }
        setSyllabusSaveSuccess(
          `Scanned uploaded PDF (${data.method || 'PDF Syllabus Analyzer'}) and populated each module's topics into the editor.${
            data.quotaNotice ? ` Note: ${data.quotaNotice}` : ''
          }`
        );
        setTimeout(() => setSyllabusSaveSuccess(''), 6000);
      } else {
        setSyllabusError(data?.error || 'Could not scan uploaded syllabus PDF.');
      }
    } catch (err: any) {
      setSyllabusError(err.message || 'Network error while scanning uploaded syllabus PDF.');
    } finally {
      setIsScanningPdf(false);
    }
  };

  // Auto-initialize syllabus from database (and refresh latest HOD uploads) when subject changes
  const initSubjectSyllabus = (subj?: Subject) => {
    const s = subj || selectedSubject;
    if (!s) return;

    if (s.rawPastedSyllabus && s.rawPastedSyllabus.trim()) {
      setPastedSyllabus(s.rawPastedSyllabus);
    } else if (s.modules && s.modules.length > 0) {
      const modulesText = s.modules
        .map(
          (m) =>
            `Module ${m.moduleNumber}: ${m.title}\n` +
            (m.officialTopics || []).map((t) => `- ${t}`).join('\n')
        )
        .join('\n\n');
      setPastedSyllabus(modulesText);
    }
  };

  // Pre-load latest stored/HOD-uploaded syllabus whenever selected subject changes
  useEffect(() => {
    if (!selectedSubjectId) return;
    let cancelled = false;

    const applySubjectState = (subj: Subject) => {
      initSubjectSyllabus(subj);

      if (subj.modules && subj.modules.length > 0) {
        const preAnalyzedModules: AnalyzedModule[] = subj.modules.map((m) => ({
          moduleNumber: m.moduleNumber,
          title: m.title,
          isPartial: false,
          coverageNote: 'Official curriculum syllabus permanently stored in database.',
          coveredTopics: (m.officialTopics || []).map((t) => ({
            name: t,
            concepts: [t],
            isCovered: true,
            questionCount: 4,
          })),
          availableQuestions: subj.questionBankCount || 6,
          coDistribution: { [`CO${m.moduleNumber}`]: 4 },
          bloomDistribution: { 'L2 - Understand': 2, 'L3 - Apply': 2, 'L4 - Analyze': 2 },
          difficultyDistribution: { Easy: 2, Medium: 2, Hard: 2 },
          status: 'sufficient',
        }));

        const synthResult: SyllabusAnalysisResult = {
          subjectId: subj.id,
          subjectName: subj.name,
          rawPastedSyllabus: subj.rawPastedSyllabus || '',
          analyzedAt: subj.syllabusUploadedAt || 'Stored in Database',
          modules: preAnalyzedModules,
          courseOutcomes:
            Array.isArray(subj.courseOutcomes) && subj.courseOutcomes.length > 0
              ? subj.courseOutcomes
              : getSeparateCourseOutcomes(subj),
          totalCoveredTopics: preAnalyzedModules.reduce((acc, m) => acc + m.coveredTopics.length, 0),
          totalAvailableQuestions: subj.questionBankCount || 12,
          uncoveredModules: [],
          recommendation: 'Stored syllabus retrieved from database. Ready to generate question paper blueprint.',
          canProceedToBlueprint: true,
        };

        setAnalysisResult(synthResult);
        const officialNums = getOfficialModules(subj).map((m) => m.moduleNumber);
        const defaultMods = manualExamType === 'CIE' ? officialNums.slice(0, 2) : officialNums;
        setSelectedBlueprintModules(defaultMods);
        const slots = buildPatternSlots(manualExamType, defaultMods, subj);
        const computedMax = slots.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);
        setManualSlots(slots);
        if (computedMax > 0) setManualMaxMarks(computedMax);
        setRawBlueprintText(formatSlotsToText(slots));
      }
    };

    if (baseSubject) {
      applySubjectState(baseSubject);
    }

    // Fetch latest subject record from backend so HOD PDF uploads always sync live
    (async () => {
      try {
        const res = await fetch('/api/subjects', { credentials: 'include' });
        if (!res.ok || cancelled) return;
        const list = await res.json();
        const latest = Array.isArray(list) ? list.find((s: Subject) => s.id === selectedSubjectId) : undefined;
        if (latest && !cancelled) {
          setLiveSubjectOverride(latest);
          applySubjectState(latest);
          if ((!latest.rawPastedSyllabus || !latest.rawPastedSyllabus.trim()) && latest.syllabusPdfUrl) {
            handleScanUploadedPdf(latest);
          }
        }
      } catch {
        // Keep prop-based subject if transient network issue
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  // Populate sample syllabus text based on selected subject
  const loadSampleSyllabus = () => {
    if (!selectedSubject) return;
    const modulesText = selectedSubject.modules
      .map(
        (m) =>
          `Module ${m.moduleNumber}: ${m.title}\n` +
          m.officialTopics.map((t) => `- ${t}`).join('\n')
      )
      .join('\n\n');
    setPastedSyllabus(modulesText);
  };

  // Permanently save syllabus text & modules to database
  const handleSaveSyllabus = async () => {
    if (!selectedSubjectId || !pastedSyllabus.trim()) return;
    setIsSavingSyllabus(true);
    setSyllabusSaveSuccess('');
    try {
      const res = await fetch(`/api/subjects/${selectedSubjectId}/syllabus`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawPastedSyllabus: pastedSyllabus,
          syllabusPdfUrl: selectedSubject?.syllabusPdfUrl,
          syllabusPdfName: selectedSubject?.syllabusPdfName,
        }),
      });
      if (res.ok) {
        setSyllabusSaveSuccess('Syllabus permanently saved to database! It will stay even after re-login.');
        setTimeout(() => setSyllabusSaveSuccess(''), 4500);
      }
    } catch (err: any) {
      console.error('Failed to save syllabus:', err);
    } finally {
      setIsSavingSyllabus(false);
    }
  };

  // Step 2 Handler: Analyze and classify syllabus with module boundary intelligence
  const handleAnalyzeSyllabus = async () => {
    if (!pastedSyllabus || pastedSyllabus.trim().length < 15) {
      setSyllabusError('Please paste the covered syllabus content before analyzing.');
      return;
    }

    setSyllabusError('');
    setIsAnalyzing(true);

    try {
      const res = await fetch('/api/syllabus/analyze', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          rawPastedSyllabus: pastedSyllabus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSyllabusError(data.error || 'Failed to analyze syllabus');
      } else {
        setAnalysisResult(data);
        // Automatically sync CIE blueprint modules & CIE-1 / CIE-2 classification when syllabus portion is analyzed
        if (manualExamType === 'CIE' && Array.isArray(data.modules) && data.modules.length > 0) {
          const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
          const analyzedNums: number[] = Array.from(
            new Set<number>(
              (data.modules as AnalyzedModule[])
                .map((m) => Number(m.moduleNumber))
                .filter((n) => officialNums.includes(n))
            )
          ).sort((a, b) => a - b);
          if (analyzedNums.length > 0) {
            setCieNumberOverride(null);
            setSelectedBlueprintModules(analyzedNums);
            const nextSlots = buildPatternSlots('CIE', analyzedNums, selectedSubject, data.modules);
            const computedMax = nextSlots.filter((s) => !s.isOrAlternative).reduce((sum, s) => sum + s.marks, 0);
            setManualSlots(nextSlots);
            setManualMaxMarks(computedMax || 50);
            setRawBlueprintText(formatSlotsToText(nextSlots));
            const cieInfo = resolveCieExamInfo({
              analyzedModules: data.modules,
              selectedModules: analyzedNums,
              rawPastedSyllabus: pastedSyllabus,
            });
            setManualBlueprintName(`SJBIT ${cieInfo.displayLabel} Examination Pattern (${computedMax || 50} Marks)`);
          }
        }
      }
    } catch (err: any) {
      setSyllabusError(err.message || 'Network error while analyzing syllabus');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Transition from Step 2 to Step 3 (Blueprint Pattern Analysis — never blocked by partial syllabus analysis)
  const handleProceedToBlueprint = () => {
    if (manualSlots.length === 0) {
      const officialNums = getOfficialModules(selectedSubject).map((m) => m.moduleNumber);
      const defaultMods =
        selectedBlueprintModules.length > 0
          ? selectedBlueprintModules
          : manualExamType === 'CIE'
          ? officialNums.slice(0, 2)
          : officialNums;
      setSelectedBlueprintModules(defaultMods);
      const slots = buildPatternSlots(manualExamType, defaultMods, selectedSubject);
      setManualSlots(slots);
      setRawBlueprintText(formatSlotsToText(slots));
    }
    setCurrentStep(3);
  };

  const detectedCieInfo = resolveCieExamInfo({
    explicitCieNumber: cieNumberOverride,
    selectedModules: selectedBlueprintModules,
    analyzedModules: analysisResult?.modules,
    rawPastedSyllabus: pastedSyllabus || analysisResult?.rawPastedSyllabus,
    blueprintName: manualBlueprintName,
  });

  // Step 3 Handler: Generate Question Paper (Single or Multi-Set 1-10 Papers)
  const buildGenerationPayload = () => {
    const effectiveCategory: PaperCategory = isAdmin ? paperCategory : 'CIE';
    const blueprintModules =
      selectedBlueprintModules.length > 0
        ? selectedBlueprintModules
        : Array.from(new Set(manualSlots.map((s) => s.moduleId))).sort((a, b) => a - b);
    const cieMeta =
      effectiveCategory === 'CIE'
        ? resolveCieExamInfo({
            explicitCieNumber: cieNumberOverride,
            selectedModules: blueprintModules,
            analyzedModules: analysisResult?.modules,
            rawPastedSyllabus: pastedSyllabus || analysisResult?.rawPastedSyllabus,
            blueprintName: manualBlueprintName,
          })
        : null;
    return {
      subjectId: selectedSubjectId,
      blueprintId: selectedBlueprintId,
      paperCategory: effectiveCategory,
      examType: effectiveCategory === 'CIE' ? 'CIE' : 'SEE',
      cieNumber: cieMeta?.cieNumber,
      cieLabel: cieMeta?.displayLabel,
      moduleRangeLabel: cieMeta?.moduleRangeLabel,
      selectedModules: blueprintModules,
      confirmedSyllabus: analysisResult,
      customBlueprint: {
        ...selectedBlueprint,
        id: selectedBlueprintId || `bp-manual-${Date.now()}`,
        type: effectiveCategory === 'CIE' ? 'CIE' : 'SEE',
        paperCategory: effectiveCategory,
        cieNumber: cieMeta?.cieNumber,
        cieLabel: cieMeta?.displayLabel,
        moduleRangeLabel: cieMeta?.moduleRangeLabel,
        name: manualBlueprintName,
        maximumMarks: manualMaxMarks,
        durationMinutes: manualDuration,
        selectedModules: blueprintModules,
        slots: manualSlots,
        rawBlueprintText,
        blueprintPdfUrl,
        blueprintPdfName,
        isCustomManual: true,
      },
      lecturerId: currentUser.lecturerId,
      lecturerName: currentUser.name,
    };
  };

  const handleGeneratePaper = async () => {
    setIsGenerating(true);
    setGenerateError('');
    setMissingBankAlert(null);
    setHodWorkflowMsg('');

    try {
      const res = await fetch('/api/paper/generate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildGenerationPayload()),
      });

      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error || 'Question paper generation failed.';
        setGenerateError(errMsg);
        if (data.insufficientQuestions || data.code === 'INSUFFICIENT_QUESTION_BANK') {
          setMissingBankAlert({
            title: 'Insufficient Questions in Question Bank',
            message: errMsg,
            subjectCode: data.subjectCode || selectedSubject?.code,
            subjectName: data.subjectName || selectedSubject?.name,
            assignedFacultyName:
              data.assignedFacultyName || selectedSubject?.assignedFacultyName || 'Subject Teacher',
            moduleSummary: Array.isArray(data.moduleSummary) ? data.moduleSummary : [],
            missingSlots: Array.isArray(data.missingSlots) ? data.missingSlots : [],
          });
        }
      } else {
        setAutoPrintRequest(null);
        setGeneratedSets([data.paper]);
        setActiveSetIndex(0);
        setGeneratedPaper(data.paper);
        setCurrentStep(4); // Move directly to Academic Validation & Review
      }
    } catch (err: any) {
      setGenerateError(err.message || 'Error communicating with generation engine');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateMultiSets = async () => {
    const safeCount = Math.min(10, Math.max(1, Math.round(Number(paperCount) || 3)));
    const targetSetNames = Array.from(
      { length: safeCount },
      (_, idx) => `Set ${String.fromCharCode(65 + idx)}`
    );

    setIsGenerating(true);
    setGenerateError('');
    setMissingBankAlert(null);
    setHodWorkflowMsg('');
    setMultiSetRotatedNotice(false);

    try {
      const res = await fetch('/api/paper/generate-sets', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...buildGenerationPayload(),
          paperCount: safeCount,
          sets: targetSetNames,
          strictZeroOverlap,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error || 'Multi-set paper generation failed.';
        setGenerateError(errMsg);
        if (data.insufficientQuestions || data.code === 'INSUFFICIENT_QUESTION_BANK') {
          setMissingBankAlert({
            title: data.failedSet
              ? `Insufficient Questions for ${data.failedSet}`
              : 'Insufficient Questions in Question Bank',
            message: errMsg,
            subjectCode: data.subjectCode || selectedSubject?.code,
            subjectName: data.subjectName || selectedSubject?.name,
            assignedFacultyName:
              data.assignedFacultyName || selectedSubject?.assignedFacultyName || 'Subject Teacher',
            failedSet: data.failedSet,
            moduleSummary: Array.isArray(data.moduleSummary) ? data.moduleSummary : [],
            missingSlots: Array.isArray(data.missingSlots) ? data.missingSlots : [],
          });
        }
      } else {
        const setsList: GeneratedQuestionPaper[] = Array.isArray(data.sets) ? data.sets : [];
        setAutoPrintRequest(null);
        setGeneratedSets(setsList);
        setActiveSetIndex(0);
        setGeneratedPaper(setsList[0] || null);
        setMultiSetRotatedNotice(Boolean(data.rotatedAcrossSets));
        setCurrentStep(4);
      }
    } catch (err: any) {
      setGenerateError(err.message || 'Error generating multi-set question papers');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveAllGeneratedSets = async (passcodeToUse?: string) => {
    if (generatedSets.length === 0) return;
    if (isAdmin && (!passcodeToUse || passcodeToUse.trim().length < 6)) {
      setBatchSaveError('Please enter a confidential passcode (min 6 characters) to save all generated sets.');
      setShowBatchSaveModal(true);
      return;
    }

    setIsSavingAllSets(true);
    setBatchSaveError('');
    try {
      const res = await fetch('/api/paper/batch-approve', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paperIds: generatedSets.map((p) => p.id),
          passcode: passcodeToUse?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBatchSaveError(data.error || 'Failed to save all generated sets.');
        if (isAdmin) setShowBatchSaveModal(true);
        return;
      }

      setShowBatchSaveModal(false);
      setBatchSavePasscode('');
      setHodWorkflowMsg(data.message || `Saved all ${generatedSets.length} question paper sets successfully.`);
      onPaperApproved();
    } catch {
      setBatchSaveError('Network error saving generated paper sets.');
    } finally {
      setIsSavingAllSets(false);
    }
  };

  const handleUnlockSeeMainInWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generatedPaper) return;
    if (!seeVerifyCode.trim()) {
      setSeeVerifyError('Enter the confidential security passcode to unlock this paper.');
      return;
    }
    setIsVerifyingSeeCode(true);
    setSeeVerifyError('');
    try {
      const res = await fetch(`/api/paper/${generatedPaper.id}/unlock`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: seeVerifyCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSeeVerifyError(data.error || 'Invalid security passcode.');
      } else if (data.paper) {
        setGeneratedPaper(data.paper);
        setGeneratedSets((prev) => prev.map((p) => (p.id === data.paper.id ? data.paper : p)));
        setSeeVerifyCode('');
        setHodWorkflowMsg('Paper unlocked after backend security passcode verification.');
      }
    } catch {
      setSeeVerifyError('Network error verifying security passcode.');
    } finally {
      setIsVerifyingSeeCode(false);
    }
  };

  // In-place question replacement / regeneration from bank
  const handleRegenerateQuestion = async (
    pairIndex: number,
    whichQuestion: 'questionA' | 'questionB',
    subIndex: number
  ) => {
    if (!generatedPaper) return;

    const targetModule = generatedPaper.orPairs[pairIndex - 1].moduleId;
    try {
      const res = await fetch(`/api/questions?subjectId=${selectedSubjectId}&moduleId=${targetModule}`, {
        credentials: 'include',
      });
      const rawBank = res.ok ? await res.json() : [];
      const bankItems: QuestionBankItem[] = Array.isArray(rawBank) ? rawBank : [];

      const currentUsed = new Set(
        generatedPaper.orPairs.flatMap((p) => [
          ...p.questionA.subQuestions.map((s) => s.questionId),
          ...p.questionB.subQuestions.map((s) => s.questionId),
        ])
      );

      const alternative = bankItems.find((q) => !currentUsed.has(q.id));
      if (!alternative) {
        const teacher = selectedSubject?.assignedFacultyName || 'Subject Teacher';
        setMissingBankAlert({
          title: 'No Alternative Question Available in Question Bank',
          message: `No additional unused questions exist in Module ${targetModule} for ${generatedPaper.subjectCode} - ${generatedPaper.subjectName}. Please inform the subject teacher (${teacher}) to add more questions to Module ${targetModule}.`,
          subjectCode: generatedPaper.subjectCode,
          subjectName: generatedPaper.subjectName,
          assignedFacultyName: teacher,
          moduleSummary: [
            {
              moduleId: targetModule,
              moduleTitle: `Module ${targetModule}`,
              availableCount: bankItems.length,
              requiredCount: bankItems.length + 1,
              shortfall: 1,
            },
          ],
        });
        return;
      }

      const updatedPaper = { ...generatedPaper };
      const sub = updatedPaper.orPairs[pairIndex - 1][whichQuestion].subQuestions[subIndex];
      sub.questionId = alternative.id;
      sub.text = alternative.questionText;
      sub.topic = alternative.topic;
      sub.courseOutcome = alternative.courseOutcome;
      sub.bloomsLevel = alternative.bloomsLevel;
      sub.difficulty = alternative.difficulty;
      sub.solution = alternative.solution;

      const valRes = await fetch('/api/paper/validate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paper: updatedPaper, blueprintId: selectedBlueprintId }),
      });
      const valReport = await valRes.json();
      updatedPaper.validationReport = valReport;
      updatedPaper.difficultyAnalysis =
        valReport.difficultyAnalysis || computePaperDifficultyAnalysis(updatedPaper.orPairs);

      setGeneratedPaper(updatedPaper);
    } catch (err) {
      console.error('Failed to replace question:', err);
    }
  };

  // Slot update handlers (synced automatically with Typed Blueprint Editor)
  const handleUpdateSlot = (index: number, updates: Partial<BlueprintQuestionSlot>) => {
    const updated = [...manualSlots];
    const current = updated[index];
    const nextSlot = { ...current, ...updates };
    if (updates.moduleId !== undefined && (!current.courseOutcome || current.courseOutcome === `CO${current.moduleId}`)) {
      nextSlot.courseOutcome = `CO${updates.moduleId}`;
    }
    if (updates.questionNumber !== undefined) {
      const qMain = parseInt(String(updates.questionNumber).split('.')[0], 10);
      if (!Number.isNaN(qMain) && updates.isOrAlternative === undefined) {
        nextSlot.isOrAlternative = qMain % 2 === 0;
        nextSlot.orGroup = nextSlot.isOrAlternative ? `Group-${Math.ceil(qMain / 2)}` : undefined;
      }
    }
    updated[index] = nextSlot;
    setManualSlots(updated);
    setRawBlueprintText(formatSlotsToText(updated));
  };

  const suggestNextQuestionNumber = (slotsList: BlueprintQuestionSlot[]): string => {
    if (slotsList.length === 0) return '1.a';
    const last = slotsList[slotsList.length - 1];
    const [mainStr, subStr = 'a'] = last.questionNumber.split('.');
    const mainNum = parseInt(mainStr, 10) || 1;
    const lowerSub = subStr.toLowerCase();
    if (lowerSub === 'a') return `${mainNum}.b`;
    if (lowerSub === 'b') return `${mainNum}.c`;
    return `${mainNum + 1}.a`;
  };

  const handleBuilderModuleChange = (nextMod: number) => {
    setNewSlotModuleId(nextMod);
    if (!newSlotCo.trim() || /^CO\d+$/i.test(newSlotCo.trim())) {
      setNewSlotCo(`CO${nextMod}`);
    }
  };

  const handleAddGuidedSlot = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanedQ = newSlotQNum.trim().replace(/\s+/g, '');
    if (!cleanedQ) {
      setSlotBuilderMsg('Please enter a Question Number (e.g. 1.a, 1.c, 2.a).');
      return;
    }
    const qMainNum = parseInt(cleanedQ.split('.')[0], 10);
    const derivedIsOr = newSlotIsOr || (!Number.isNaN(qMainNum) && qMainNum % 2 === 0);
    const normalizedQ = cleanedQ.includes('.')
      ? `${cleanedQ.split('.')[0]}.${cleanedQ.split('.')[1].toLowerCase()}`
      : `${cleanedQ}.a`;

    const newSlot: BlueprintQuestionSlot = {
      id: `slot-${Date.now()}-${manualSlots.length + 1}`,
      questionNumber: normalizedQ,
      moduleId: newSlotModuleId,
      marks: Math.max(1, Number(newSlotMarks) || 5),
      bloomsLevel: newSlotBloom,
      courseOutcome: newSlotCo.trim().toUpperCase() || `CO${newSlotModuleId}`,
      questionType: newSlotTopic.trim() ? 'Custom Specified' : (newSlotMarks >= 10 ? 'Analytical' : 'Descriptive'),
      isOrAlternative: derivedIsOr,
      orGroup: derivedIsOr ? `Group-${Math.max(1, Math.ceil((qMainNum || 2) / 2))}` : undefined,
      requestedDescription: newSlotTopic.trim(),
    };

    const updated = [...manualSlots, newSlot];
    setManualSlots(updated);
    setRawBlueprintText(formatSlotsToText(updated));
    setNewSlotQNum(suggestNextQuestionNumber(updated));
    setNewSlotTopic('');
    setSlotBuilderMsg(`Added slot ${normalizedQ} (${newSlot.marks}M · Mod ${newSlot.moduleId} · ${newSlot.courseOutcome}) to blueprint.`);
    setTimeout(() => setSlotBuilderMsg(''), 3500);
  };

  const handleAddSlot = () => {
    const nextQ = suggestNextQuestionNumber(manualSlots);
    const qMain = parseInt(nextQ.split('.')[0], 10) || 1;
    const isAlt = qMain % 2 === 0;
    const newSlot: BlueprintQuestionSlot = {
      id: `slot-${Date.now()}-${manualSlots.length + 1}`,
      questionNumber: nextQ,
      marks: 10,
      moduleId: 1,
      courseOutcome: 'CO1',
      bloomsLevel: 'L2 - Understand',
      questionType: 'Descriptive',
      isOrAlternative: isAlt,
      orGroup: isAlt ? `Group-${Math.ceil(qMain / 2)}` : undefined,
      requestedDescription: '',
    };
    const updated = [...manualSlots, newSlot];
    setManualSlots(updated);
    setRawBlueprintText(formatSlotsToText(updated));
  };

  const handleRemoveSlot = (index: number) => {
    const updated = manualSlots.filter((_, idx) => idx !== index);
    setManualSlots(updated);
    setRawBlueprintText(formatSlotsToText(updated));
  };

  // Save paper (Admin already saves to Paper Collection via Step 4/5 with passcode; HOD saves CIE papers)
  const handleApprovePaper = async (paper: GeneratedQuestionPaper) => {
    if (isAdmin) {
      setGeneratedPaper(paper);
      setGeneratedSets((prev) => prev.map((p) => (p.id === paper.id ? paper : p)));
      onPaperApproved();
      return;
    }
    try {
      const res = await fetch('/api/paper/save', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paper }),
      });
      if (res.ok) {
        onPaperApproved();
      }
    } catch (err) {
      console.error('Failed to save CIE paper:', err);
    }
  };

  // Calculate attempted marks from primary non-OR slots
  const calculatedAttemptedMarks = manualSlots
    .filter((s) => !s.isOrAlternative)
    .reduce((sum, s) => sum + s.marks, 0);

  // Streamlined 5-Step Progress Steps
  const steps = [
    { num: 1, label: 'Course' },
    { num: 2, label: 'Paste & Classify Syllabus' },
    { num: 3, label: 'Blueprint Pattern Analysis' },
    { num: 4, label: 'Validation & Review' },
    { num: 5, label: 'Official Print' },
  ];

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      {/* Streamlined Step Progress Bar */}
      <div className="no-print bg-white p-3 sm:p-4 border border-slate-200 rounded-lg shadow-xs w-full min-w-0">
        <HorizontalScrollNav
          activeKey={currentStep}
          ariaLabel="Question paper generation steps"
          className="w-full"
          trackClassName="gap-1.5 sm:gap-2 justify-between py-0.5"
        >
          {steps.map((st, idx) => {
            const isCompleted = currentStep > st.num;
            const isCurrent = currentStep === st.num;
            return (
              <React.Fragment key={st.num}>
                <button
                  type="button"
                  onClick={() => {
                    if (st.num < currentStep) setCurrentStep(st.num);
                  }}
                  disabled={st.num > currentStep}
                  data-nav-active={isCurrent ? 'true' : undefined}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`shrink-0 whitespace-nowrap flex items-center gap-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed text-left rounded-md px-1.5 py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isCurrent
                      ? 'text-indigo-600'
                      : isCompleted
                      ? 'text-slate-800 hover:text-indigo-600'
                      : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                      isCurrent
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : st.num}
                  </span>
                  <span className="whitespace-nowrap">{st.label}</span>
                </button>
                {idx < steps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className={`shrink-0 w-6 sm:w-auto sm:flex-1 sm:min-w-[16px] h-0.5 mx-1 sm:mx-2 ${
                      idx < currentStep - 1 ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </HorizontalScrollNav>
      </div>

      {/* STEP 1: SELECT ASSIGNED COURSE */}
      {currentStep === 1 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 shadow-xs w-full max-w-2xl min-w-0 space-y-5">
          <div className="min-w-0">
            <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
              Step 1 of 5
            </span>
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">
              Select Assigned Course
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Showing courses officially allocated to you by the Head of Department for PaperGenAI synthesis.
            </p>
          </div>

          <div className="space-y-3 min-w-0">
            {assignedSubjects.map((s) => (
              <label
                key={s.id}
                className={`flex items-start gap-3 p-3.5 border rounded-lg cursor-pointer transition-all w-full min-w-0 ${
                  selectedSubjectId === s.id
                    ? 'border-indigo-600 bg-indigo-50/30 ring-1 ring-indigo-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="subjectSelection"
                  value={s.id}
                  checked={selectedSubjectId === s.id}
                  onChange={() => setSelectedSubjectId(s.id)}
                  className="mt-1 shrink-0 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="flex-1 min-w-0 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1 min-w-0">
                    <span className="font-bold text-sm text-slate-900 break-words min-w-0">{s.name}</span>
                    <span className="font-mono font-bold text-indigo-700 shrink-0">{s.code}</span>
                  </div>
                  <div className="text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 break-words">
                    <span>Semester {s.semester}</span>
                    <span className="text-slate-300">·</span>
                    <span>{s.category}</span>
                    <span className="text-slate-300">·</span>
                    <span>{s.credits} Credits</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono font-medium text-slate-700">
                      {s.questionBankCount || 0} Questions in Bank
                    </span>
                  </div>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end pt-3">
            <button
              onClick={() => {
                initSubjectSyllabus();
                setCurrentStep(2);
              }}
              disabled={!selectedSubjectId}
              className="w-full sm:w-auto px-5 py-2.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Continue to Syllabus</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: PASTE & CLASSIFY SYLLABUS (DIRECT BOUNDARY INTELLIGENCE - NO REDUNDANT EXTRACTED SCREEN) */}
      {currentStep === 2 && (
        <div className="space-y-6 w-full max-w-4xl min-w-0">
          {/* Permanent Database Syllabus Stored Banner */}
          {(selectedSubject?.rawPastedSyllabus || (selectedSubject?.modules && selectedSubject.modules.length > 0)) && (
            <div className="p-3.5 sm:p-4 bg-emerald-50 border border-emerald-300 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3.5 text-xs shadow-2xs w-full min-w-0 overflow-hidden">
              <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-emerald-950 text-sm flex flex-wrap items-center gap-1.5 sm:gap-2 break-words">
                    <span className="break-words">Official Syllabus Permanently Stored in Database</span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-mono rounded shrink-0">
                      Persistent
                    </span>
                  </div>
                  <p className="text-emerald-800 mt-1 break-words leading-relaxed">
                    Course: <strong>{selectedSubject?.code} - {selectedSubject?.name}</strong>
                    {selectedSubject?.syllabusUploadedAt && ` · Uploaded / Updated: ${selectedSubject.syllabusUploadedAt}`}
                    {selectedSubject?.syllabusPdfName && ` · Official Document: ${selectedSubject.syllabusPdfName}`}
                  </p>
                  <p className="text-emerald-700 text-[11px] mt-1 break-words leading-relaxed">
                    Your syllabus and module structures are saved in the database permanently. You do not need to re-upload on login. Proceed directly or make edits below if needed.
                  </p>
                </div>
              </div>
              <button
                onClick={handleProceedToBlueprint}
                className="w-full md:w-auto px-4 sm:px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-md shadow-xs shrink-0 flex items-center justify-center gap-2 transition-colors cursor-pointer text-center"
              >
                <span>Proceed with Stored Syllabus</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 shadow-xs space-y-5 w-full min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                  Step 2 of 5 · Syllabus & Module Structure
                </span>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                  Course Syllabus & Module Boundaries
                </h3>
                <p className="text-xs text-slate-500 max-w-2xl mt-0.5 leading-relaxed">
                  PaperGenAI strictly classifies syllabus boundaries: every module begins with <strong>Module X</strong> and concludes where the next module begins. Any syllabus added or edited here is permanently saved to the database.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                {selectedSubject?.syllabusPdfUrl && (
                  <button
                    type="button"
                    onClick={() => setViewingStep2Pdf(true)}
                    className="w-full sm:w-auto px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[160px]">
                      {selectedSubject.syllabusPdfName || `${selectedSubject.code} Syllabus.pdf`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleScanUploadedPdf()}
                  disabled={isScanningPdf || !selectedSubject}
                  className="w-full sm:w-auto px-3 py-1.5 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 border border-amber-200 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isScanningPdf ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{isScanningPdf ? 'Scanning PDF...' : 'Scan Uploaded PDF into Editor'}</span>
                </button>
                <button
                  type="button"
                  onClick={loadSampleSyllabus}
                  className="w-full sm:w-auto px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-md transition-colors text-center cursor-pointer"
                >
                  Load Course Template
                </button>
              </div>
            </div>

            {selectedSubject?.syllabusPdfUrl && (
              <PdfPreviewModal
                isOpen={viewingStep2Pdf}
                url={selectedSubject.syllabusPdfUrl}
                title={selectedSubject.syllabusPdfName || `${selectedSubject.code}_Official_Syllabus.pdf`}
                subtitle={`Uploaded Official Syllabus · ${selectedSubject.code}`}
                onClose={() => setViewingStep2Pdf(false)}
              />
            )}

            {syllabusError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="break-words min-w-0">{syllabusError}</span>
              </div>
            )}

            {syllabusSaveSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-md text-xs text-emerald-800 flex items-start gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="break-words min-w-0">{syllabusSaveSuccess}</span>
              </div>
            )}

            <div className="min-w-0">
              <textarea
                rows={9}
                value={pastedSyllabus}
                onChange={(e) => setPastedSyllabus(e.target.value)}
                placeholder="Paste covered syllabus here... (e.g., Module 1: Title\n- Topic A\n- Topic B\n\nModule 2: Title\n- Topic C\n- Topic D [Note: Only first half covered])"
                className="w-full p-3 sm:p-4 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed text-slate-800"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
              <button
                onClick={() => setCurrentStep(1)}
                className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-xs text-slate-600 rounded-md hover:bg-slate-50 text-center cursor-pointer"
              >
                Back to Course
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleSaveSyllabus}
                  disabled={isSavingSyllabus || !pastedSyllabus.trim()}
                  className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-md border border-slate-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span>{isSavingSyllabus ? 'Saving...' : 'Save Syllabus to DB'}</span>
                </button>

                <button
                  onClick={handleAnalyzeSyllabus}
                  disabled={isAnalyzing || !pastedSyllabus.trim()}
                  className="w-full sm:w-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                      <span>Classifying Module Boundaries...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>Classify & Analyze Syllabus</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Classified Modules Display (Rendered directly in Step 2; no raw text screen) */}
          {analysisResult && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 shadow-xs space-y-5 animate-in fade-in duration-200 w-full min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                    <h4 className="text-base font-bold text-slate-900">
                      Classified Module Breakdown & Question Reserves
                    </h4>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 break-words">
                    {analysisResult.recommendation}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {analysisResult.suggestedCie && (
                    <div
                      className={`px-3 py-1 rounded-md font-mono font-bold border ${
                        analysisResult.suggestedCie.cieNumber === 2
                          ? 'bg-purple-50 text-purple-800 border-purple-200'
                          : 'bg-sky-50 text-sky-800 border-sky-200'
                      }`}
                    >
                      {analysisResult.suggestedCie.displayLabel} ({analysisResult.suggestedCie.moduleRangeLabel})
                    </div>
                  )}
                  <div className="px-3 py-1 bg-slate-100 rounded-md font-mono text-slate-700">
                    <strong>{analysisResult.modules.length}</strong> Modules Classified
                  </div>
                  <div className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-md font-mono font-bold">
                    <strong>{analysisResult.totalAvailableQuestions}</strong> Questions Ready
                  </div>
                </div>
              </div>

              {/* Module Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                {analysisResult.modules.map((m) => (
                  <div
                    key={m.moduleNumber}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 text-xs min-w-0"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-bold text-indigo-700 uppercase tracking-wider">
                          Module {m.moduleNumber}
                        </span>
                        <h5 className="font-bold text-sm text-slate-900 break-words">{m.title}</h5>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium font-mono shrink-0 ${
                          m.isPartial
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        }`}
                      >
                        {m.isPartial ? 'Partial Coverage' : 'Full Module'}
                      </span>
                    </div>

                    {m.coverageNote && (
                      <p className="text-[11px] text-slate-500 italic bg-white p-2 rounded border border-slate-200 break-words">
                        {m.coverageNote}
                      </p>
                    )}

                    {/* Classified Topics Pills */}
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-700 text-[11px]">
                        Classified Topics for Blueprint Mapping:
                      </span>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {m.coveredTopics.map((t, tIdx) => (
                          <span
                            key={tIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] text-slate-800 font-medium shadow-2xs max-w-full break-words"
                          >
                            <Tag className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                            <span className="break-words">{t.name}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Question Bank Reserve for this Module */}
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono text-slate-600">
                      <span>Reserve: <strong>{m.availableQuestions} Questions</strong></span>
                      <span>L2:{m.bloomDistribution['L2 - Understand'] || 0} · L3:{m.bloomDistribution['L3 - Apply'] || 0} · L4:{m.bloomDistribution['L4 - Analyze'] || 0}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Course Outcomes (CO1–CO4) Group Analyzed from Syllabus */}
              {(() => {
                const displayCOs =
                  analysisResult.courseOutcomes && analysisResult.courseOutcomes.length > 0
                    ? analysisResult.courseOutcomes
                    : getSeparateCourseOutcomes(selectedSubject);
                if (!displayCOs || displayCOs.length === 0) return null;
                return (
                  <div className="p-4 bg-indigo-50/60 border border-indigo-200 rounded-lg space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                        <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Course Outcomes Analyzed from Syllabus ({displayCOs.length} COs)</span>
                      </span>
                      <span className="font-mono text-[10px] text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
                        CO1 – CO4 · Decoupled from Modules 1–5
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {displayCOs.map((co) => (
                        <div
                          key={co.code}
                          className="p-2.5 bg-white border border-indigo-100 rounded-md flex items-start gap-2.5 min-w-0"
                        >
                          <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
                            {co.code}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-slate-800 leading-snug break-words">{co.description}</p>
                            {co.rbtLevel && (
                              <span className="inline-block mt-1 font-mono text-[10px] text-slate-500">
                                RBT: {co.rbtLevel}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Proceed to Blueprint Action */}
              <div className="pt-3 border-t border-slate-200 flex justify-end">
                <button
                  onClick={handleProceedToBlueprint}
                  className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-md shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Blueprint Pattern Analysis</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: BLUEPRINT PATTERN ANALYSIS & GENERATION */}
      {currentStep === 3 && (
        <div className="space-y-6 w-full min-w-0">
          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 shadow-xs space-y-6 w-full min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                  Step 3 of 5 · Question Paper Pattern Analysis & Blueprint
                </span>
                <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                  Question Paper Pattern Analysis
                </h3>
                <p className="text-xs text-slate-500 max-w-2xl mt-0.5 leading-relaxed">
                  Select <strong>any valid official modules</strong> from {selectedSubject?.code || 'this course'} (Module 1 through final module) — independently of partial lecture coverage analysis — and map question slots with strict same-module OR pairs.
                </p>
              </div>

              {/* Pattern Presets Toggle (Admin = CIE, SEE Model & SEE Main; HOD = CIE only) */}
              <HorizontalScrollNav
                activeKey={paperCategory}
                ariaLabel="Official exam pattern presets"
                className="w-full lg:w-auto max-w-full"
                trackClassName="gap-2 py-0.5"
              >
                <span className="text-xs font-semibold text-slate-600 shrink-0 whitespace-nowrap">Paper Type:</span>
                {(isAdmin || isHod) && (
                  <button
                    type="button"
                    onClick={() => handleSelectPatternType('CIE')}
                    data-nav-active={paperCategory === 'CIE' ? 'true' : undefined}
                    aria-selected={paperCategory === 'CIE'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      paperCategory === 'CIE'
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    SJBIT CIE (50 Marks / 90 Mins)
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleSelectPatternType('SEE_MODEL')}
                    data-nav-active={paperCategory === 'SEE_MODEL' ? 'true' : undefined}
                    aria-selected={paperCategory === 'SEE_MODEL'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                      paperCategory === 'SEE_MODEL'
                        ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    SJBIT SEE Model Paper (100 Marks)
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleSelectPatternType('SEE_MAIN')}
                    data-nav-active={paperCategory === 'SEE_MAIN' ? 'true' : undefined}
                    aria-selected={paperCategory === 'SEE_MAIN'}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-inset ${
                      paperCategory === 'SEE_MAIN'
                        ? 'bg-rose-700 border-rose-700 text-white shadow-xs'
                        : 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>SJBIT SEE Main Paper (100 Marks · Confidential)</span>
                  </button>
                )}
              </HorizontalScrollNav>
            </div>

            {/* Pattern Metrics Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg min-w-0">
                <span className="text-[11px] text-slate-500 uppercase block">Target Maximum</span>
                <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {manualMaxMarks} Marks
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg min-w-0">
                <span className="text-[11px] text-slate-500 uppercase block">Attempted Marks Audit</span>
                <div className="text-base font-bold font-mono text-indigo-700 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{calculatedAttemptedMarks} / {manualMaxMarks} Marks</span>
                  {calculatedAttemptedMarks === manualMaxMarks && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 inline shrink-0" />
                  )}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg min-w-0">
                <span className="text-[11px] text-slate-500 uppercase block">Exam Duration</span>
                <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {manualDuration} Minutes
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg min-w-0">
                <span className="text-[11px] text-slate-500 uppercase block">OR Pairing Rule</span>
                <div className="text-xs font-bold text-emerald-700 mt-1 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 shrink-0" /> Strict Same-Module
                </div>
              </div>
            </div>

            {/* Official Subject Modules Selector (Independent of Partial Syllabus Coverage Analysis) */}
            <div className="p-3.5 sm:p-4 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-indigo-950 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Blueprint Module Selection (Full Official Course Structure)</span>
                  </h4>
                  <p className="text-[11px] text-indigo-900/80 mt-0.5">
                    Every official module of {selectedSubject?.code || 'the course'} is available for selection — including modules not included in partial syllabus coverage analysis.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyModulePreset(getOfficialModules(selectedSubject).map((m) => m.moduleNumber))}
                    className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded font-semibold text-[11px] cursor-pointer"
                  >
                    Select All Modules
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyModulePreset([1, 2], 1)}
                    className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded font-semibold text-[11px] cursor-pointer"
                  >
                    Modules 1–2 (1st CIE)
                  </button>
                  {getOfficialModules(selectedSubject).some((m) => m.moduleNumber === 3) && (
                    <button
                      type="button"
                      onClick={() => handleApplyModulePreset([1, 2, 3], 1)}
                      className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded font-semibold text-[11px] cursor-pointer"
                    >
                      Modules 1–2.5 (1st CIE)
                    </button>
                  )}
                  {getOfficialModules(selectedSubject).some((m) => m.moduleNumber >= 3) && (
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyModulePreset(
                          getOfficialModules(selectedSubject)
                            .filter((m) => m.moduleNumber >= 3)
                            .map((m) => m.moduleNumber),
                          2
                        )
                      }
                      className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded font-semibold text-[11px] cursor-pointer"
                    >
                      Modules 3 / 3.5–{getOfficialModules(selectedSubject)[getOfficialModules(selectedSubject).length - 1]?.moduleNumber || 5} (2nd CIE)
                    </button>
                  )}
                </div>
              </div>

              {/* Automatic 1st CIE / 2nd CIE Classification Banner & Selector */}
              {(manualExamType === 'CIE' || paperCategory === 'CIE') && (
                <div className="p-3 bg-white border border-indigo-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] border ${
                          detectedCieInfo.cieNumber === 2
                            ? 'bg-purple-100 text-purple-900 border-purple-300'
                            : 'bg-sky-100 text-sky-900 border-sky-300'
                        }`}
                      >
                        {detectedCieInfo.displayLabel} ({detectedCieInfo.shortLabel})
                      </span>
                      <span className="font-semibold text-slate-900 text-xs">
                        {detectedCieInfo.moduleRangeLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {detectedCieInfo.reason} This exam label will appear on the generated paper header &amp; PDF.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCieNumberOverride(1)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer transition-colors ${
                        detectedCieInfo.cieNumber === 1
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      1st CIE (CIE-1)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCieNumberOverride(2)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer transition-colors ${
                        detectedCieInfo.cieNumber === 2
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      2nd CIE (CIE-2)
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {getOfficialModules(selectedSubject).map((mod) => {
                  const isSelected = selectedBlueprintModules.includes(mod.moduleNumber);
                  const isAnalyzed = Boolean(analysisResult?.modules.some((m) => m.moduleNumber === mod.moduleNumber));
                  return (
                    <button
                      key={mod.moduleNumber}
                      type="button"
                      onClick={() => handleToggleBlueprintModule(mod.moduleNumber)}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 min-w-0 ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-white text-slate-800 border-slate-300 hover:border-indigo-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-bold text-[11px]">Module {mod.moduleNumber}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : isAnalyzed
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isAnalyzed ? 'Analyzed' : 'Official Syllabus'}
                        </span>
                      </div>
                      <span className={`text-[11px] font-medium line-clamp-2 break-words ${isSelected ? 'text-indigo-50' : 'text-slate-600'}`}>
                        {mod.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Blueprint Mode Tabs: Visual vs. Typed Blueprint Editor vs. Blueprint PDF Reference */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 min-w-0">
              <HorizontalScrollNav
                activeKey={blueprintTab}
                ariaLabel="Blueprint configuration modes"
                className="bg-slate-100 rounded-lg p-1 w-full lg:w-auto max-w-full"
                trackClassName="gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setBlueprintTab('visual')}
                  data-nav-active={blueprintTab === 'visual' ? 'true' : undefined}
                  aria-selected={blueprintTab === 'visual'}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                    blueprintTab === 'visual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>Visual Question Pairs & Topics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBlueprintTab('typed')}
                  data-nav-active={blueprintTab === 'typed' ? 'true' : undefined}
                  aria-selected={blueprintTab === 'typed'}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                    blueprintTab === 'typed'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Typed Blueprint Editor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBlueprintTab('pdf')}
                  data-nav-active={blueprintTab === 'pdf' ? 'true' : undefined}
                  aria-selected={blueprintTab === 'pdf'}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                    blueprintTab === 'pdf'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Blueprint PDF Reference</span>
                </button>
              </HorizontalScrollNav>

              {blueprintTab === 'visual' && (
                <button
                  type="button"
                  onClick={() => setShowAdvancedSlots(!showAdvancedSlots)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{showAdvancedSlots ? 'Hide Slot Editor' : 'Advanced Slot Fine-Tuning'}</span>
                </button>
              )}
            </div>

            {/* TAB 1: VISUAL QUESTION PAIRS & OFFICIAL SYLLABUS TOPICS */}
            {blueprintTab === 'visual' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <span>Pattern Breakdown & Official Module Topics</span>
                  </h4>
                </div>

                {/* Visual Question Pattern Cards derived dynamically from manualSlots / selectedBlueprintModules */}
                <div className="space-y-4">
                  {(() => {
                    const primaryPrefixes = Array.from(
                      new Set(
                        manualSlots
                          .filter((s) => !s.isOrAlternative)
                          .map((s) => s.questionNumber.split('.')[0])
                      )
                    );
                    const visualPairs =
                      primaryPrefixes.length > 0
                        ? primaryPrefixes.map((qPrimeStr, idx) => {
                            const qPrimeNum = parseInt(qPrimeStr, 10) || idx * 2 + 1;
                            const qAltNum = qPrimeNum + 1;
                            const pSlots = manualSlots.filter((s) => s.questionNumber.split('.')[0] === qPrimeStr);
                            const aSlots = manualSlots.filter((s) => s.questionNumber.split('.')[0] === String(qAltNum));
                            const modNum = pSlots[0]?.moduleId || selectedBlueprintModules[idx] || 1;
                            return { modNum, qPrimeNum, qAltNum, pSlots, aSlots, idx };
                          })
                        : (selectedBlueprintModules.length > 0 ? selectedBlueprintModules : [1, 2]).map((modNum, idx) => ({
                            modNum,
                            qPrimeNum: idx * 2 + 1,
                            qAltNum: idx * 2 + 2,
                            pSlots: [] as BlueprintQuestionSlot[],
                            aSlots: [] as BlueprintQuestionSlot[],
                            idx,
                          }));

                    return visualPairs.map(({ modNum, qPrimeNum, qAltNum, pSlots, aSlots, idx }) => {
                      const officialMod = getOfficialModules(selectedSubject).find((m) => m.moduleNumber === modNum);
                      const analyzedMod = analysisResult?.modules.find((m) => m.moduleNumber === modNum);
                      const modTitle = officialMod?.title || analyzedMod?.title || `Module ${modNum}`;
                      const mergedTopics = Array.from(
                        new Set([
                          ...(officialMod?.officialTopics || []),
                          ...(analyzedMod?.coveredTopics.map((t) => t.name) || []),
                        ])
                      );

                      const pMarks = pSlots.reduce((sum, s) => sum + s.marks, 0) || (manualExamType === 'CIE' ? 25 : 20);
                      const aMarks = aSlots.reduce((sum, s) => sum + s.marks, 0) || (manualExamType === 'CIE' ? 25 : 20);

                      return (
                        <div
                          key={`${qPrimeNum}-${modNum}-${idx}`}
                          className="border border-slate-200 rounded-lg bg-slate-50/70 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 bg-indigo-600 text-white rounded font-mono font-bold text-xs">
                                Part {idx + 1}
                              </span>
                              <span className="font-bold text-sm text-slate-900">
                                Module {modNum}: {modTitle}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-bold text-indigo-900">
                              {pMarks} Marks (Answer Any ONE Full Question)
                            </span>
                          </div>

                          {/* Mapped Official Topics for this Question Pair */}
                          <div className="bg-white p-3 rounded border border-slate-200 text-xs space-y-1.5">
                            <span className="font-semibold text-slate-700 text-[11px] flex items-center gap-1.5">
                              <Tag className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Official Syllabus Topics for Module {modNum} (Part {idx + 1}):</span>
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {mergedTopics.length > 0 ? (
                                mergedTopics.map((t, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="px-2 py-0.5 bg-slate-100 text-slate-800 rounded font-medium text-[11px]"
                                  >
                                    {t}
                                  </span>
                                ))
                              ) : (
                                <span className="text-slate-500 italic text-[11px]">
                                  No topics stored yet for Module {modNum} — add topics in Course Management or specify a slot topic below.
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Question Choices Preview */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs min-w-0">
                            {/* Question A */}
                            <div className="p-3 bg-white border border-slate-200 rounded space-y-2 min-w-0">
                              <div className="font-bold text-slate-900 flex items-center justify-between">
                                <span>Question {qPrimeNum}</span>
                                <span className="font-mono text-indigo-700">{pMarks}M</span>
                              </div>
                              <div className="space-y-1 font-mono text-[11px] text-slate-600">
                                {pSlots.length > 0 ? (
                                  pSlots.map((s) => (
                                    <div key={s.id} className="flex flex-wrap justify-between items-center gap-1 bg-slate-50 p-1.5 rounded min-w-0">
                                      <span className="break-words min-w-0">({s.questionNumber.split('.')[1] || 'a'}) {s.marks} Marks {s.requestedDescription ? `· ${s.requestedDescription.slice(0, 25)}...` : ''}</span>
                                      <span className="text-slate-500 shrink-0">Mod {s.moduleId} · {s.courseOutcome} · {s.bloomsLevel.split('-')[0].trim()}</span>
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-slate-400 italic">Mapped strictly from Question Bank</div>
                                )}
                              </div>
                            </div>

                            {/* Question B (OR Alternative) */}
                            <div className="p-3 bg-white border border-dashed border-amber-300 rounded space-y-2 min-w-0">
                              <div className="font-bold text-slate-900 flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <span className="text-amber-700 font-bold uppercase text-[10px] bg-amber-100 px-1.5 py-0.5 rounded">OR</span>
                                  <span>Question {qAltNum}</span>
                                </span>
                                <span className="font-mono text-indigo-700">{aMarks}M</span>
                              </div>
                              <div className="space-y-1 font-mono text-[11px] text-slate-600">
                                {aSlots.length > 0 ? (
                                  aSlots.map((s) => (
                                    <div key={s.id} className="flex flex-wrap justify-between items-center gap-1 bg-slate-50 p-1.5 rounded min-w-0">
                                      <span className="break-words min-w-0">({s.questionNumber.split('.')[1] || 'a'}) {s.marks} Marks {s.requestedDescription ? `· ${s.requestedDescription.slice(0, 25)}...` : ''}</span>
                                      <span className="text-slate-500 shrink-0">Mod {s.moduleId} · {s.courseOutcome} · {s.bloomsLevel.split('-')[0].trim()}</span>
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-slate-400 italic">Mapped strictly from Question Bank</div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Sequential Guided Blueprint Slot Builder:
                    question number -> module number -> marks -> question level -> CO's -> question topic */}
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg p-3.5 sm:p-4 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h5 className="font-bold text-xs sm:text-sm text-indigo-950 flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Add Blueprint Slot</span>
                      </h5>
                      <p className="text-[11px] text-indigo-800/80 mt-0.5 break-words">
                        Question Number &rarr; Module Number &rarr; Marks &rarr; Question Level &rarr; CO&apos;s &rarr; Question Topic
                      </p>
                    </div>
                    {slotBuilderMsg && (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                        {slotBuilderMsg}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs min-w-0">
                    {/* 1. Question Number */}
                    <div className="space-y-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                        1. Question No.
                      </label>
                      <input
                        type="text"
                        value={newSlotQNum}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewSlotQNum(val);
                          const qMain = parseInt(val.split('.')[0], 10);
                          if (!Number.isNaN(qMain)) {
                            setNewSlotIsOr(qMain % 2 === 0);
                          }
                        }}
                        placeholder="e.g. 1.c"
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded font-mono font-bold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {/* 2. Module Number */}
                    <div className="space-y-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                        2. Module No.
                      </label>
                      <select
                        value={newSlotModuleId}
                        onChange={(e) => handleBuilderModuleChange(parseInt(e.target.value, 10))}
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {getOfficialModules(selectedSubject).map((mod) => (
                          <option key={mod.moduleNumber} value={mod.moduleNumber}>
                            Module {mod.moduleNumber} — {mod.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* 3. Marks */}
                    <div className="space-y-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                        3. Marks
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={newSlotMarks}
                        onChange={(e) => setNewSlotMarks(parseInt(e.target.value, 10) || 5)}
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {/* 4. Question Level (Bloom's) */}
                    <div className="space-y-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                        4. Question Level
                      </label>
                      <select
                        value={newSlotBloom}
                        onChange={(e) => setNewSlotBloom(e.target.value as BloomsLevel)}
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="L1 - Remember">L1 - Remember</option>
                        <option value="L2 - Understand">L2 - Understand</option>
                        <option value="L3 - Apply">L3 - Apply</option>
                        <option value="L4 - Analyze">L4 - Analyze</option>
                        <option value="L5 - Evaluate">L5 - Evaluate</option>
                        <option value="L6 - Create">L6 - Create</option>
                      </select>
                    </div>

                    {/* 5. CO's */}
                    <div className="space-y-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                        5. CO&apos;s
                      </label>
                      <input
                        type="text"
                        list="blueprint-co-suggestions"
                        value={newSlotCo}
                        onChange={(e) => setNewSlotCo(e.target.value)}
                        placeholder="CO1"
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {/* 6. Question Topic */}
                    <div className="space-y-1 min-w-0">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                        6. Question Topic
                      </label>
                      <input
                        type="text"
                        list={`blueprint-topic-mod-${newSlotModuleId}`}
                        value={newSlotTopic}
                        onChange={(e) => setNewSlotTopic(e.target.value)}
                        placeholder="Select or type topic..."
                        className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Topic & CO Datalist Suggestions */}
                  <datalist id="blueprint-co-suggestions">
                    <option value="CO1" />
                    <option value="CO2" />
                    <option value="CO3" />
                    <option value="CO4" />
                    <option value="CO1, CO2" />
                  </datalist>
                  {getOfficialModules(selectedSubject).map((mod) => {
                    const mNum = mod.moduleNumber;
                    const modTopics = Array.from(
                      new Set([
                        ...(mod.officialTopics || []),
                        ...(analysisResult?.modules.find((m) => m.moduleNumber === mNum)?.coveredTopics.map((t) => t.name) || []),
                      ])
                    );
                    return (
                      <datalist key={mNum} id={`blueprint-topic-mod-${mNum}`}>
                        {modTopics.map((topicName, tIdx) => (
                          <option key={tIdx} value={topicName} />
                        ))}
                      </datalist>
                    );
                  })}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-indigo-950 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newSlotIsOr}
                        onChange={(e) => setNewSlotIsOr(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Mark as OR Alternative slot (even question pair)</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => handleAddGuidedSlot()}
                      className="w-full sm:w-auto px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Add Slot to Blueprint</span>
                    </button>
                  </div>
                </div>

                {/* Advanced Slots Table (Exact Sequence: Question No -> Module No -> Marks -> Question Level -> CO's -> Question Topic) */}
                {showAdvancedSlots && (
                  <div className="space-y-4 pt-3 border-t border-slate-200 animate-in fade-in duration-150">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h5 className="font-bold text-xs text-slate-800">
                        Blueprint Slots Specification (Question No. &rarr; Module &rarr; Marks &rarr; Level &rarr; CO&apos;s &rarr; Topic)
                      </h5>
                      <button
                        type="button"
                        onClick={handleAddSlot}
                        className="px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Quick Add Row</span>
                      </button>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-x-auto text-xs">
                      <table className="w-full text-left">
                        <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-2 px-3 whitespace-nowrap">Question No.</th>
                            <th className="py-2 px-3 whitespace-nowrap">Module No.</th>
                            <th className="py-2 px-3 whitespace-nowrap">Marks</th>
                            <th className="py-2 px-3 whitespace-nowrap">Question Level</th>
                            <th className="py-2 px-3 whitespace-nowrap">CO&apos;s</th>
                            <th className="py-2 px-3 whitespace-nowrap">Question Topic / Prompt</th>
                            <th className="py-2 px-3 whitespace-nowrap">Choice</th>
                            <th className="py-2 px-3 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {manualSlots.map((slot, idx) => (
                            <tr key={slot.id || idx} className="hover:bg-slate-50">
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  value={slot.questionNumber}
                                  onChange={(e) => handleUpdateSlot(idx, { questionNumber: e.target.value })}
                                  className="w-16 px-1.5 py-0.5 border border-slate-300 rounded font-bold text-indigo-700"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <select
                                  value={slot.moduleId}
                                  onChange={(e) => handleUpdateSlot(idx, { moduleId: parseInt(e.target.value, 10) })}
                                  className="px-1.5 py-0.5 border border-slate-300 rounded text-xs text-slate-800"
                                >
                                  {getOfficialModules(selectedSubject).map((mod) => (
                                    <option key={mod.moduleNumber} value={mod.moduleNumber}>
                                      Module {mod.moduleNumber}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={slot.marks}
                                  onChange={(e) => handleUpdateSlot(idx, { marks: parseInt(e.target.value, 10) || 5 })}
                                  className="w-14 px-1.5 py-0.5 border border-slate-300 rounded"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <select
                                  value={slot.bloomsLevel}
                                  onChange={(e) => handleUpdateSlot(idx, { bloomsLevel: e.target.value as BloomsLevel })}
                                  className="px-1.5 py-0.5 border border-slate-300 rounded text-xs text-slate-800"
                                >
                                  <option value="L1 - Remember">L1 - Remember</option>
                                  <option value="L2 - Understand">L2 - Understand</option>
                                  <option value="L3 - Apply">L3 - Apply</option>
                                  <option value="L4 - Analyze">L4 - Analyze</option>
                                  <option value="L5 - Evaluate">L5 - Evaluate</option>
                                  <option value="L6 - Create">L6 - Create</option>
                                </select>
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  list="blueprint-co-suggestions"
                                  value={slot.courseOutcome}
                                  onChange={(e) => handleUpdateSlot(idx, { courseOutcome: e.target.value })}
                                  className="w-20 px-1.5 py-0.5 border border-slate-300 rounded text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  list={`blueprint-topic-mod-${slot.moduleId}`}
                                  placeholder="e.g. Explain DFS algorithm with complexity"
                                  value={slot.requestedDescription || ''}
                                  onChange={(e) => handleUpdateSlot(idx, { requestedDescription: e.target.value })}
                                  className="w-56 px-2 py-0.5 border border-slate-300 rounded text-[11px] font-sans"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <label className="inline-flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={slot.isOrAlternative}
                                    onChange={(e) => handleUpdateSlot(idx, { isOrAlternative: e.target.checked })}
                                    className="text-amber-600 rounded"
                                  />
                                  <span className="text-[10px] text-slate-600">
                                    {slot.isOrAlternative ? 'OR' : 'Main'}
                                  </span>
                                </label>
                              </td>
                              <td className="py-1.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSlot(idx)}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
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
                )}
              </div>
            )}

            {/* TAB 2: TYPED BLUEPRINT EDITOR (CUSTOM INSTRUCTIONS) */}
            {blueprintTab === 'typed' && (
              <div className="space-y-4 animate-in fade-in duration-150">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50/70 border border-amber-200 p-3 rounded-lg text-xs">
                  <div>
                    <h4 className="font-bold text-amber-950 flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-amber-600" />
                      <span>Manually Typed Blueprint Specification</span>
                    </h4>
                    <p className="text-[11px] text-amber-900 mt-0.5">
                      Specify each line as: <code>1.A -&gt; Module 1 -&gt; 10 Marks -&gt; L2 - Understand -&gt; CO1 -&gt; Topic</code> (or legacy <code>1.A) Module 1 - 10 marks: Topic</code>).
                    </p>
                  </div>

                  <HorizontalScrollNav
                    ariaLabel="Typed blueprint quick presets"
                    className="w-full sm:w-auto max-w-full"
                    trackClassName="gap-2 py-0.5"
                  >
                    <span className="text-[11px] font-semibold text-amber-800 shrink-0 whitespace-nowrap">Quick Presets:</span>
                    {(isAdmin || isHod) && (
                      <button
                        type="button"
                        onClick={() => handleLoadBlueprintTemplate('CIE')}
                        className="shrink-0 whitespace-nowrap px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded font-semibold text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                      >
                        CIE 50M
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleLoadBlueprintTemplate('SEE')}
                        className="shrink-0 whitespace-nowrap px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded font-semibold text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                      >
                        SEE 100M
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleLoadBlueprintTemplate('CUSTOM')}
                      className="shrink-0 whitespace-nowrap px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded text-[11px] shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                    >
                      Mixed Custom (e.g. Mod 3 in 1.C)
                    </button>
                  </HorizontalScrollNav>
                </div>

                {blueprintSyncNotice && (
                  <div
                    className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                      blueprintSyncNotice.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {blueprintSyncNotice.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <span className="break-words min-w-0">{blueprintSyncNotice.message}</span>
                  </div>
                )}

                <div>
                  <textarea
                    rows={13}
                    value={rawBlueprintText}
                    onChange={(e) => setRawBlueprintText(e.target.value)}
                    placeholder={`1.A -> Module 1 -> 10 Marks -> L2 - Understand -> CO1 -> Explain DFS and BFS graph traversal algorithms with complexity\n1.B -> Module 1 -> 10 Marks -> L3 - Apply -> CO1 -> Dynamic programming matrix chain multiplication problem\n1.C -> Module 3 -> 5 Marks -> L2 - Understand -> CO3 -> Deadlock detection algorithms in distributed systems\nOR\n2.A -> Module 1 -> 10 Marks -> L3 - Apply -> CO1 -> 0/1 Knapsack problem using dynamic programming`}
                    className="w-full p-3 sm:p-4 font-mono text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-900 text-slate-100 leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-[11px] text-slate-500 font-mono break-words min-w-0">
                    Sequence syntax: <strong>Question No. -&gt; Module [Num] -&gt; [Marks] Marks -&gt; [Level L1-L6] -&gt; [CO] -&gt; [Question Topic]</strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyTypedBlueprint}
                    className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Apply Typed Blueprint to Pattern Structure</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: BLUEPRINT PDF REFERENCE */}
            {blueprintTab === 'pdf' && (
              <div className="space-y-4 animate-in fade-in duration-150 min-w-0">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-4 min-w-0">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="p-3 bg-rose-100 text-rose-700 rounded-lg shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-sm text-slate-900 break-words">
                          {blueprintPdfName}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5 break-words">
                          Official Institutional Question Paper Pattern & Schema (SJBIT Autonomous MCA Regulations)
                        </p>
                        <span className="inline-block mt-1 font-mono text-[10px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 break-words max-w-full">
                          {isAdmin
                            ? 'Format: SEE (100 Marks, 5 Parts with OR choices)'
                            : 'Format: CIE (50 Marks, 2 Modules with OR choices)'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setViewingBlueprintPdf(true)}
                        className="flex-1 sm:flex-none px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>View Blueprint PDF</span>
                      </button>
                      <a
                        href={blueprintPdfUrl}
                        download={blueprintPdfName}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 sm:flex-none px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-4 h-4 shrink-0" />
                        <span>Download</span>
                      </a>
                    </div>
                  </div>

                  {/* Upload Custom Blueprint PDF */}
                  <div className="pt-4 border-t border-slate-200 space-y-3 min-w-0">
                    <label className="block text-xs font-semibold text-slate-800">
                      Upload Custom Examination Blueprint / Question Pattern PDF:
                    </label>
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setBlueprintPdfName(file.name);
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setBlueprintPdfUrl(reader.result);
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                        className="w-full sm:w-auto max-w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                      />

                      <button
                        type="button"
                        onClick={() => {
                          setBlueprintPdfUrl('/assets/aistudio/2026-10-26_14-11-17_de33f215.pdf');
                          setBlueprintPdfName('SJBIT_Official_Exam_Paper_Pattern_SEE_CIE.pdf');
                        }}
                        className="text-[11px] text-indigo-600 hover:underline cursor-pointer text-left"
                      >
                        Reset to Official SJBIT Exam Reference
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs space-y-1.5 text-indigo-950">
                  <span className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Academic Accreditation Pattern Compliance</span>
                  </span>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    The PaperGen AI generation engine reads this official blueprint pattern along with the MCA syllabus document to format sub-questions, mark partitions (e.g. 10+10 or 10+10+5), and strict same-module OR internal choice pairing.
                  </p>
                </div>
              </div>
            )}

            {generateError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="break-words min-w-0">{generateError}</span>
              </div>
            )}

            {/* Paper Set Generation Mode Selector (Both Admin & HOD: Single Paper or Custom N-Set Batch) */}
            {(isAdmin || isHod) && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Examination Paper Set Generation Mode</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Generate a single paper or select how many paper sets (1–10) to generate for {selectedSubject?.code || 'this course'} in one click, each with its own solution key &amp; marking scheme.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setUseMultiSet(false)}
                      className={`px-3 py-1.5 rounded-md font-semibold border cursor-pointer transition-colors ${
                        !useMultiSet
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Single Paper
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseMultiSet(true)}
                      className={`px-3 py-1.5 rounded-md font-semibold border cursor-pointer transition-colors ${
                        useMultiSet
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Multiple Sets (Set A – Set {String.fromCharCode(64 + Math.min(10, Math.max(1, paperCount)))})
                    </button>
                  </div>
                </div>

                {useMultiSet && (
                  <div className="pt-3 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-800">Number of Papers to Generate:</span>
                      {[2, 3, 4, 5, 6].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setPaperCount(cnt)}
                          className={`px-2.5 py-1 rounded-md font-mono font-bold border cursor-pointer transition-colors ${
                            paperCount === cnt
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {cnt} Sets
                        </button>
                      ))}
                      <div className="flex items-center gap-1.5 ml-1">
                        <label htmlFor="multi-set-count" className="text-[11px] text-slate-600 font-medium">
                          Custom (1–10):
                        </label>
                        <input
                          id="multi-set-count"
                          type="number"
                          min={1}
                          max={10}
                          value={paperCount}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!Number.isNaN(val)) {
                              setPaperCount(Math.min(10, Math.max(1, val)));
                            }
                          }}
                          className="w-16 px-2 py-1 border border-slate-300 rounded-md bg-white font-mono font-bold text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={strictZeroOverlap}
                        onChange={(e) => setStrictZeroOverlap(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Strict zero-overlap only across sets (fails if bank pool runs out)</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Step Navigation Toolbar */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-4 border-t border-slate-200">
              <button
                onClick={() => setCurrentStep(2)}
                className="w-full sm:w-auto px-4 py-2 border border-slate-300 text-xs text-slate-600 rounded-md hover:bg-slate-50 text-center cursor-pointer"
              >
                Back to Syllabus
              </button>

              <button
                onClick={(isAdmin || isHod) && useMultiSet ? handleGenerateMultiSets : handleGeneratePaper}
                disabled={isGenerating}
                className="w-full sm:w-auto px-5 sm:px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-md shadow-md transition-all flex items-center justify-center gap-2 text-center cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                    <span>
                      {(isAdmin || isHod) && useMultiSet
                        ? `Generating ${paperCount} Paper Set(s)...`
                        : 'Building Paper from Question Bank...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      {(isAdmin || isHod) && useMultiSet
                        ? `Generate ${paperCount} ${
                            paperCategory === 'SEE_MAIN'
                              ? 'SEE Main'
                              : paperCategory === 'SEE_MODEL'
                              ? 'SEE Model'
                              : detectedCieInfo.displayLabel
                          } Paper Sets`
                        : paperCategory === 'SEE_MAIN'
                        ? 'Generate Confidential SEE Main Paper'
                        : paperCategory === 'SEE_MODEL'
                        ? 'Generate SEE Model Paper'
                        : `Generate ${detectedCieInfo.displayLabel} Question Paper`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: ACADEMIC VERIFICATION & PAPER REVIEW */}
      {currentStep === 4 && generatedPaper && (
        <div className="space-y-6 w-full min-w-0">
          {/* Multi-Set Switcher when multiple sets are generated */}
          {generatedSets.length > 1 && (
            <div className="bg-white border border-indigo-200 rounded-lg p-3.5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs min-w-0">
                  <span className="font-bold text-indigo-950">
                    {generatedSets.length}-Set Examination Batch Ready
                  </span>
                  <span className="text-slate-600 ml-2">
                    Switch between sets to inspect questions and valuation schemes, or save all {generatedSets.length} sets together.
                  </span>
                  {multiSetRotatedNotice && (
                    <div className="text-[11px] text-amber-800 mt-1">
                      Note: Sets beyond unique bank pool rotated least-used module questions (zero duplicates inside any individual set).
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isSavingAllSets}
                  onClick={() => {
                    if (isAdmin) {
                      setBatchSaveError('');
                      setShowBatchSaveModal(true);
                    } else {
                      handleSaveAllGeneratedSets();
                    }
                  }}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-md text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Save className="w-3.5 h-3.5 shrink-0" />
                  <span>{isSavingAllSets ? 'Saving Sets...' : `Save All ${generatedSets.length} Sets`}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {generatedSets.map((setPaper, idx) => (
                  <button
                    key={setPaper.id}
                    type="button"
                    onClick={() => {
                      setActiveSetIndex(idx);
                      setGeneratedPaper(setPaper);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono font-bold border transition-colors cursor-pointer ${
                      activeSetIndex === idx
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {setPaper.paperSet || `Set ${idx + 1}`} · {setPaper.paperCode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {hodWorkflowMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{hodWorkflowMsg}</span>
            </div>
          )}

          {/* Validation Report Banner */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 shadow-xs space-y-3 w-full min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold">
                  Step 4 of 5 · Academic Verification {generatedPaper.paperSet ? `· ${generatedPaper.paperSet}` : ''}
                </span>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
                  <span>Deterministic Validation Report</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded font-mono font-bold shrink-0 ${
                      generatedPaper.validationReport.isValid
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    Score: {generatedPaper.validationReport.score}%
                  </span>
                  {generatedPaper.workflowStatus && (
                    <span className="text-[11px] px-2 py-0.5 rounded font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {generatedPaper.workflowStatus.replace(/_/g, ' ')}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 break-words">
                  {generatedPaper.validationReport.overallSummary}
                </p>
              </div>

              <HorizontalScrollNav
                ariaLabel="Validation and review actions"
                className="w-full lg:w-auto max-w-full"
                trackClassName="gap-2 py-0.5"
              >
                <button
                  type="button"
                  onClick={(isAdmin || isHod) && useMultiSet ? handleGenerateMultiSets : handleGeneratePaper}
                  disabled={isGenerating}
                  className="shrink-0 whitespace-nowrap px-3 py-1.5 border border-slate-300 text-xs font-medium text-slate-700 rounded-md hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isGenerating ? 'animate-spin' : ''}`} />
                  <span>Regenerate Fresh Paper</span>
                </button>

                {!generatedPaper.confidentialLocked && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPrintRequest(null);
                        setPrintMode('scheme');
                        setCurrentStep(5);
                      }}
                      className="shrink-0 whitespace-nowrap px-4 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                    >
                      <ListChecks className="w-4 h-4 shrink-0" />
                      <span>View Scheme &amp; Solutions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPrintMode('scheme');
                        setAutoPrintRequest('scheme');
                        setCurrentStep(5);
                      }}
                      className="shrink-0 whitespace-nowrap px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                    >
                      <Printer className="w-4 h-4 shrink-0" />
                      <span>Print Scheme &amp; Solutions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAutoPrintRequest(null);
                        setPrintMode('paper');
                        setCurrentStep(5);
                      }}
                      className="shrink-0 whitespace-nowrap px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset"
                    >
                      <FileText className="w-4 h-4 shrink-0" />
                      <span>Question Paper &amp; Print</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </>
                )}
              </HorizontalScrollNav>
            </div>

            {generatedPaper.confidentialLocked && (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-lg space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-rose-950">
                      Paper Locked in Paper Collection — Passcode Verification Required
                    </div>
                    <p className="text-rose-800 mt-0.5">
                      {generatedPaper.paperCode} is saved in Admin Paper Collection. Enter the passcode you set for this paper to view, print, or export.
                    </p>
                  </div>
                </div>
                {seeVerifyError && (
                  <div className="p-2.5 bg-white border border-rose-300 rounded text-rose-800 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{seeVerifyError}</span>
                  </div>
                )}
                <form onSubmit={handleUnlockSeeMainInWorkflow} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      value={seeVerifyCode}
                      onChange={(e) => setSeeVerifyCode(e.target.value)}
                      placeholder="Enter confidential paper passcode..."
                      className="w-full pl-9 pr-3 py-2 border border-rose-300 bg-white rounded-md font-mono text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isVerifyingSeeCode}
                    className="px-4 py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold rounded-md cursor-pointer shrink-0"
                  >
                    {isVerifyingSeeCode ? 'Verifying...' : 'Verify Passcode & View Paper'}
                  </button>
                </form>
              </div>
            )}

            {/* 12-Point Academic Validation Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 pt-2 text-xs">
              {generatedPaper.validationReport.checks.map((chk) => (
                <div
                  key={chk.code}
                  className={`p-2.5 rounded border min-w-0 ${
                    chk.passed
                      ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="break-words">{chk.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 break-words">
                    {chk.message}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Post-Generation 4-Level Paper Difficulty Analysis */}
          {!generatedPaper.confidentialLocked && (
            <PaperDifficultyAnalysisCard
              analysis={
                generatedPaper.difficultyAnalysis ||
                computePaperDifficultyAnalysis(generatedPaper.orPairs)
              }
            />
          )}

          {/* Institutional Official Logo & College Header at Top of Every Generated Paper */}
          <InstitutionalPaperBanner
            subjectCode={generatedPaper.subjectCode}
            subjectName={generatedPaper.subjectName}
            examType={generatedPaper.examType}
            academicYear={generatedPaper.academicYear}
            semester={generatedPaper.semester}
            durationMinutes={generatedPaper.durationMinutes}
            maximumMarks={generatedPaper.maximumMarks}
            paperCode={generatedPaper.paperCode}
            subtitle={
              generatedPaper.examType === 'CIE'
                ? `${getPaperCieInfo(generatedPaper).officialTitle}${generatedPaper.paperSet ? ` — ${generatedPaper.paperSet.toUpperCase()}` : ''}`
                : undefined
            }
          />

          {/* Question Paper Review and In-Place Swapping */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 shadow-xs space-y-6 w-full min-w-0">
            <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-base font-bold text-slate-900">
                  Interactive Paper Review & Valuation Scheme Breakdown
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inspect questions, view model answers and step-wise marking schemes, or swap questions from the bank.
                </p>
              </div>
              {!generatedPaper.confidentialLocked && (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPrintRequest(null);
                      setPrintMode('scheme');
                      setCurrentStep(5);
                    }}
                    className="flex-1 sm:flex-initial px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs rounded-md shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ListChecks className="w-3.5 h-3.5 shrink-0" />
                    <span>Scheme &amp; Solutions</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintMode('scheme');
                      setAutoPrintRequest('scheme');
                      setCurrentStep(5);
                    }}
                    className="flex-1 sm:flex-initial px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-md shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print Scheme &amp; Solutions</span>
                  </button>
                </div>
              )}
            </div>

            {generatedPaper.orPairs.map((pair) => (
              <div
                key={pair.pairIndex}
                className="p-3 sm:p-4 bg-slate-50/70 border border-slate-200 rounded-lg space-y-4 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 font-mono break-words min-w-0">
                    Module {pair.moduleId}: {pair.moduleTitle}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    Pair {pair.pairIndex} of {generatedPaper.orPairs.length}
                  </span>
                </div>

                {/* Question A */}
                <div className="bg-white p-3 sm:p-3.5 border border-slate-200 rounded-md space-y-2.5 min-w-0">
                  <div className="font-bold text-xs text-slate-900 flex items-center justify-between">
                    <span>Question {pair.questionA.questionNumber} ({pair.questionA.totalMarks} Marks):</span>
                  </div>
                  {pair.questionA.subQuestions.map((s, sIdx) => {
                    const solKey = `${pair.pairIndex}-A-${sIdx}`;
                    const isExpanded = !!expandedSolutions[solKey];
                    return (
                      <div key={sIdx} className="p-2.5 sm:p-3 bg-slate-50 rounded border border-slate-200 text-xs space-y-2.5 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 min-w-0">
                          <div className="font-medium text-slate-900 flex-1 min-w-0 break-words leading-relaxed">
                            <strong className="font-mono mr-1">({s.subNumber})</strong> {s.text}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => toggleSolution(solKey)}
                              className="flex-1 sm:flex-none px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ListChecks className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{isExpanded ? 'Hide Scheme' : 'View Scheme & Solution'}</span>
                              {isExpanded ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
                            </button>
                            <button
                              onClick={() => handleRegenerateQuestion(pair.pairIndex, 'questionA', sIdx)}
                              className="flex-1 sm:flex-none px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[11px] font-medium transition-colors cursor-pointer text-center"
                              title="Swap with alternative from Question Bank"
                            >
                              Swap Alternative
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1 break-words">
                          <span>CO: <strong>{s.courseOutcome}</strong></span>
                          <span>RBT: <strong>{s.bloomsLevel.split('-')[0].trim()}</strong></span>
                          <span>Marks: <strong>{s.marks}</strong></span>
                          <span className="text-slate-400 hidden sm:inline">·</span>
                          <span className="break-words">Topic: {s.topic}</span>
                        </div>

                        {/* Collapsible Model Answer & Scheme Breakdown */}
                        {isExpanded && (
                          <div className="mt-2 p-3 bg-white border border-emerald-200 rounded-md space-y-2 text-xs min-w-0">
                            <div className="font-bold text-emerald-950 flex items-center gap-1.5 text-[11px]">
                              <ListChecks className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Step-wise Marking Breakdown ({s.marks} Marks total):</span>
                            </div>
                            <div className="grid grid-cols-1 gap-1.5 text-[11px] bg-emerald-50/50 p-2.5 rounded border border-emerald-100">
                              {generateMarkingScheme(s.marks, s.text, s.topic).map((st, stIdx) => (
                                <div key={stIdx} className="flex flex-wrap items-start gap-1.5 break-words">
                                  <span className="font-mono font-bold text-emerald-800 shrink-0">[{st.marks}M]</span>
                                  <span className="font-semibold text-slate-800">{st.component}:</span>
                                  <span className="text-slate-600 break-words min-w-0">{st.criteria}</span>
                                </div>
                              ))}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-[11px] text-slate-800 block mb-1">Model Answer / Solution Key:</span>
                              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-800 whitespace-pre-wrap break-words leading-relaxed max-h-48 overflow-y-auto">
                                {s.solution || 'No model solution recorded for this question.'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* OR divider */}
                <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-500 font-mono">
                  — OR (Same Module Alternative) —
                </div>

                {/* Question B */}
                <div className="bg-white p-3 sm:p-3.5 border border-slate-200 rounded-md space-y-2.5 min-w-0">
                  <div className="font-bold text-xs text-slate-900 flex items-center justify-between">
                    <span>Question {pair.questionB.questionNumber} ({pair.questionB.totalMarks} Marks):</span>
                  </div>
                  {pair.questionB.subQuestions.map((s, sIdx) => {
                    const solKey = `${pair.pairIndex}-B-${sIdx}`;
                    const isExpanded = !!expandedSolutions[solKey];
                    return (
                      <div key={sIdx} className="p-2.5 sm:p-3 bg-slate-50 rounded border border-slate-200 text-xs space-y-2.5 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 min-w-0">
                          <div className="font-medium text-slate-900 flex-1 min-w-0 break-words leading-relaxed">
                            <strong className="font-mono mr-1">({s.subNumber})</strong> {s.text}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => toggleSolution(solKey)}
                              className="flex-1 sm:flex-none px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ListChecks className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{isExpanded ? 'Hide Scheme' : 'View Scheme & Solution'}</span>
                              {isExpanded ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
                            </button>
                            <button
                              onClick={() => handleRegenerateQuestion(pair.pairIndex, 'questionB', sIdx)}
                              className="flex-1 sm:flex-none px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[11px] font-medium transition-colors cursor-pointer text-center"
                              title="Swap with alternative from Question Bank"
                            >
                              Swap Alternative
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1 break-words">
                          <span>CO: <strong>{s.courseOutcome}</strong></span>
                          <span>RBT: <strong>{s.bloomsLevel.split('-')[0].trim()}</strong></span>
                          <span>Marks: <strong>{s.marks}</strong></span>
                          <span className="text-slate-400 hidden sm:inline">·</span>
                          <span className="break-words">Topic: {s.topic}</span>
                        </div>

                        {/* Collapsible Model Answer & Scheme Breakdown */}
                        {isExpanded && (
                          <div className="mt-2 p-3 bg-white border border-emerald-200 rounded-md space-y-2 text-xs min-w-0">
                            <div className="font-bold text-emerald-950 flex items-center gap-1.5 text-[11px]">
                              <ListChecks className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Step-wise Marking Breakdown ({s.marks} Marks total):</span>
                            </div>
                            <div className="grid grid-cols-1 gap-1.5 text-[11px] bg-emerald-50/50 p-2.5 rounded border border-emerald-100">
                              {generateMarkingScheme(s.marks, s.text, s.topic).map((st, stIdx) => (
                                <div key={stIdx} className="flex flex-wrap items-start gap-1.5 break-words">
                                  <span className="font-mono font-bold text-emerald-800 shrink-0">[{st.marks}M]</span>
                                  <span className="font-semibold text-slate-800">{st.component}:</span>
                                  <span className="text-slate-600 break-words min-w-0">{st.criteria}</span>
                                </div>
                              ))}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-[11px] text-slate-800 block mb-1">Model Answer / Solution Key:</span>
                              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-800 whitespace-pre-wrap break-words leading-relaxed max-h-48 overflow-y-auto">
                                {s.solution || 'No model solution recorded for this question.'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 5: OFFICIAL PRINT / PDF EXPORT */}
      {currentStep === 5 && generatedPaper && (
        <OfficialPaperPrintView
          paper={generatedPaper}
          onBack={() => {
            setAutoPrintRequest(null);
            setCurrentStep(4);
          }}
          onApprove={handleApprovePaper}
          initialMode={printMode}
          autoPrintMode={autoPrintRequest}
          onAutoPrintConsumed={() => setAutoPrintRequest(null)}
          currentUserRole={currentUser.role}
          onPaperUnlocked={(unlocked) => {
            setGeneratedPaper(unlocked);
            setGeneratedSets((prev) => prev.map((p) => (p.id === unlocked.id ? unlocked : p)));
          }}
        />
      )}

      {/* Blueprint PDF In-App Preview Modal */}
      <PdfPreviewModal
        isOpen={viewingBlueprintPdf}
        url={blueprintPdfUrl}
        title={blueprintPdfName}
        subtitle="SJBIT MCA Examination Pattern Schema"
        onClose={() => setViewingBlueprintPdf(false)}
      />

      {/* Pop-Up Alert Modal when Question Bank Questions Are Missing */}
      {missingBankAlert && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="missing-qb-alert-title"
          className="no-print fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-rose-200 overflow-hidden">
            <div className="bg-rose-700 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 text-amber-200 shrink-0" />
                <h3 id="missing-qb-alert-title" className="font-bold text-sm sm:text-base truncate">
                  {missingBankAlert.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMissingBankAlert(null)}
                className="text-rose-100 hover:text-white cursor-pointer shrink-0"
                aria-label="Close alert"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {(missingBankAlert.subjectCode || missingBankAlert.assignedFacultyName) && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg space-y-1.5 text-amber-950">
                  {missingBankAlert.subjectCode && (
                    <div className="font-bold text-sm">
                      {missingBankAlert.subjectCode} — {missingBankAlert.subjectName}
                      {missingBankAlert.failedSet ? ` (${missingBankAlert.failedSet})` : ''}
                    </div>
                  )}
                  <div className="flex items-center gap-2 font-semibold text-amber-900">
                    <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Assigned Subject Teacher:{' '}
                      <strong className="underline">{missingBankAlert.assignedFacultyName || 'Subject Teacher'}</strong>
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-900 leading-relaxed pt-0.5">
                    Please inform the subject teacher to add more approved questions to the Question Bank for the modules below.
                  </p>
                </div>
              )}

              <p className="text-slate-700 leading-relaxed font-medium">
                {missingBankAlert.message}
              </p>

              {missingBankAlert.moduleSummary && missingBankAlert.moduleSummary.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-slate-100 px-3 py-2 font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                    Missing Module Questions Summary
                  </div>
                  <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto">
                    {missingBankAlert.moduleSummary.map((m) => (
                      <div key={m.moduleId} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900">Module {m.moduleId}:</span>{' '}
                          <span className="text-slate-600">{m.moduleTitle}</span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 shrink-0">
                          Have {m.availableCount} / Need {m.requiredCount} (+{m.shortfall} more)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {missingBankAlert.missingSlots && missingBankAlert.missingSlots.length > 0 && (
                <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <span className="font-semibold text-slate-800 block mb-1">Missing Blueprint Slots:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {missingBankAlert.missingSlots.map((ms, i) => (
                      <span
                        key={`${ms.slotNumber}-${i}`}
                        className="px-2 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px] text-slate-800"
                      >
                        Q{ms.slotNumber} · Mod {ms.moduleId} ({ms.marks}M)
                        {ms.requestedDescription ? ` · "${ms.requestedDescription}"` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-slate-500">
                  Strict Question Bank Mode · AI synthesis disabled
                </span>
                <button
                  type="button"
                  onClick={() => setMissingBankAlert(null)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  OK, Inform Subject Teacher
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Admin Batch Passcode Modal for Saving All N Sets */}
      {showBatchSaveModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                <h4 className="font-bold text-sm">
                  Save &amp; Seal {generatedSets.length} Paper Sets
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowBatchSaveModal(false);
                  setBatchSaveError('');
                }}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveAllGeneratedSets(batchSavePasscode);
              }}
              className="p-5 space-y-4 text-xs"
            >
              <p className="text-slate-600 leading-relaxed">
                Set a confidential passcode (min 6 characters) to lock and store all{' '}
                <strong>{generatedSets.length} generated sets</strong> inside Admin Paper Collection.
              </p>
              {batchSaveError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{batchSaveError}</span>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Confidential Passcode *
                </label>
                <input
                  type="password"
                  value={batchSavePasscode}
                  onChange={(e) => setBatchSavePasscode(e.target.value)}
                  placeholder="Minimum 6 characters..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                  minLength={6}
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBatchSaveModal(false)}
                  className="px-3.5 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAllSets}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-md font-bold cursor-pointer"
                >
                  {isSavingAllSets ? 'Saving...' : `Lock & Save ${generatedSets.length} Sets`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
