import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  UploadCloud,
  FolderPlus,
  Search,
  FileText,
  Trash2,
  RotateCw,
  Eye,
  Filter,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers
} from 'lucide-react';
import { api } from '../services/api';
import { DocumentItem, Collection } from '../types';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { UploadModal } from '../components/documents/UploadModal';
import { CreateCollectionModal } from '../components/documents/CreateCollectionModal';

export const KnowledgeBasePage: React.FC = () => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [isCreateColModalOpen, setIsCreateColModalOpen] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [docs, cols] = await Promise.all([
        api.listDocuments(selectedCollectionId === 'all' ? undefined : selectedCollectionId),
        api.listCollections(),
      ]);
      setDocuments(docs);
      setCollections(cols);
    } catch (err) {
      console.error('Error fetching knowledge base data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedCollectionId]);

  const handleDelete = async (doc: DocumentItem) => {
    if (window.confirm(`Are you sure you want to delete '${doc.filename}' and all its vector embeddings?`)) {
      try {
        await api.deleteDocument(doc.id);
        setDocuments(prev => prev.filter(d => d.id !== doc.id));
      } catch (err: any) {
        alert(err.message || 'Failed to delete document.');
      }
    }
  };

  const handleReprocess = async (doc: DocumentItem) => {
    setReprocessingId(doc.id);
    try {
      const updated = await api.reprocessDocument(doc.id);
      setDocuments(prev => prev.map(d => d.id === doc.id ? updated : d));
    } catch (err: any) {
      alert(err.message || 'Failed to reprocess document.');
    } finally {
      setReprocessingId(null);
    }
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

  // Filter documents by search
  const filteredDocs = documents.filter(d =>
    d.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (d.status_message && d.status_message.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Knowledge Base
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage your research documents, inspect chunking provenance, and build semantic collections.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsCreateColModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold shadow-xs transition-colors"
          >
            <FolderPlus className="w-4 h-4 text-violet-600" />
            <span>Create Collection</span>
          </button>
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Documents</span>
          </button>
        </div>
      </div>

      {/* Collection Pills & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Collection Selector Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 scrollbar-none">
          <button
            onClick={() => setSelectedCollectionId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors flex-shrink-0 ${
              selectedCollectionId === 'all'
                ? 'bg-brand-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            All Documents ({documents.length})
          </button>
          {collections.map(col => (
            <button
              key={col.id}
              onClick={() => setSelectedCollectionId(col.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors flex-shrink-0 ${
                selectedCollectionId === col.id
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              {col.name} ({col.document_count})
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search documents by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 transition-all"
          />
        </div>
      </div>

      {/* Main Documents Table Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex justify-center">
            <LoadingSpinner size="lg" label="Loading knowledge base..." />
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="py-12">
            <EmptyState
              icon={BookOpen}
              title="No documents in knowledge base"
              description="Upload research papers or technical documentation to index them in the Qdrant vector database."
              actionText="Upload Documents"
              onAction={() => setIsUploadModalOpen(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/80 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Document Name</th>
                  <th className="px-4 py-3.5">File Size</th>
                  <th className="px-4 py-3.5">Pages</th>
                  <th className="px-4 py-3.5">Chunks</th>
                  <th className="px-4 py-3.5">Upload Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredDocs.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 flex-shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <span className="truncate max-w-xs">{doc.filename}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-500">
                      {(doc.file_size / (1024 * 1024)).toFixed(2)} MB
                    </td>
                    <td className="px-4 py-4 font-medium text-slate-700 dark:text-slate-300">
                      {doc.page_count}
                    </td>
                    <td className="px-4 py-4 font-medium text-slate-700 dark:text-slate-300">
                      {doc.chunk_count}
                    </td>
                    <td className="px-4 py-4 text-slate-500">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-4">
                      {getStatusBadge(doc.status)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Preview Metadata */}
                        <button
                          onClick={() => setPreviewDoc(doc)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="View Ingestion Metadata"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Retry / Reprocess */}
                        <button
                          onClick={() => handleReprocess(doc)}
                          disabled={reprocessingId === doc.id}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/40 transition-colors disabled:opacity-50"
                          title="Reprocess Document"
                        >
                          <RotateCw className={`w-4 h-4 ${reprocessingId === doc.id ? 'animate-spin text-brand-600' : ''}`} />
                        </button>

                        {/* Delete */}
                        <button
                          onClick={() => handleDelete(doc)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete Document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview Metadata Modal */}
      {previewDoc && (
        <Modal
          isOpen={!!previewDoc}
          onClose={() => setPreviewDoc(null)}
          title="Document Metadata & Ingestion Details"
          subtitle={previewDoc.filename}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-400 block mb-1">Document ID</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{previewDoc.id}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Status</span>
                <span>{getStatusBadge(previewDoc.status)}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Pages Extracted</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{previewDoc.page_count}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Vector Chunks (1000c/150o)</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{previewDoc.chunk_count}</span>
              </div>
            </div>

            {previewDoc.status_message && (
              <div className="p-3 rounded-xl bg-brand-50/60 dark:bg-brand-950/40 border border-brand-200/50 dark:border-brand-900/50 text-brand-800 dark:text-brand-300">
                <span className="font-bold block mb-0.5">Pipeline Output:</span>
                <p>{previewDoc.status_message}</p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        collections={collections}
        onUploadSuccess={() => fetchData()}
      />

      {/* Create Collection Modal */}
      <CreateCollectionModal
        isOpen={isCreateColModalOpen}
        onClose={() => setIsCreateColModalOpen(false)}
        onSuccess={() => fetchData()}
      />
    </div>
  );
};
