import React from 'react';
import { FileText, ExternalLink, Bookmark } from 'lucide-react';
import { Citation } from '../../types';

interface CitationCardProps {
  citation: Citation;
  index: number;
  isSelected?: boolean;
  onClick?: () => void;
}

export const CitationCard: React.FC<CitationCardProps> = ({
  citation,
  index,
  isSelected = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`p-3.5 rounded-xl border transition-all duration-200 cursor-pointer ${
        isSelected
          ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-950/40 shadow-sm ring-1 ring-brand-500'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="flex items-center justify-center w-5 h-5 rounded-md bg-brand-600 text-white font-bold text-[11px] flex-shrink-0">
            {index + 1}
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
            {citation.source_filename}
          </span>
        </div>

        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex-shrink-0">
          Page {citation.page_number}
        </span>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed bg-slate-50 dark:bg-navy-950/50 p-2 rounded-lg border border-slate-100 dark:border-slate-800/60 font-mono text-[11px]">
        "{citation.text_snippet}"
      </p>

      {citation.relevance_score !== undefined && (
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>Relevance Score</span>
          <span className="font-semibold text-brand-600 dark:text-brand-400">
            {(citation.relevance_score * 100).toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  );
};
