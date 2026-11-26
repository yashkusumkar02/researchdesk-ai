from typing import Dict, Any, List
from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.document import Document
from app.models.conversation import Conversation
from app.models.research_event import ResearchEvent
from app.schemas.analytics import (
    OverviewMetrics,
    QueryTrendPoint,
    UploadTrendPoint,
    AnalyticsDashboard
)

class AnalyticsService:
    @staticmethod
    def get_dashboard_metrics(db: Session, user_id: str) -> AnalyticsDashboard:
        # 1. Total Documents & Total Chunks
        docs = db.query(Document).filter(Document.user_id == user_id).all()
        total_documents = len(docs)
        total_chunks = sum(d.chunk_count for d in docs)

        # 2. Total Conversations
        total_conversations = db.query(Conversation).filter(Conversation.user_id == user_id).count()

        # 3. Research Events
        events = db.query(ResearchEvent).filter(ResearchEvent.user_id == user_id).order_by(ResearchEvent.created_at.desc()).all()
        total_queries = len(events)

        if events:
            avg_latency = sum(e.latency_ms for e in events) / len(events)
            total_tokens = sum(e.prompt_tokens + e.completion_tokens for e in events)
            total_cost = sum(e.estimated_cost_usd for e in events)
        else:
            avg_latency = 0.0
            total_tokens = 0
            total_cost = 0.0

        overview = OverviewMetrics(
            total_documents=total_documents,
            total_queries=total_queries,
            total_chunks=total_chunks,
            total_conversations=total_conversations,
            avg_latency_ms=round(avg_latency, 2),
            total_tokens=total_tokens,
            estimated_cost_usd=round(total_cost, 5)
        )

        # 4. Query Trends (Aggregated by Date)
        query_by_date = defaultdict(int)
        for e in events:
            d_str = e.created_at.strftime("%Y-%m-%d")
            query_by_date[d_str] += 1
        query_trends = [
            QueryTrendPoint(date=k, query_count=v)
            for k, v in sorted(query_by_date.items())
        ]

        # 5. Upload Trends (Aggregated by Date)
        upload_by_date = defaultdict(int)
        for d in docs:
            d_str = d.created_at.strftime("%Y-%m-%d")
            upload_by_date[d_str] += 1
        upload_trends = [
            UploadTrendPoint(date=k, document_count=v)
            for k, v in sorted(upload_by_date.items())
        ]

        # 6. Latency Distribution (Buckets)
        buckets = {"< 1s": 0, "1s - 3s": 0, "3s - 6s": 0, "> 6s": 0}
        for e in events:
            lat = e.latency_ms
            if lat < 1000:
                buckets["< 1s"] += 1
            elif lat <= 3000:
                buckets["1s - 3s"] += 1
            elif lat <= 6000:
                buckets["3s - 6s"] += 1
            else:
                buckets["> 6s"] += 1

        latency_distribution = [
            {"range": k, "count": v}
            for k, v in buckets.items()
        ]

        # 7. Recent Events
        recent_events = [
            {
                "id": e.id,
                "event_type": e.event_type,
                "latency_ms": e.latency_ms,
                "tokens": e.prompt_tokens + e.completion_tokens,
                "cost_usd": e.estimated_cost_usd,
                "created_at": e.created_at.isoformat(),
                "metadata": e.event_metadata
            }
            for e in events[:10]
        ]

        return AnalyticsDashboard(
            overview=overview,
            query_trends=query_trends,
            upload_trends=upload_trends,
            latency_distribution=latency_distribution,
            recent_events=recent_events
        )
