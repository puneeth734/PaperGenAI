/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface InstitutionalPaperBannerProps {
  subjectCode: string;
  subjectName: string;
  examType: string;
  academicYear: string;
  semester: number | string;
  durationMinutes?: number;
  maximumMarks?: number;
  paperCode?: string;
  subtitle?: string;
}

export const InstitutionalPaperBanner: React.FC<InstitutionalPaperBannerProps> = ({
  subjectCode,
  subjectName,
  examType,
  academicYear,
  semester,
  durationMinutes,
  maximumMarks,
  paperCode,
  subtitle,
}) => {
  return (
    <div className="bg-white border-2 border-slate-900 rounded-lg p-4 sm:p-6 text-slate-900 space-y-3 shadow-xs">
      {paperCode && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono font-bold text-slate-700 border-b border-slate-200 pb-2">
          <span>USN: [ &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; ]</span>
          <span>Paper Code: {paperCode}</span>
        </div>
      )}

      {/* Institutional Header with Official SJBIT Logo */}
      <div className="flex flex-col sm:flex-row print:flex-row items-center justify-center gap-3 sm:gap-4 text-center sm:text-left print:text-left">
        <img
          src="/assets/aistudio/image_57b78a07.png"
          alt="SJBIT Official Institutional Logo"
          className="h-14 sm:h-16 w-auto object-contain shrink-0"
          referrerPolicy="no-referrer"
        />
        <div className="leading-tight min-w-0 space-y-0.5">
          <div className="text-[10px] font-serif text-slate-500 font-medium tracking-wide">
            || JAI SRI GURUDEV ||
          </div>
          <div className="text-xs text-slate-700 font-serif">
            Sri Adichunchanagiri Shikshana Trust ®
          </div>
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#D9531E] uppercase break-words">
            SJB INSTITUTE OF TECHNOLOGY
          </h2>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 break-words">
            (AN AUTONOMOUS INSTITUTE · AFFILIATED TO VTU, BELAGAVI · APPROVED BY AICTE, NEW DELHI)
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-900 pt-0.5 break-words">
            DEPARTMENT OF MASTER OF COMPUTER APPLICATIONS (MCA)
          </div>
        </div>
      </div>

      {/* Examination & Course Info Strip */}
      <div className="border-t-2 border-slate-900 pt-2.5 text-center space-y-1">
        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-950 underline underline-offset-4 break-words">
          {subtitle ||
            (examType === 'CIE'
              ? 'CONTINUOUS INTERNAL EVALUATION (CIE) EXAMINATION'
              : 'SEMESTER END EXAMINATION (SEE)')}
        </h3>
        <h4 className="text-sm sm:text-base font-extrabold uppercase tracking-tight text-indigo-950 break-words">
          Course: {subjectCode} - {subjectName}
        </h4>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] sm:text-xs font-semibold text-slate-700 font-mono pt-0.5">
          <span>Semester: {semester}</span>
          <span>Academic Year: {academicYear}</span>
          {durationMinutes !== undefined && <span>Duration: {durationMinutes} Mins</span>}
          {maximumMarks !== undefined && <span>Max. Marks: {maximumMarks}</span>}
        </div>
      </div>
    </div>
  );
};
