from typing import List, Dict, Any, Optional
from pydantic import BaseModel

class OverviewMetrics(BaseModel):
    total_documents: int
    total_queries: int
    total_chunks: int
    total_conversations: int
    avg_latency_ms: float
    total_tokens: int
    estimated_cost_usd: float

class LatencyPoint(BaseModel):
    timestamp: str
    latency_ms: int
    event_type: str

class QueryTrendPoint(BaseModel):
    date: str
    query_count: int

class UploadTrendPoint(BaseModel):
    date: str
    document_count: int

class AnalyticsDashboard(BaseModel):
    overview: OverviewMetrics
    query_trends: List[QueryTrendPoint]
    upload_trends: List[UploadTrendPoint]
    latency_distribution: List[Dict[str, Any]]
    recent_events: List[Dict[str, Any]]
