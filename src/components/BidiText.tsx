import React from 'react';
import { isLatinOnly } from '../lib/text';
import { useApp } from '../state/AppContext';

interface BidiTextProps {
  text: string;
  className?: string;
}

/**
 * Isolates Latin-only strings inside Arabic RTL views with lang="en" dir="ltr"
 * so screen readers pronounce English program/university names correctly and
 * punctuation never flips awkwardly in mixed RTL/LTR lines.
 */
export const BidiText: React.FC<BidiTextProps> = ({ text, className }) => {
  const { lang } = useApp();
  if (lang === 'ar' && isLatinOnly(text)) {
    return (
      <span lang="en" dir="ltr" className={className}>
        {text}
      </span>
    );
  }
  return <span className={className}>{text}</span>;
};
