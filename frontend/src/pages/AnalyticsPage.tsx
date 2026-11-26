import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Clock,
  Zap,
  DollarSign,
  Layers,
  Activity,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { api } from '../services/api';
import { AnalyticsDashboardData } from '../types';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setIsLoading(true);
        const res = await api.getAnalyticsDashboard();
        setData(res);
      } catch (err) {
        console.error('Error fetching analytics dashboard:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (isLoading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Computing real telemetry and analytics..." />
      </div>
    );
  }

  const overview = data?.overview;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Analytics & Observability
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Real-time metrics computed directly from database telemetry and LangGraph agent execution events.
        </p>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Queries */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Research Queries</span>
            <div className="p-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {overview?.total_queries ?? 0}
            </div>
            <p className="text-xs text-slate-500 mt-1">Total research workflows triggered</p>
          </div>
        </div>

        {/* Avg Response Latency */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Avg Latency</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {overview?.avg_latency_ms ? `${(overview.avg_latency_ms / 1000).toFixed(2)}s` : '0s'}
            </div>
            <p className="text-xs text-slate-500 mt-1">End-to-end agent synthesis time</p>
          </div>
        </div>

        {/* Total Tokens Consumed */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Token Usage</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
              <Zap className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {overview?.total_tokens.toLocaleString() ?? '0'}
            </div>
            <p className="text-xs text-slate-500 mt-1">Prompt & completion tokens</p>
          </div>
        </div>

        {/* Estimated Cost */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Estimated Cost</span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
              ${overview?.estimated_cost_usd ? overview.estimated_cost_usd.toFixed(4) : '0.0000'}
            </div>
            <p className="text-xs text-slate-500 mt-1">Cumulative OpenAI API fees</p>
          </div>
        </div>
      </div>

      {/* Visual Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Research Queries Over Time */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
            Research Queries Over Time
          </h3>
          <p className="text-xs text-slate-500 mb-6">Daily volume of agentic research questions</p>

          <div className="h-64">
            {data?.query_trends && data.query_trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.query_trends}>
                  <defs>
                    <linearGradient id="queryGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="query_count" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#queryGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No historical queries recorded yet.
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Latency Distribution */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
            Response Latency Distribution
          </h3>
          <p className="text-xs text-slate-500 mb-6">Processing duration across query executions</p>

          <div className="h-64">
            {data?.latency_distribution && data.latency_distribution.some(d => d.count > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.latency_distribution}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#818cf8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No latency events logged yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Telemetry Events Audit Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Recent Research Audit Events
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Individual LangGraph execution event logs with latency and cost tracking.
          </p>
        </div>

        {data?.recent_events && data.recent_events.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-900/80 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">Event Type</th>
                  <th className="px-4 py-3">Latency</th>
                  <th className="px-4 py-3">Tokens</th>
                  <th className="px-4 py-3">Cost</th>
                  <th className="px-6 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {data.recent_events.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40">
                    <td className="px-6 py-3.5 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-brand-500" />
                      <span>{e.event_type}</span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 font-mono">
                      {e.latency_ms} ms
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 font-mono">
                      {e.tokens}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-emerald-600 dark:text-emerald-400">
                      ${e.cost_usd.toFixed(5)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-400">
                      {new Date(e.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-slate-400">
            No research audit events recorded yet.
          </div>
        )}
      </div>
    </div>
  );
};
