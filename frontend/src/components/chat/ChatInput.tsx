import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, CornerDownLeft } from 'lucide-react';
import { LoadingSpinner } from '../common/LoadingSpinner';

interface ChatInputProps {
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  showSuggestions?: boolean;
}

const SUGGESTED_PROMPTS = [
  "Summarize the uploaded research papers.",
  "Compare two documents.",
  "Explain the main research findings.",
  "Identify limitations of the research.",
  "What are the most important conclusions?",
  "Find evidence related to a specific topic."
];

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  isLoading,
  showSuggestions = false,
}) => {
  const [inputText, setInputText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [inputText]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isLoading) return;
    onSendMessage(inputText.trim());
    setInputText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="space-y-3">
      {/* Suggested Prompts (visible on empty thread or when requested) */}
      {showSuggestions && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <div className="flex items-center gap-1.5 text-xs text-brand-600 dark:text-brand-400 font-semibold flex-shrink-0 pl-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Try:</span>
          </div>
          {SUGGESTED_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => onSendMessage(prompt)}
              className="text-xs px-3 py-1.5 rounded-full bg-slate-100 hover:bg-brand-50 dark:bg-slate-800 dark:hover:bg-brand-950/60 text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-300 border border-slate-200 dark:border-slate-700/80 transition-colors flex-shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Composer Input Box */}
      <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 transition-all">
        <textarea
          ref={textareaRef}
          rows={1}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask ResearchDesk anything about your documents..."
          disabled={isLoading}
          className="w-full px-4 pt-3.5 pb-12 rounded-2xl bg-transparent resize-none text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
        />

        {/* Bottom Bar: Helper Hint & Send Button */}
        <div className="absolute left-4 right-3 bottom-2.5 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Press <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px]">Enter ↵</kbd> to send, <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px]">Shift+Enter</kbd> for newline
          </span>

          <button
            onClick={() => handleSubmit()}
            disabled={!inputText.trim() || isLoading}
            className="ml-auto p-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium shadow-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            title="Send Message"
          >
            {isLoading ? (
              <LoadingSpinner size="sm" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
