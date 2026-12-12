import React, { useEffect, useRef, useState } from 'react';

interface HorizontalScrollNavProps {
  children: React.ReactNode;
  /** Changing value representing the currently active tab/step; triggers auto-scroll into view */
  activeKey?: string | number | null;
  /** Accessible label for the navigation strip */
  ariaLabel?: string;
  /** ARIA role, defaults to 'navigation' */
  role?: React.AriaRole;
  /** Optional dark scrollbar styling for dark surfaces */
  dark?: boolean;
  /** Classes for the outer wrapper container (e.g. background, border, rounding, padding) */
  className?: string;
  /** Classes for the inner flex-nowrap scrollable track */
  trackClassName?: string;
}

/**
 * Reusable single-row horizontal scrollable navigation strip.
 * - Keeps items in a single horizontal row (`flex-nowrap`) on all viewports
 * - Allows touch & pointer horizontal scrolling with a slim, non-overlapping scrollbar
 * - Automatically scrolls off-screen active items smoothly into view horizontally
 * - Supports ArrowLeft / ArrowRight / Home / End keyboard navigation
 */
export const HorizontalScrollNav: React.FC<HorizontalScrollNavProps> = ({
  children,
  activeKey,
  ariaLabel = 'Section navigation',
  role = 'navigation',
  dark = false,
  className = '',
  trackClassName = 'gap-1.5',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);

  // Measure horizontal overflow so bottom scrollbar gutter only applies when scrolling is active
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const checkOverflow = () => {
      setHasOverflow(el.scrollWidth - el.clientWidth > 2);
    };

    checkOverflow();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(checkOverflow);
      ro.observe(el);
      Array.from(el.children).forEach((child) => ro?.observe(child));
    }
    window.addEventListener('resize', checkOverflow);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [children]);

  // Smoothly scroll horizontally to keep active tab visible when selection changes
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const rafId = window.requestAnimationFrame(() => {
      const activeEl = container.querySelector<HTMLElement>(
        '[data-nav-active="true"], [aria-selected="true"], [aria-current="step"], [aria-current="page"]'
      );
      if (!activeEl) return;

      const cRect = container.getBoundingClientRect();
      const aRect = activeEl.getBoundingClientRect();
      const relLeft = aRect.left - cRect.left + container.scrollLeft;
      const relRight = relLeft + aRect.width;
      const viewLeft = container.scrollLeft;
      const viewRight = viewLeft + container.clientWidth;
      const edgePad = 16;

      if (relLeft < viewLeft + edgePad || relRight > viewRight - edgePad) {
        const desiredLeft =
          aRect.width >= container.clientWidth - edgePad * 2
            ? relLeft
            : relLeft - (container.clientWidth - aRect.width) / 2;
        const targetLeft = Math.max(
          0,
          Math.min(container.scrollWidth - container.clientWidth, desiredLeft)
        );
        const prefersReduced =
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        container.scrollTo({
          left: targetLeft,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [activeKey]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const container = scrollRef.current;
    if (!container) return;

    const focusables = Array.from(
      container.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')
    );
    if (focusables.length === 0) return;

    const currentIdx = focusables.indexOf(document.activeElement as HTMLElement);
    if (currentIdx === -1) return;

    let nextIdx = currentIdx;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % focusables.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + focusables.length) % focusables.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = focusables.length - 1;

    e.preventDefault();
    const target = focusables[nextIdx];
    target.focus();

    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const relLeft = tRect.left - cRect.left + container.scrollLeft;
    const relRight = relLeft + tRect.width;
    if (relLeft < container.scrollLeft + 12 || relRight > container.scrollLeft + container.clientWidth - 12) {
      const scrollTarget = Math.max(
        0,
        Math.min(
          container.scrollWidth - container.clientWidth,
          relLeft - (container.clientWidth - tRect.width) / 2
        )
      );
      container.scrollTo({ left: scrollTarget, behavior: 'smooth' });
    }
  };

  return (
    <div className={`min-w-0 max-w-full overflow-hidden ${className}`}>
      <div
        ref={scrollRef}
        role={role}
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        data-scrollable={hasOverflow ? 'true' : 'false'}
        className={`horizontal-nav-scroll ${
          dark ? 'horizontal-nav-scroll-dark' : ''
        } flex flex-nowrap items-center w-full min-w-0 ${
          hasOverflow ? 'pb-1.5' : ''
        } ${trackClassName}`}
      >
        {children}
      </div>
    </div>
  );
};
