# 🟢 WORKING: analytics URL patterns with complete routing
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from apps.analytics.views import (
    # Dashboard ViewSets
    DashboardViewSet, DashboardWidgetViewSet,
    # Reporting ViewSets
    ReportViewSet, ReportTemplateViewSet, ScheduledReportViewSet,
    # Metrics ViewSets
    MetricViewSet, MetricValueViewSet
)

app_name = 'analytics'
router = DefaultRouter()

# Dashboard System Routes
router.register(r'dashboards', DashboardViewSet, basename='dashboard')
router.register(r'widgets', DashboardWidgetViewSet, basename='widget')

# Reporting System Routes
router.register(r'reports', ReportViewSet, basename='report')
router.register(r'report-templates', ReportTemplateViewSet, basename='report-template')
router.register(r'scheduled-reports', ScheduledReportViewSet, basename='scheduled-report')

# Metrics System Routes
router.register(r'metrics', MetricViewSet, basename='metric')
router.register(r'metric-values', MetricValueViewSet, basename='metric-value')

urlpatterns = [
    path('analytics/', include(router.urls)),
    
    # Additional custom endpoints can be added here
    # path('analytics/export/dashboard/<int:dashboard_id>/', export_dashboard_view, name='export-dashboard'),
    # path('analytics/reports/bulk-generate/', bulk_generate_reports_view, name='bulk-generate-reports'),
]
