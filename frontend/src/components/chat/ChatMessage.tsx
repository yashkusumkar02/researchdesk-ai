import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Sparkles,
  User,
  Copy,
  Check,
  RotateCw,
  ThumbsUp,
  ThumbsDown,
  Layers,
  Activity,
  AlertCircle
} from 'lucide-react';
import { Message, Citation } from '../../types';
import { AgentTraceModal } from './AgentTraceModal';

interface ChatMessageProps {
  message: Message;
  onOpenSources?: (citations: Citation[]) => void;
  onSelectCitation?: (index: number) => void;
  onRegenerate?: (query: string) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  onOpenSources,
  onSelectCitation,
  onRegenerate,
}) => {
  const isAssistant = message.role === 'assistant';
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [showTraceModal, setShowTraceModal] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Replace text citation markers [1], [2] with interactive styled pills
  const renderContentWithCitationPills = (content: string) => {
    // If user message, just return raw text
    if (!isAssistant) return content;
    return content;
  };

  return (
    <div className={`py-6 flex gap-4 ${isAssistant ? 'bg-slate-50/60 dark:bg-navy-950/40 -mx-4 px-4 md:-mx-8 md:px-8 border-y border-slate-100 dark:border-slate-800/60' : ''}`}>
      {/* Avatar Icon */}
      <div className="flex-shrink-0">
        {isAssistant ? (
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-brand-600 to-violet-600 text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-semibold text-xs shadow-xs">
            <User className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Message Body */}
      <div className="flex-1 min-w-0 space-y-3">
        {/* Author Label & Time */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {isAssistant ? 'ResearchDesk AI' : 'You'}
          </span>
          <span className="text-[11px] text-slate-400">
            {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        {/* Content Rendered */}
        <div className="prose dark:prose-invert prose-slate max-w-none text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              table: ({ node, ...props }) => (
                <div className="overflow-x-auto my-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs" {...props} />
                </div>
              ),
              th: ({ node, ...props }) => (
                <th className="px-4 py-2 bg-slate-100 dark:bg-slate-900 font-semibold text-left" {...props} />
              ),
              td: ({ node, ...props }) => (
                <td className="px-4 py-2 border-t border-slate-100 dark:border-slate-800" {...props} />
              ),
              code: ({ node, className, children, ...props }: any) => {
                const isInline = !className;
                return isInline ? (
                  <code className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-400 text-xs font-mono font-medium" {...props}>
                    {children}
                  </code>
                ) : (
                  <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 dark:bg-navy-950 font-mono text-xs overflow-x-auto my-3 border border-slate-800">
                    <code className={className} {...props}>
                      {children}
                    </code>
                  </pre>
                );
              },
            }}
          >
            {renderContentWithCitationPills(message.content)}
          </ReactMarkdown>
        </div>

        {/* Action Toolbar for Assistant Responses */}
        {isAssistant && (
          <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-slate-500">
            {/* Copy Button */}
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              title="Copy response to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-500 font-medium">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {/* View Sources Button */}
            {message.citations && message.citations.length > 0 && onOpenSources && (
              <button
                onClick={() => onOpenSources(message.citations)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-brand-200 dark:border-brand-900/60 bg-brand-50/50 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300 hover:bg-brand-100/50 transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{message.citations.length} Sources</span>
              </button>
            )}

            {/* View LangGraph Execution Trace */}
            {message.execution_trace && message.execution_trace.length > 0 && (
              <button
                onClick={() => setShowTraceModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                title="View LangGraph Agent Execution Trace"
              >
                <Activity className="w-3.5 h-3.5 text-indigo-500" />
                <span>Execution Trace</span>
              </button>
            )}

            {/* Helpful / Not Helpful Feedback */}
            <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden ml-auto">
              <button
                onClick={() => setFeedback('up')}
                className={`p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                  feedback === 'up' ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' : ''
                }`}
                title="Helpful"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-800" />
              <button
                onClick={() => setFeedback('down')}
                className={`p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                  feedback === 'down' ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40' : ''
                }`}
                title="Not helpful"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Trace Modal */}
        {showTraceModal && message.execution_trace && (
          <AgentTraceModal
            isOpen={showTraceModal}
            onClose={() => setShowTraceModal(false)}
            traces={message.execution_trace}
          />
        )}
      </div>
    </div>
  );
};
