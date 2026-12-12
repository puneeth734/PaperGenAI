/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { FileText, Download, ExternalLink, X } from 'lucide-react';

interface PdfPreviewModalProps {
  isOpen: boolean;
  url: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  isOpen,
  url,
  title,
  subtitle,
  onClose,
}) => {
  if (!isOpen || !url) return null;

  const isDataUri = url.startsWith('data:');
  const fileName = title.toLowerCase().endsWith('.pdf') ? title : `${title}.pdf`;

  const handleOpenDataInTab = () => {
    try {
      const commaIdx = url.indexOf(',');
      if (commaIdx === -1) return;
      const b64 = url.slice(commaIdx + 1);
      const binary = window.atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.target = '_blank';
      link.rel = 'noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch {
      // Ignore invalid base64 payload
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-in fade-in">
        {/* Compact Header */}
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
            <span className="font-bold text-xs sm:text-sm truncate">Syllabus PDF Document</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Syllabus PDF Dialog"
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Simple File Name & Two Actions */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5">
            <FileText className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-bold text-slate-900 break-all">{fileName}</p>
              {subtitle && (
                <p className="text-[11px] text-slate-500 mt-0.5 break-words">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {isDataUri ? (
              <button
                type="button"
                onClick={handleOpenDataInTab}
                className="px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Open in Tab</span>
              </button>
            ) : (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Open in Tab</span>
              </a>
            )}

            <a
              href={url}
              download={fileName}
              className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-slate-300"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Download PDF</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
