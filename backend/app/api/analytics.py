from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.analytics import AnalyticsDashboard, OverviewMetrics
from app.services.analytics_service import AnalyticsService
from app.api.deps import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/dashboard", response_model=AnalyticsDashboard)
def get_analytics_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve full analytics dashboard computed from real user telemetry and research events."""
    return AnalyticsService.get_dashboard_metrics(db, current_user.id)

@router.get("/overview", response_model=OverviewMetrics)
def get_analytics_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve high-level KPI overview statistics."""
    dashboard = AnalyticsService.get_dashboard_metrics(db, current_user.id)
    return dashboard.overview
