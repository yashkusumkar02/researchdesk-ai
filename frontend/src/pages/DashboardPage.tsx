import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  MessageSquare,
  Layers,
  Clock,
  UploadCloud,
  Plus,
  ArrowRight,
  TrendingUp,
  Trash2,
  ExternalLink,
  BookOpen,
  BarChart3,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { DocumentItem, Conversation, OverviewMetrics, Collection } from '../types';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { UploadModal } from '../components/documents/UploadModal';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [recentDocs, setRecentDocs] = useState<DocumentItem[]>([]);
  const [recentConvs, setRecentConvs] = useState<Conversation[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [overviewData, docsData, convsData, colsData] = await Promise.all([
        api.getOverviewMetrics().catch(() => null),
        api.listDocuments().catch(() => []),
        api.listConversations().catch(() => []),
        api.listCollections().catch(() => []),
      ]);

      if (overviewData) setMetrics(overviewData);
      setRecentDocs(docsData.slice(0, 5));
      setRecentConvs(convsData.slice(0, 5));
      setCollections(colsData);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDeleteDocument = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this document and purge its vector chunks?')) {
      try {
        await api.deleteDocument(id);
        fetchData();
      } catch (err: any) {
        alert(err.message || 'Failed to delete document.');
      }
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return <Badge variant="success" size="sm">Completed</Badge>;
      case 'Processing':
        return <Badge variant="brand" size="sm">Processing</Badge>;
      case 'Failed':
        return <Badge variant="error" size="sm">Failed</Badge>;
      default:
        return <Badge variant="default" size="sm">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Top Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {getGreeting()}, {user?.name || 'Researcher'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Your intelligent research workspace. Explore your knowledge and discover grounded insights.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold shadow-xs transition-colors"
          >
            <UploadCloud className="w-4 h-4 text-brand-600" />
            <span>Upload Documents</span>
          </button>
          <button
            onClick={() => navigate('/chat?new=true')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Start New Research</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" label="Loading workspace metrics..." />
        </div>
      ) : (
        <>
          {/* KPI Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Documents */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Total Documents
                </span>
                <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {metrics?.total_documents ?? 0}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Active research PDFs ingested
                </p>
              </div>
            </div>

            {/* Card 2: Total Research Queries */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Research Queries
                </span>
                <div className="p-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                  <MessageSquare className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {metrics?.total_queries ?? 0}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Agentic synthesis operations
                </p>
              </div>
            </div>

            {/* Card 3: Total Knowledge Chunks */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Knowledge Chunks
                </span>
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <Layers className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {metrics?.total_chunks ?? 0}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Vectorized in Qdrant store
                </p>
              </div>
            </div>

            {/* Card 4: Research Sessions */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Research Sessions
                </span>
                <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {metrics?.total_conversations ?? 0}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Conversations saved in archive
                </p>
              </div>
            </div>
          </div>

          {/* Onboarding Banner if Zero Documents */}
          {recentDocs.length === 0 && (
            <div className="p-6 rounded-2xl border border-brand-200/80 dark:border-brand-900/60 bg-gradient-to-r from-brand-50/70 to-indigo-50/50 dark:from-brand-950/30 dark:to-indigo-950/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Welcome to ResearchDesk AI!</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl">
                  Get started by uploading your first research paper, technical PDF, or business document.
                  The ingestion pipeline will extract text page-by-page, create semantic chunks, and index vectors in Qdrant.
                </p>
              </div>
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-xs flex-shrink-0"
              >
                Upload First Paper
              </button>
            </div>
          )}

          {/* Main 2-Column Split: Recent Documents & Recent Research */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Documents Table Card */}
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-brand-600" />
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Recent Documents
                  </h3>
                </div>
                <button
                  onClick={() => navigate('/knowledge')}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recentDocs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No documents uploaded yet. Upload a PDF to start research.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {recentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="py-3 flex items-center justify-between gap-3 group hover:bg-slate-50/50 dark:hover:bg-slate-900/40 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                      onClick={() => navigate('/knowledge')}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 flex-shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {doc.filename}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {doc.page_count} pages • {doc.chunk_count} chunks • {new Date(doc.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {getStatusBadge(doc.status)}
                        <button
                          onClick={(e) => handleDeleteDocument(doc.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all"
                          title="Delete Document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Research Sessions Card */}
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Recent Research Sessions
                  </h3>
                </div>
                <button
                  onClick={() => navigate('/history')}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {recentConvs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No research queries conducted yet. Start a session to analyze papers.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {recentConvs.map((conv) => (
                    <div
                      key={conv.id}
                      onClick={() => navigate(`/chat?conversation_id=${conv.id}`)}
                      className="py-3 flex items-center justify-between gap-3 group hover:bg-slate-50/50 dark:hover:bg-slate-900/40 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex-shrink-0">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {conv.title}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {conv.message_count} messages • {new Date(conv.updated_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-slate-400 group-hover:text-brand-600 transition-colors">
                        <span className="text-xs font-medium">Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions Grid */}
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white uppercase tracking-wider mb-3">
              Quick Research Actions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div
                onClick={() => setIsUploadModalOpen(true)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 hover:border-brand-500/50 hover:shadow-xs transition-all cursor-pointer flex items-center gap-3"
              >
                <div className="p-2.5 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-600">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Upload Paper</p>
                  <p className="text-[11px] text-slate-500">Add PDF to knowledge base</p>
                </div>
              </div>

              <div
                onClick={() => navigate('/chat?new=true')}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 hover:border-brand-500/50 hover:shadow-xs transition-all cursor-pointer flex items-center gap-3"
              >
                <div className="p-2.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Ask Question</p>
                  <p className="text-[11px] text-slate-500">Query your documents</p>
                </div>
              </div>

              <div
                onClick={() => navigate('/knowledge')}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 hover:border-brand-500/50 hover:shadow-xs transition-all cursor-pointer flex items-center gap-3"
              >
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Knowledge Base</p>
                  <p className="text-[11px] text-slate-500">Manage vector collections</p>
                </div>
              </div>

              <div
                onClick={() => navigate('/analytics')}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 hover:border-brand-500/50 hover:shadow-xs transition-all cursor-pointer flex items-center gap-3"
              >
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">View Analytics</p>
                  <p className="text-[11px] text-slate-500">Audit latency and tokens</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        collections={collections}
        onUploadSuccess={() => fetchData()}
      />
    </div>
  );
};
