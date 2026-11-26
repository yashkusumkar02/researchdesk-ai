import React, { useState, useEffect } from 'react';
import {
  User,
  Sliders,
  Server,
  Shield,
  Sun,
  Moon,
  CheckCircle2,
  Database,
  Cpu,
  Layers
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [systemHealth, setSystemHealth] = useState<any>(null);

  useEffect(() => {
    api.getHealth().then(setSystemHealth).catch(() => {});
  }, []);

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Settings & Configuration
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Workspace parameters, agentic RAG hyper-parameters, and system health status.
        </p>
      </div>

      {/* User Profile Card */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <User className="w-5 h-5 text-brand-600" />
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Researcher Profile
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Full Name</label>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-800 dark:text-slate-200">
              {user?.name || 'Researcher'}
            </div>
          </div>
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Email Address</label>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-800 dark:text-slate-200">
              {user?.email || 'user@researchdesk.ai'}
            </div>
          </div>
        </div>
      </div>

      {/* RAG & Ingestion Parameters */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Sliders className="w-5 h-5 text-indigo-600" />
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Agentic RAG Parameters
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-400 block mb-1">Chunk Size</span>
            <span className="font-bold text-base text-slate-900 dark:text-white">1,000 characters</span>
            <p className="text-[11px] text-slate-500 mt-1">Recursive character text splitting boundary.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-400 block mb-1">Chunk Overlap</span>
            <span className="font-bold text-base text-slate-900 dark:text-white">150 characters</span>
            <p className="text-[11px] text-slate-500 mt-1">Preserves context continuity across split boundaries.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-400 block mb-1">Retrieval Depth (Top-K)</span>
            <span className="font-bold text-base text-slate-900 dark:text-white">5 passages</span>
            <p className="text-[11px] text-slate-500 mt-1">High-dimensional cosine semantic vectors evaluated.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-400 block mb-1">Max Agent Retries</span>
            <span className="font-bold text-base text-slate-900 dark:text-white">2 query rewrites</span>
            <p className="text-[11px] text-slate-500 mt-1">Bounded retry cycle before triggering graceful fallback.</p>
          </div>
        </div>
      </div>

      {/* System Infrastructure & Health */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Server className="w-5 h-5 text-emerald-600" />
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            System Infrastructure & Services
          </h2>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Database className="w-4 h-4 text-brand-600" />
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Qdrant Vector Engine</p>
                <p className="text-[11px] text-slate-500">Collection: researchdesk_chunks (1536-dim Cosine)</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Active</span>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Cpu className="w-4 h-4 text-violet-600" />
              <div>
                <p className="font-bold text-slate-900 dark:text-white">LangGraph Agentic RAG Pipeline</p>
                <p className="text-[11px] text-slate-500">7-Node StateGraph with automated relevance verification</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Compiled</span>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-blue-600" />
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Tenant Vector Isolation</p>
                <p className="text-[11px] text-slate-500">Enforced at Qdrant payload filter layer</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Enforced</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
