/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { User } from '../../types/index.ts';
import { LogOut } from 'lucide-react';

interface Props {
  currentUser: User;
  onLogout: () => void;
}

export const InstitutionalHeader: React.FC<Props> = ({
  currentUser,
  onLogout,
}) => {
  return (
    <header className="no-print bg-white border-b border-slate-200 shadow-2xs sticky top-0 z-40 w-full overflow-x-clip">
      {/* Main College Header Bar */}
      <div className="px-2.5 sm:px-6 lg:px-8 py-2 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 w-full max-w-full">
        {/* Left: Official College Logo & Exact Institutional Lockup */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <img
            src="/assets/aistudio/image_57b78a07.png"
            alt="SJB Institute of Technology Official Logo"
            className="h-10 sm:h-14 md:h-16 w-auto object-contain shrink-0"
            referrerPolicy="no-referrer"
          />

          <div className="leading-tight min-w-0">
            {/* On Mobile (< md): SJBIT in big letters beside logo */}
            <div className="block md:hidden">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-[#D9531E] uppercase font-sans leading-none">
                SJBIT
              </h1>
              <div className="text-[9px] sm:text-[10px] font-bold text-slate-700 font-mono tracking-wide mt-0.5 truncate">
                Dept. of MCA
              </div>
            </div>

            {/* On Laptops & Tablets (>= md): Full Institutional Details */}
            <div className="hidden md:block">
              <div className="text-[10px] sm:text-[11px] font-serif text-slate-500 font-medium tracking-wide">
                || JAI SRI GURUDEV ||
              </div>
              <div className="text-[11px] sm:text-xs text-slate-700 font-serif">
                Sri Adichunchanagiri Shikshana Trust ®
              </div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#D9531E] uppercase font-sans">
                SJB INSTITUTE OF TECHNOLOGY
              </h1>
              <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 flex-wrap">
                <span>AN AUTONOMOUS INSTITUTE</span>
                <span className="text-slate-300">•</span>
                <span className="text-orange-600 font-semibold font-mono">DEPARTMENT OF MCA</span>
              </div>
            </div>
          </div>
        </div>

        {/* Center / Right: Responsive Branding (Project Name on Mobile and Laptops/Tablets) */}
        <div className="flex items-center gap-1.5 sm:gap-5 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-4 border-l border-slate-200">
            {/* Whenever the user views the app in mobiles: Shows PaperGenAI */}
            <div className="block md:hidden text-right">
              <div className="flex items-center justify-end gap-1">
                <span className="font-black text-xs sm:text-sm tracking-tight text-slate-900 font-sans whitespace-nowrap">
                  PaperGen<span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-amber-500">AI</span>
                </span>
              </div>
              <span className="text-[8px] font-mono text-orange-600 font-bold block uppercase tracking-wide">
                Autonomous
              </span>
            </div>

            {/* Whenever the user views the app in laptops or tablets: Shows Application Name */}
            <div className="hidden md:block text-right">
              <div className="flex items-center justify-end gap-1.5">
                <span className="font-black text-xl tracking-tight text-slate-900 font-sans whitespace-nowrap">
                  PaperGen<span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-amber-500">AI</span>
                </span>
              </div>
              <p className="text-[10px] font-medium text-slate-500 tracking-wide">
                AI-Assisted Question Paper Generation System
              </p>
            </div>
          </div>

          {/* User Profile & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-900 flex items-center justify-end gap-1.5">
                <span className="truncate max-w-[140px] lg:max-w-none">{currentUser.name}</span>
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-end gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-800 border border-slate-200">
                  {currentUser.role}
                </span>
                {(currentUser.employeeId || currentUser.lecturerId) && (
                  <span className="text-slate-500 font-mono text-[11px]">
                    ID: {currentUser.employeeId || currentUser.lecturerId}
                  </span>
                )}
                {currentUser.usn && (
                  <span className="text-slate-500 font-mono text-[11px]">
                    USN: {currentUser.usn}
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={onLogout}
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
              title="Log Out"
              aria-label="Log Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline text-xs font-semibold">Log Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
