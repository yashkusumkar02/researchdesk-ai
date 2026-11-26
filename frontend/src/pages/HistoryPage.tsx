import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Search,
  MessageSquare,
  Trash2,
  Edit2,
  ArrowRight,
  Calendar,
  Layers
} from 'lucide-react';
import { api } from '../services/api';
import { Conversation } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';

export const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Rename modal state
  const [renamingConv, setRenamingConv] = useState<Conversation | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  const fetchConversations = async () => {
    try {
      setIsLoading(true);
      const data = await api.listConversations();
      setConversations(data);
    } catch (err) {
      console.error('Error fetching conversation history:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  const handleDelete = async (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Delete conversation '${conv.title}'?`)) {
      try {
        await api.deleteConversation(conv.id);
        setConversations(prev => prev.filter(c => c.id !== conv.id));
      } catch (err: any) {
        alert(err.message || 'Failed to delete conversation.');
      }
    }
  };

  const openRenameModal = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingConv(conv);
    setNewTitle(conv.title);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingConv || !newTitle.trim()) return;

    setIsRenaming(true);
    try {
      const updated = await api.renameConversation(renamingConv.id, newTitle.trim());
      setConversations(prev => prev.map(c => c.id === renamingConv.id ? { ...c, title: updated.title } : c));
      setRenamingConv(null);
    } catch (err: any) {
      alert(err.message || 'Failed to rename conversation.');
    } finally {
      setIsRenaming(false);
    }
  };

  const filteredConvs = conversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.first_question && c.first_question.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Research History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Browse and continue your archived research queries and grounded intelligence reports.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search past research sessions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 transition-all"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" label="Loading research history..." />
        </div>
      ) : filteredConvs.length === 0 ? (
        <div className="py-12 bg-white dark:bg-navy-950 rounded-2xl border border-slate-200 dark:border-slate-800">
          <EmptyState
            icon={Clock}
            title="No research sessions found"
            description="Start a new research conversation to query your documents and record your synthesis sessions."
            actionText="Start New Research"
            onAction={() => navigate('/chat?new=true')}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredConvs.map((conv) => (
            <div
              key={conv.id}
              onClick={() => navigate(`/chat?conversation_id=${conv.id}`)}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 hover:border-brand-500/50 hover:shadow-sm transition-all duration-200 cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 flex-shrink-0">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {conv.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => openRenameModal(conv, e)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Rename Conversation"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => handleDelete(conv, e)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Delete Conversation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {conv.first_question && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mb-4 pl-10">
                    "{conv.first_question}"
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(conv.updated_at).toLocaleDateString()}
                  </span>
                  <span>{conv.message_count} messages</span>
                </div>

                <div className="flex items-center gap-1 text-brand-600 dark:text-brand-400 font-semibold group-hover:translate-x-1 transition-transform">
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rename Modal */}
      {renamingConv && (
        <Modal
          isOpen={!!renamingConv}
          onClose={() => setRenamingConv(null)}
          title="Rename Research Session"
          maxWidth="sm"
        >
          <form onSubmit={handleRenameSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Session Title
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenamingConv(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isRenaming || !newTitle.trim()}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                {isRenaming ? 'Saving...' : 'Save Title'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
