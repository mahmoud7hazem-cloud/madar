import React from 'react';
import type { StudyFieldId } from '../types/catalog';

interface FieldArtworkProps {
  field: StudyFieldId;
}

export const FieldArtwork: React.FC<FieldArtworkProps> = ({ field }) => {
  switch (field) {
    case 'cs':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="14" y="14" width="72" height="48" rx="6" />
          <path d="M8 70h84" />
          <path d="M36 30l-10 8 10 8M64 30l10 8-10 8M54 27l-8 22" />
          <circle cx="80" cy="14" r="7" fill="var(--accent-lime)" stroke="currentColor" />
        </svg>
      );
    case 'engineering':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 70h76M20 70V34l26-18 26 18v36M46 16v54M20 46h52M20 58h52" />
          <circle cx="77" cy="24" r="9" />
          <path d="M77 11v4m0 18v4M64 24h4m18 0h4" />
        </svg>
      );
    case 'health':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M50 68C32 56 20 44 20 30a15 15 0 0 1 30-4 15 15 0 0 1 30 4c0 14-12 26-30 38Z" />
          <path d="M32 39h10l5-10 6 18 5-8h10" />
        </svg>
      );
    case 'business':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 68h68M24 68V48h11v20M44 68V36h11v32M64 68V24h11v44" />
          <path d="M22 36l18-10 12 4 22-16" />
          <path d="M66 14h8v8" />
        </svg>
      );
    case 'design':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="20" y="14" width="48" height="56" rx="5" />
          <circle cx="44" cy="36" r="11" />
          <path d="M28 60l14-16 12 12 6-6" />
          <path d="M68 58l14-30 6 3-14 30-7 4 1-7Z" fill="var(--accent-lime)" />
        </svg>
      );
    case 'law':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M50 14v56M30 70h40M22 26h56" />
          <path d="M26 26l-10 20h20L26 26ZM74 26L64 46h20L74 26Z" />
          <circle cx="50" cy="14" r="4" />
        </svg>
      );
    case 'sciences':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M40 14h20M44 14v20L24 64a4 4 0 0 0 3.3 6h45.4A4 4 0 0 0 76 64L56 34V14" />
          <path d="M32 54h36" />
          <circle cx="44" cy="61" r="2.5" fill="currentColor" />
          <circle cx="57" cy="46" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'humanities':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 20h24a10 10 0 0 1 10 10v38a8 8 0 0 0-8-8H18V20ZM82 20H58a10 10 0 0 0-10 10v38a8 8 0 0 1 8-8h26V20Z" />
          <path d="M26 34h12M26 44h12M62 34h12M62 44h12" />
        </svg>
      );
    case 'agriculture':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M50 70V34" />
          <path d="M50 48C32 48 24 36 24 22c14 0 26 8 26 26Z" />
          <path d="M50 38c0-16 12-24 26-24 0 14-8 24-26 24Z" />
          <path d="M22 70h56" />
        </svg>
      );
    case 'education':
      return (
        <svg viewBox="0 0 100 84" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 34l38-16 38 16-38 16-38-16Z" />
          <path d="M26 42v16c0 6 11 10 24 10s24-4 24-10V42" />
          <path d="M84 36v20" />
        </svg>
      );
  }
};
