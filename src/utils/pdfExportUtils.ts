/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import { GeneratedQuestionPaper } from '../types/index.ts';
import { generateMarkingScheme } from './schemeUtils.ts';
import { getPaperCieInfo } from './cieUtils.ts';

function sanitizePdfText(input?: string | number | null): string {
  if (input === undefined || input === null) return '';
  return String(input)
    .replace(/\u2022/g, '*')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, '|')
    .replace(/\u00AE/g, '(R)')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u2192/g, '->')
    .replace(/[^\x20-\x7E\n\t]/g, ' ');
}

function addPageHeader(doc: jsPDF, subtitle: string, paper: GeneratedQuestionPaper): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(90, 90, 90);
  doc.text('|| JAI SRI GURUDEV ||', pageWidth / 2, y, { align: 'center' });
  y += 4;
  doc.text('Sri Adichunchanagiri Shikshana Trust (R)', pageWidth / 2, y, { align: 'center' });
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(217, 83, 30);
  doc.text('SJB INSTITUTE OF TECHNOLOGY', pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFontSize(8);
  doc.setTextColor(70, 70, 70);
  doc.text('AN AUTONOMOUS INSTITUTE | AFFILIATED TO VTU, BELAGAVI', pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFontSize(9.5);
  doc.setTextColor(20, 20, 20);
  doc.text('DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)', pageWidth / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFontSize(10.5);
  doc.text(sanitizePdfText(subtitle), pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 60);
  const metaLine = `Academic Year: ${sanitizePdfText(paper.academicYear)} | Semester: ${paper.semester}${
    paper.paperSet ? ` | ${sanitizePdfText(paper.paperSet)}` : ''
  }`;
  doc.text(metaLine, pageWidth / 2, y, { align: 'center' });
  y += 3.5;

  doc.setDrawColor(30, 30, 30);
  doc.setLineWidth(0.5);
  doc.line(14, y, pageWidth - 14, y);
  return y + 5;
}

function addPageFooters(doc: jsPDF, paper: GeneratedQuestionPaper, docLabel: string) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
    doc.text(
      sanitizePdfText(`${paper.subjectCode} | ${paper.paperCode} | ${docLabel}`),
      14,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }
}

function renderQuestionPaperSection(doc: jsPDF, paper: GeneratedQuestionPaper) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;

  const cieInfo = paper.examType === 'CIE' ? getPaperCieInfo(paper) : null;
  const examHeading =
    paper.examType === 'CIE'
      ? `${cieInfo?.officialTitle || 'CONTINUOUS INTERNAL EVALUATION (CIE) EXAMINATION'}${
          paper.paperSet ? ` - ${paper.paperSet.toUpperCase()}` : ''
        }`
      : `SEMESTER END EXAMINATION (SEE)${paper.paperSet ? ` - ${paper.paperSet.toUpperCase()}` : ''}`;

  let y = addPageHeader(doc, examHeading, paper);

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = 16;
    }
  };

  // USN boxes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 20, 20);
  const boxSize = 5.2;
  const totalBoxWidth = 10 * boxSize;
  const boxStartX = pageWidth - marginX - totalBoxWidth;
  doc.text('USN:', boxStartX - 10, y + 3.8);
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.3);
  for (let i = 0; i < 10; i++) {
    doc.rect(boxStartX + i * boxSize, y, boxSize, boxSize);
  }
  y += 9;

  // Course Meta Box
  doc.setFillColor(248, 250, 252);
  doc.rect(marginX, y, contentWidth, 14, 'FD');
  doc.line(marginX, y + 7, pageWidth - marginX, y + 7);
  doc.line(marginX + contentWidth * 0.62, y, marginX + contentWidth * 0.62, y + 7);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(sanitizePdfText(`Course Title: ${paper.subjectName}`), marginX + 2.5, y + 4.8);
  doc.text(sanitizePdfText(`Course Code: ${paper.subjectCode}`), marginX + contentWidth * 0.62 + 2.5, y + 4.8);

  doc.setFont('helvetica', 'normal');
  const examDisplay = cieInfo ? `${cieInfo.displayLabel} (${cieInfo.moduleRangeLabel})` : paper.examType;
  doc.text(
    sanitizePdfText(
      `Duration: ${paper.durationMinutes} Minutes  |  Max Marks: ${paper.maximumMarks}  |  Exam: ${examDisplay}  |  Code: ${paper.paperCode}`
    ),
    marginX + 2.5,
    y + 11.8
  );
  y += 18;

  // Instructions
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('INSTRUCTIONS TO CANDIDATES:', marginX, y);
  y += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const instructions = Array.isArray(paper.instructions) ? paper.instructions : [];
  for (const ins of instructions) {
    const lines = doc.splitTextToSize(`* ${sanitizePdfText(ins)}`, contentWidth - 4);
    ensureSpace(lines.length * 3.8 + 2);
    doc.text(lines, marginX + 2, y);
    y += lines.length * 3.8 + 1;
  }
  y += 3;

  // Table Columns: Q.No | Question | CO | RBT | Marks
  const colQNo = 13;
  const colCo = 14;
  const colRbt = 14;
  const colMarks = 15;
  const colText = contentWidth - colQNo - colCo - colRbt - colMarks;

  const drawTableHeader = () => {
    ensureSpace(8);
    doc.setFillColor(235, 240, 246);
    doc.setDrawColor(30, 30, 30);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentWidth, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);

    let cx = marginX;
    doc.text('Q.No', cx + colQNo / 2, y + 4.7, { align: 'center' });
    cx += colQNo;
    doc.line(cx, y, cx, y + 7);
    doc.text('Examination Questions', cx + 3, y + 4.7);
    cx += colText;
    doc.line(cx, y, cx, y + 7);
    doc.text('CO', cx + colCo / 2, y + 4.7, { align: 'center' });
    cx += colCo;
    doc.line(cx, y, cx, y + 7);
    doc.text('RBT', cx + colRbt / 2, y + 4.7, { align: 'center' });
    cx += colRbt;
    doc.line(cx, y, cx, y + 7);
    doc.text('Marks', cx + colMarks / 2, y + 4.7, { align: 'center' });
    y += 7;
  };

  drawTableHeader();

  for (const pair of paper.orPairs || []) {
    // Module Banner Row
    ensureSpace(16);
    doc.setFillColor(226, 232, 240);
    doc.rect(marginX, y, contentWidth, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      sanitizePdfText(`MODULE ${pair.moduleId} - ${pair.moduleTitle.toUpperCase()}`),
      pageWidth / 2,
      y + 4.4,
      { align: 'center' }
    );
    y += 6.5;

    const drawQuestionBranch = (q: typeof pair.questionA) => {
      q.subQuestions.forEach((sub, sIdx) => {
        const qStr = sanitizePdfText(`(${sub.subNumber}) ${sub.text}`);
        const textLines = doc.splitTextToSize(qStr, colText - 5);
        const rowH = Math.max(7.5, textLines.length * 4.1 + 3.5);
        if (y + rowH > bottomLimit) {
          doc.addPage();
          y = 16;
          drawTableHeader();
        }
        doc.setDrawColor(140, 140, 140);
        doc.setLineWidth(0.2);
        doc.rect(marginX, y, contentWidth, rowH);

        let cx = marginX;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        if (sIdx === 0) {
          doc.text(String(q.questionNumber), cx + colQNo / 2, y + 4.8, { align: 'center' });
        }
        cx += colQNo;
        doc.line(cx, y, cx, y + rowH);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(textLines, cx + 2.5, y + 4.6);
        cx += colText;
        doc.line(cx, y, cx, y + rowH);

        doc.setFontSize(8);
        doc.text(sanitizePdfText(sub.courseOutcome), cx + colCo / 2, y + 4.8, { align: 'center' });
        cx += colCo;
        doc.line(cx, y, cx, y + rowH);

        doc.text(sanitizePdfText(sub.bloomsLevel.split('-')[0].trim()), cx + colRbt / 2, y + 4.8, {
          align: 'center',
        });
        cx += colRbt;
        doc.line(cx, y, cx, y + rowH);

        doc.setFont('helvetica', 'bold');
        doc.text(`[${sub.marks}]`, cx + colMarks / 2, y + 4.8, { align: 'center' });
        y += rowH;
      });
    };

    drawQuestionBranch(pair.questionA);

    // OR Divider Row
    ensureSpace(7);
    doc.setFillColor(245, 245, 245);
    doc.setDrawColor(100, 100, 100);
    doc.rect(marginX, y, contentWidth, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('-- OR --', pageWidth / 2, y + 4.2, { align: 'center' });
    y += 6;

    drawQuestionBranch(pair.questionB);
  }

  // Signature Footer
  ensureSpace(22);
  y += 10;
  doc.setDrawColor(100, 100, 100);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(sanitizePdfText(paper.generatedByName || 'Controller of Examinations'), marginX + 35, y, {
    align: 'center',
  });
  doc.text(sanitizePdfText(paper.approvedByHodName || 'Dr. Puttaraju'), pageWidth - marginX - 35, y, {
    align: 'center',
  });
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(90, 90, 90);
  doc.text('Paper Setter / Authority', marginX + 35, y, { align: 'center' });
  doc.text(
    paper.examType === 'SEE' ? 'Controller of Examinations / Admin' : 'Head of Department (MCA)',
    pageWidth - marginX - 35,
    y,
    { align: 'center' }
  );
}

function renderSchemeAndSolutionsSection(doc: jsPDF, paper: GeneratedQuestionPaper) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;

  let y = addPageHeader(doc, 'SCHEME OF VALUATION & MODEL SOLUTIONS', paper);

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = 16;
    }
  };

  // Meta Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(30, 30, 30);
  doc.rect(marginX, y, contentWidth, 13, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    sanitizePdfText(`Course: ${paper.subjectCode} - ${paper.subjectName}`),
    marginX + 2.5,
    y + 4.8
  );
  doc.setFont('helvetica', 'normal');
  const schemeExamInfo = paper.examType === 'CIE' ? getPaperCieInfo(paper) : null;
  const schemeExamLabel = schemeExamInfo
    ? `${schemeExamInfo.displayLabel} (${schemeExamInfo.moduleRangeLabel})`
    : paper.examType;
  doc.text(
    sanitizePdfText(
      `Exam: ${schemeExamLabel} | Max Marks: ${paper.maximumMarks} | Duration: ${paper.durationMinutes} Mins | Paper Code: ${paper.paperCode}`
    ),
    marginX + 2.5,
    y + 10.2
  );
  y += 17;

  // Evaluator Guidelines
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('GENERAL GUIDELINES FOR EVALUATORS:', marginX, y);
  y += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const norms = [
    '1. Marks must be awarded strictly according to the step-by-step valuation breakdown below.',
    '2. Award full credit for alternative mathematically or algorithmically sound approaches.',
    '3. Partial marks must be awarded for correct intermediate formulations, algorithms, or labeled diagrams.',
  ];
  for (const n of norms) {
    doc.text(n, marginX + 2, y);
    y += 4;
  }
  y += 3;

  const lookupSchemeEntry = (qNum: number, subNum: string) =>
    (paper.schemeOfValuation || []).find(
      (entry) => entry.questionNumber === qNum && entry.subNumber === subNum
    );

  for (const pair of paper.orPairs || []) {
    ensureSpace(14);
    doc.setFillColor(224, 231, 255);
    doc.setDrawColor(67, 56, 202);
    doc.rect(marginX, y, contentWidth, 6.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 27, 75);
    doc.text(
      sanitizePdfText(`MODULE ${pair.moduleId}: ${pair.moduleTitle.toUpperCase()}`),
      marginX + 3,
      y + 4.6
    );
    y += 9;

    const renderBranchSolutions = (q: typeof pair.questionA, isOrBranch: boolean) => {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(
        sanitizePdfText(
          `QUESTION ${q.questionNumber}${isOrBranch ? ' (OR ALTERNATIVE)' : ''} (${q.totalMarks} Marks)`
        ),
        marginX,
        y
      );
      y += 5;

      for (const sub of q.subQuestions) {
        const storedScheme = lookupSchemeEntry(q.questionNumber, sub.subNumber);
        const markingSteps =
          storedScheme && Array.isArray(storedScheme.markingScheme) && storedScheme.markingScheme.length > 0
            ? storedScheme.markingScheme.map((m, idx) => ({
                stepNumber: idx + 1,
                text: m.criterion,
                marks: m.marks,
              }))
            : generateMarkingScheme(sub.marks, sub.text, sub.topic).map((st) => ({
                stepNumber: st.stepNumber,
                text: `${st.component}: ${st.criteria}`,
                marks: st.marks,
              }));

        const qLines = doc.splitTextToSize(
          sanitizePdfText(`(${sub.subNumber}) ${sub.text} [${sub.marks}M | ${sub.courseOutcome} | ${sub.bloomsLevel.split('-')[0].trim()}]`),
          contentWidth - 4
        );
        ensureSpace(qLines.length * 4 + 12);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(qLines, marginX + 2, y);
        y += qLines.length * 4 + 2;

        // Step-wise marking scheme
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(146, 64, 14);
        doc.text('Step-wise Valuation Scheme:', marginX + 4, y);
        y += 3.8;

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50, 50, 50);
        for (const st of markingSteps) {
          const stLines = doc.splitTextToSize(
            sanitizePdfText(`* Step ${st.stepNumber} [${st.marks}M] - ${st.text}`),
            contentWidth - 10
          );
          ensureSpace(stLines.length * 3.7 + 1);
          doc.text(stLines, marginX + 6, y);
          y += stLines.length * 3.7 + 1;
        }
        y += 1.5;

        // Model solution
        ensureSpace(8);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(30, 58, 138);
        doc.text('Model Solution / Answer Key:', marginX + 4, y);
        y += 4;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        const solText = sanitizePdfText(
          storedScheme?.modelSolution || sub.solution || 'Refer to official course module material.'
        );
        const solLines = doc.splitTextToSize(solText, contentWidth - 10);
        for (const line of solLines) {
          ensureSpace(4.2);
          doc.text(line, marginX + 6, y);
          y += 3.8;
        }
        y += 4;
      }
    };

    renderBranchSolutions(pair.questionA, false);
    y += 1;
    renderBranchSolutions(pair.questionB, true);
    y += 3;
  }
}

export function exportQuestionPaperPdf(paper: GeneratedQuestionPaper): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderQuestionPaperSection(doc, paper);
  addPageFooters(doc, paper, 'Question Paper');
  doc.save(`${sanitizePdfText(paper.subjectCode)}_${sanitizePdfText(paper.paperCode)}_Question_Paper.pdf`);
}

export function exportSchemeAndSolutionsPdf(paper: GeneratedQuestionPaper): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderSchemeAndSolutionsSection(doc, paper);
  addPageFooters(doc, paper, 'Scheme of Valuation & Model Solutions');
  doc.save(`${sanitizePdfText(paper.subjectCode)}_${sanitizePdfText(paper.paperCode)}_Scheme_and_Solutions.pdf`);
}

export function exportCompleteDossierPdf(paper: GeneratedQuestionPaper): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderQuestionPaperSection(doc, paper);
  doc.addPage();
  renderSchemeAndSolutionsSection(doc, paper);
  addPageFooters(doc, paper, 'Complete Examination Dossier');
  doc.save(`${sanitizePdfText(paper.subjectCode)}_${sanitizePdfText(paper.paperCode)}_Complete_Dossier.pdf`);
}
