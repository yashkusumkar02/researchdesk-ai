import {
  AuthResponse,
  User,
  DocumentItem,
  Collection,
  Conversation,
  ConversationDetail,
  Message,
  AnalyticsDashboardData,
  OverviewMetrics
} from '../types';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api`;

class ApiClient {
  private getToken(): string | null {
    return localStorage.getItem('researchdesk_token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      // Clear token and redirect to login if unauthorized
      localStorage.removeItem('researchdesk_token');
      localStorage.removeItem('researchdesk_user');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
    }

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch {
        // use default error message
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }

  // Auth Endpoints
  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async getMe(): Promise<User> {
    return this.request<User>('/auth/me');
  }

  async logout(): Promise<{ message: string }> {
    return this.request<{ message: string }>('/auth/logout', { method: 'POST' });
  }

  // Documents Endpoints
  async uploadDocument(file: File, collectionId?: string): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('file', file);
    if (collectionId) {
      formData.append('collection_id', collectionId);
    }
    return this.request<DocumentItem>('/documents/upload', {
      method: 'POST',
      body: formData,
    });
  }

  async listDocuments(collectionId?: string): Promise<DocumentItem[]> {
    const query = collectionId ? `?collection_id=${encodeURIComponent(collectionId)}` : '';
    return this.request<DocumentItem[]>(`/documents${query}`);
  }

  async getDocument(documentId: string): Promise<DocumentItem> {
    return this.request<DocumentItem>(`/documents/${documentId}`);
  }

  async deleteDocument(documentId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/documents/${documentId}`, {
      method: 'DELETE',
    });
  }

  async reprocessDocument(documentId: string): Promise<DocumentItem> {
    return this.request<DocumentItem>(`/documents/${documentId}/reprocess`, {
      method: 'POST',
    });
  }

  // Collections Endpoints
  async listCollections(): Promise<Collection[]> {
    return this.request<Collection[]>('/collections');
  }

  async createCollection(name: string, description?: string): Promise<Collection> {
    return this.request<Collection>('/collections', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  }

  async deleteCollection(collectionId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/collections/${collectionId}`, {
      method: 'DELETE',
    });
  }

  // Chat & Conversation Endpoints
  async sendMessage(
    message: string,
    conversationId?: string,
    collectionId?: string
  ): Promise<{
    conversation_id: string;
    message_id: string;
    role: string;
    content: string;
    citations: any[];
    execution_trace: any[];
    is_fallback: boolean;
    created_at: string;
  }> {
    return this.request('/chat', {
      method: 'POST',
      body: JSON.stringify({
        message,
        conversation_id: conversationId,
        collection_id: collectionId,
      }),
    });
  }

  async listConversations(): Promise<Conversation[]> {
    return this.request<Conversation[]>('/conversations');
  }

  async getConversation(conversationId: string): Promise<ConversationDetail> {
    return this.request<ConversationDetail>(`/conversations/${conversationId}`);
  }

  async deleteConversation(conversationId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/conversations/${conversationId}`, {
      method: 'DELETE',
    });
  }

  async renameConversation(conversationId: string, title: string): Promise<Conversation> {
    return this.request<Conversation>(`/conversations/${conversationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  }

  // Analytics Endpoints
  async getAnalyticsDashboard(): Promise<AnalyticsDashboardData> {
    return this.request<AnalyticsDashboardData>('/analytics/dashboard');
  }

  async getOverviewMetrics(): Promise<OverviewMetrics> {
    return this.request<OverviewMetrics>('/analytics/overview');
  }

  // Health
  async getHealth(): Promise<{ status: string; environment: string; version: string }> {
    const res = await fetch(`${API_ORIGIN}/health`);
    return res.json();
  }
}

export const api = new ApiClient();
