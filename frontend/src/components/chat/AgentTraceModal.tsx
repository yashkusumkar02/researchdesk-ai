import React from 'react';
import { Modal } from '../common/Modal';
import { AgentStepTrace } from '../../types';
import { CheckCircle2, Clock, Activity, CornerDownRight } from 'lucide-react';

interface AgentTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  traces: AgentStepTrace[];
}

export const AgentTraceModal: React.FC<AgentTraceModalProps> = ({
  isOpen,
  onClose,
  traces,
}) => {
  const totalDuration = traces.reduce((acc, t) => acc + (t.duration_ms || 0), 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Agentic Execution Trace"
      subtitle={`LangGraph decision graph executed ${traces.length} steps (${totalDuration} ms total)`}
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {traces.map((trace, idx) => (
          <div
            key={idx}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300 font-bold text-xs">
                  {idx + 1}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {trace.step_name}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>{trace.duration_ms} ms</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2">
              {trace.description}
            </p>

            {trace.details && Object.keys(trace.details).length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <CornerDownRight className="w-3 h-3 text-brand-500" />
                  <span>State Details</span>
                </div>
                <pre className="text-[11px] font-mono p-2.5 rounded-lg bg-slate-100 dark:bg-navy-950 text-slate-700 dark:text-slate-300 overflow-x-auto">
                  {JSON.stringify(trace.details, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
};
