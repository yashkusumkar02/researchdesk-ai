export interface User {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  name: string;
  email: string;
}

export interface Collection {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  user_id: string;
  collection_id?: string;
  filename: string;
  file_size: number;
  page_count: number;
  chunk_count: number;
  status: 'Uploaded' | 'Processing' | 'Completed' | 'Failed';
  status_message?: string;
  created_at: string;
  updated_at: string;
}

export interface Citation {
  chunk_id: string;
  document_id: string;
  source_filename: string;
  page_number: number;
  text_snippet: string;
  relevance_score?: number;
}

export interface AgentStepTrace {
  step_name: string;
  description: string;
  duration_ms: number;
  details?: Record<string, any>;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations: Citation[];
  execution_trace: AgentStepTrace[];
  created_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  collection_id?: string;
  title: string;
  message_count: number;
  first_question?: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export interface OverviewMetrics {
  total_documents: number;
  total_queries: number;
  total_chunks: number;
  total_conversations: number;
  avg_latency_ms: number;
  total_tokens: number;
  estimated_cost_usd: number;
}

export interface QueryTrendPoint {
  date: string;
  query_count: number;
}

export interface UploadTrendPoint {
  date: string;
  document_count: number;
}

export interface LatencyDistributionPoint {
  range: string;
  count: number;
}

export interface RecentEvent {
  id: string;
  event_type: string;
  latency_ms: number;
  tokens: number;
  cost_usd: number;
  created_at: string;
  metadata?: Record<string, any>;
}

export interface AnalyticsDashboardData {
  overview: OverviewMetrics;
  query_trends: QueryTrendPoint[];
  upload_trends: UploadTrendPoint[];
  latency_distribution: LatencyDistributionPoint[];
  recent_events: RecentEvent[];
}
