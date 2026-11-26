import React from 'react';
import { X, Layers, ExternalLink, Info } from 'lucide-react';
import { Citation } from '../../types';
import { CitationCard } from './CitationCard';

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  citations: Citation[];
  selectedCitationIndex: number | null;
  onSelectCitation: (index: number) => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  isOpen,
  onClose,
  citations,
  selectedCitationIndex,
  onSelectCitation,
}) => {
  if (!isOpen) return null;

  return (
    <aside className="w-80 lg:w-96 border-l border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-navy-950/95 backdrop-blur-md flex flex-col h-full flex-shrink-0 z-20 transition-all duration-200">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Retrieved Evidence
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {citations.length} verified passage{citations.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {citations.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Info className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              No Evidence Attached
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Passages retrieved during the Agentic RAG workflow will appear here with page numbers and relevance scores.
            </p>
          </div>
        ) : (
          citations.map((c, idx) => (
            <CitationCard
              key={c.chunk_id || idx}
              citation={c}
              index={idx}
              isSelected={selectedCitationIndex === idx}
              onClick={() => onSelectCitation(idx)}
            />
          ))
        )}
      </div>
    </aside>
  );
};
