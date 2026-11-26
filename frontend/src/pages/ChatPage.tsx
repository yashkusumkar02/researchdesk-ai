import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Trash2,
  Layers,
  ChevronRight,
  BookOpen,
  Filter,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { api } from '../services/api';
import { Message, Citation, Collection } from '../types';
import { ChatMessage } from '../components/chat/ChatMessage';
import { ChatInput } from '../components/chat/ChatInput';
import { EvidenceDrawer } from '../components/chat/EvidenceDrawer';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const ChatPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const convIdParam = searchParams.get('conversation_id');
  const isNewParam = searchParams.get('new') === 'true';

  const [conversationId, setConversationId] = useState<string | null>(convIdParam);
  const [conversationTitle, setConversationTitle] = useState<string>('New Research Session');
  const [messages, setMessages] = useState<Message[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);

  // Evidence Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [currentCitations, setCurrentCitations] = useState<Citation[]>([]);
  const [selectedCitationIndex, setSelectedCitationIndex] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load collections
  useEffect(() => {
    api.listCollections().then(setCollections).catch(() => {});
  }, []);

  // Handle URL changes
  useEffect(() => {
    if (isNewParam) {
      handleNewConversation();
    } else if (convIdParam) {
      loadConversation(convIdParam);
    }
  }, [convIdParam, isNewParam]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const loadConversation = async (id: string) => {
    try {
      setIsInitializing(true);
      const detail = await api.getConversation(id);
      setConversationId(detail.id);
      setConversationTitle(detail.title);
      setMessages(detail.messages || []);
      // Open drawer with last message citations if any
      const lastAssistant = [...(detail.messages || [])].reverse().find(m => m.role === 'assistant');
      if (lastAssistant && lastAssistant.citations?.length > 0) {
        setCurrentCitations(lastAssistant.citations);
      }
    } catch (err) {
      console.error('Failed to load conversation:', err);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleNewConversation = () => {
    setConversationId(null);
    setConversationTitle('New Research Session');
    setMessages([]);
    setCurrentCitations([]);
    setIsDrawerOpen(false);
    setSearchParams({});
  };

  const handleClearConversation = () => {
    if (messages.length === 0) return;
    if (window.confirm('Clear all messages from this session?')) {
      if (conversationId) {
        api.deleteConversation(conversationId).catch(() => {});
      }
      handleNewConversation();
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    // Optimistically add user message
    const tempUserMsg: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: conversationId || '',
      role: 'user',
      content: text,
      citations: [],
      execution_trace: [],
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempUserMsg]);
    setIsLoading(true);

    try {
      const response = await api.sendMessage(
        text,
        conversationId || undefined,
        selectedCollectionId || undefined
      );

      // Update active conversation ID
      if (!conversationId) {
        setConversationId(response.conversation_id);
        setConversationTitle(text.slice(0, 60));
        setSearchParams({ conversation_id: response.conversation_id });
      }

      // Append assistant message
      const assistantMsg: Message = {
        id: response.message_id,
        conversation_id: response.conversation_id,
        role: 'assistant',
        content: response.content,
        citations: response.citations || [],
        execution_trace: response.execution_trace || [],
        created_at: response.created_at,
      };

      setMessages(prev => [...prev, assistantMsg]);

      // If citations exist, update evidence drawer and open it
      if (response.citations && response.citations.length > 0) {
        setCurrentCitations(response.citations);
        setIsDrawerOpen(true);
      }
    } catch (err: any) {
      const errorMsg: Message = {
        id: `err-${Date.now()}`,
        conversation_id: conversationId || '',
        role: 'assistant',
        content: `**Research Query Error**: ${err.message || 'Failed to complete Agentic RAG workflow. Please verify that documents are uploaded.'}`,
        citations: [],
        execution_trace: [],
        created_at: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenSources = (citations: Citation[]) => {
    setCurrentCitations(citations);
    setSelectedCitationIndex(0);
    setIsDrawerOpen(true);
  };

  const handleSelectCitation = (idx: number) => {
    setSelectedCitationIndex(idx);
  };

  return (
    <div className="flex h-[calc(100vh-6rem)] -m-4 md:-m-6 lg:-m-8 bg-white dark:bg-navy-950 overflow-hidden">
      {/* Center Chat Panel */}
      <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-navy-950 relative">
        {/* Chat Header Bar */}
        <div className="h-14 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-shrink-0 bg-white/90 dark:bg-navy-950/90 backdrop-blur-xs">
          <div className="flex items-center gap-3 overflow-hidden">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {conversationTitle}
            </h2>

            {/* Collection Filter Dropdown */}
            <div className="hidden sm:flex items-center gap-1.5 pl-3 border-l border-slate-200 dark:border-slate-800">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedCollectionId}
                onChange={(e) => setSelectedCollectionId(e.target.value)}
                className="text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="">All Knowledge (Entire Workspace)</option>
                {collections.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Drawer Toggle */}
            <button
              onClick={() => setIsDrawerOpen(!isDrawerOpen)}
              className={`p-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                isDrawerOpen
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Toggle Evidence Drawer"
            >
              <Layers className="w-4 h-4" />
              <span className="hidden md:inline">Evidence ({currentCitations.length})</span>
            </button>

            {/* New Conversation Action */}
            <button
              onClick={handleNewConversation}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors"
              title="Start New Research"
            >
              <Plus className="w-4 h-4" />
            </button>

            {/* Clear Conversation Action */}
            <button
              onClick={handleClearConversation}
              disabled={messages.length === 0}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-800 transition-colors disabled:opacity-40"
              title="Clear Conversation"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-2">
          {isInitializing ? (
            <div className="py-24 flex justify-center">
              <LoadingSpinner size="lg" label="Loading research conversation..." />
            </div>
          ) : messages.length === 0 ? (
            /* Empty State Hero */
            <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-violet-600 text-white flex items-center justify-center mx-auto shadow-md">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                ResearchDesk AI
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                Ask deep research questions across your uploaded papers.
                Our LangGraph agent autonomously analyzes the query, retrieves vector evidence from Qdrant, grades relevance, and produces grounded answers with citations.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <ChatMessage
                key={m.id}
                message={m}
                onOpenSources={handleOpenSources}
                onSelectCitation={handleSelectCitation}
              />
            ))
          )}

          {/* Loading Generating State */}
          {isLoading && (
            <div className="py-6 flex gap-4 -mx-4 px-4 md:-mx-8 md:px-8 bg-slate-50/60 dark:bg-navy-950/40 border-y border-slate-100 dark:border-slate-800/60 animate-pulse">
              <div className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-4 h-4 animate-spin" />
              </div>
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    ResearchDesk Agent
                  </span>
                  <span className="text-[11px] text-brand-600 dark:text-brand-400 font-medium">
                    Analyzing question & retrieving vector passages...
                  </span>
                </div>
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4"></div>
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2"></div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Composer */}
        <div className="p-4 md:px-8 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-navy-950/95 flex-shrink-0">
          <div className="max-w-4xl mx-auto">
            <ChatInput
              onSendMessage={handleSendMessage}
              isLoading={isLoading}
              showSuggestions={messages.length === 0}
            />
          </div>
        </div>
      </div>

      {/* Right-Hand Evidence Drawer */}
      <EvidenceDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        citations={currentCitations}
        selectedCitationIndex={selectedCitationIndex}
        onSelectCitation={handleSelectCitation}
      />
    </div>
  );
};
