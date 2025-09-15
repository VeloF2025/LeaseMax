"""
Views for Analytics & Reporting module
Provides comprehensive API endpoints for dashboards, reports, and metrics
"""

from django.shortcuts import get_object_or_404
from django.db.models import Q, Count, Avg, Sum
from django.utils import timezone
from django.http import HttpResponse, FileResponse
from django.core.cache import cache
from datetime import datetime, timedelta
from decimal import Decimal
import json
import uuid

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import OrderingFilter, SearchFilter
from django.db import transaction
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page

from apps.core.permissions import TenantAwarePermission, IsTenantManagerOrAbove

from apps.analytics.models import (
    # Dashboard System
    Dashboard, DashboardWidget,
    # Reporting System
    ReportTemplate, Report, ScheduledReport,
    # Metrics System
    MetricDefinition, MetricValue
)

from apps.analytics.serializers import (
    # Dashboard System
    DashboardSerializer, DashboardWidgetSerializer,
    # Reporting System
    ReportTemplateSerializer, ReportSerializer, ScheduledReportSerializer,
    # Metrics System
    MetricDefinitionSerializer, MetricValueSerializer, MetricSerializer,
    # Chart Data
    ChartDataSerializer
)


# =============================================================================
# DASHBOARD VIEWSETS
# =============================================================================

class DashboardViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing dashboards with widgets and layouts.
    """
    serializer_class = DashboardSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['dashboard_type', 'is_default', 'is_public', 'owner']
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'created_at', 'last_viewed', 'view_count']
    ordering = ['-last_viewed', '-created_at']
    
    def get_queryset(self):
        """Filter dashboards by tenant and access permissions."""
        user = self.request.user
        base_queryset = Dashboard.objects.filter(tenant=self.request.tenant)
        
        # Admin users see all dashboards
        if user.role in ['super_admin', 'tenant_admin']:
            return base_queryset.prefetch_related('widgets', 'shared_with_users')
        
        # Regular users see their own dashboards and shared ones
        return base_queryset.filter(
            Q(owner=user) |
            Q(is_public=True) |
            Q(shared_with_users=user) |
            Q(shared_with_roles__contains=user.role)
        ).prefetch_related('widgets', 'shared_with_users').distinct()
    
    def perform_create(self, serializer):
        """Set owner and tenant when creating dashboard."""
        serializer.save(owner=self.request.user, tenant=self.request.tenant)
    
    def retrieve(self, request, *args, **kwargs):
        """Retrieve dashboard and increment view count."""
        instance = self.get_object()
        
        # Update view statistics
        instance.view_count += 1
        instance.last_viewed = timezone.now()
        instance.save(update_fields=['view_count', 'last_viewed'])
        
        serializer = self.get_serializer(instance)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def duplicate_dashboard(self, request, pk=None):
        """Create a copy of the dashboard."""
        dashboard = self.get_object()
        
        try:
            cloned = dashboard.clone(request.user)
            serializer = self.get_serializer(cloned)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response(
                {'error': f'Failed to duplicate dashboard: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'])
    def share_dashboard(self, request, pk=None):
        """Share dashboard with users or roles."""
        dashboard = self.get_object()
        
        # Check if user can share this dashboard
        if dashboard.owner != request.user and not request.user.role in ['super_admin', 'tenant_admin']:
            return Response(
                {'error': 'Only dashboard owner or admin can share dashboards'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        user_ids = request.data.get('user_ids', [])
        roles = request.data.get('roles', [])
        is_public = request.data.get('is_public', False)
        
        # Update sharing settings
        if user_ids:
            dashboard.shared_with_users.set(user_ids)
        
        if roles:
            dashboard.shared_with_roles = roles
        
        dashboard.is_public = is_public
        dashboard.save()
        
        serializer = self.get_serializer(dashboard)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def export_dashboard(self, request, pk=None):
        """Export dashboard configuration as JSON."""
        dashboard = self.get_object()
        
        export_data = {
            'name': dashboard.name,
            'description': dashboard.description,
            'dashboard_type': dashboard.dashboard_type,
            'layout': dashboard.layout,
            'refresh_interval': dashboard.refresh_interval,
            'cache_duration': dashboard.cache_duration,
            'widgets': []
        }
        
        # Export widget configurations
        for widget in dashboard.widgets.all():
            widget_data = {
                'title': widget.title,
                'widget_type': widget.widget_type,
                'chart_type': widget.chart_type,
                'data_source': widget.data_source,
                'query': widget.query,
                'filters': widget.filters,
                'position': widget.position,
                'configuration': widget.configuration,
                'colors': widget.colors,
                'is_interactive': widget.is_interactive,
                'drill_down_enabled': widget.drill_down_enabled,
                'export_enabled': widget.export_enabled
            }
            export_data['widgets'].append(widget_data)
        
        response = HttpResponse(
            json.dumps(export_data, indent=2),
            content_type='application/json'
        )
        response['Content-Disposition'] = f'attachment; filename="{dashboard.name}.json"'
        return response
    
    @action(detail=False, methods=['get'])
    def my_dashboards(self, request):
        """Get current user's dashboards."""
        dashboards = Dashboard.objects.filter(
            tenant=request.tenant,
            owner=request.user
        ).prefetch_related('widgets')
        
        serializer = self.get_serializer(dashboards, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def shared_with_me(self, request):
        """Get dashboards shared with current user."""
        dashboards = Dashboard.objects.filter(
            tenant=request.tenant
        ).filter(
            Q(shared_with_users=request.user) |
            Q(shared_with_roles__contains=request.user.role) |
            Q(is_public=True)
        ).exclude(owner=request.user).prefetch_related('widgets')
        
        serializer = self.get_serializer(dashboards, many=True)
        return Response(serializer.data)


class DashboardWidgetViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing dashboard widgets.
    """
    serializer_class = DashboardWidgetSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['dashboard', 'widget_type', 'chart_type']
    ordering_fields = ['position', 'created_at']
    ordering = ['position']
    
    def get_queryset(self):
        """Filter widgets by tenant and dashboard access."""
        user = self.request.user
        
        # Get accessible dashboards
        accessible_dashboards = Dashboard.objects.filter(
            tenant=self.request.tenant
        ).filter(
            Q(owner=user) |
            Q(is_public=True) |
            Q(shared_with_users=user) |
            Q(shared_with_roles__contains=user.role)
        )
        
        return DashboardWidget.objects.filter(
            tenant=self.request.tenant,
            dashboard__in=accessible_dashboards
        )
    
    def perform_create(self, serializer):
        """Set tenant when creating widget."""
        serializer.save(tenant=self.request.tenant)
    
    @action(detail=True, methods=['get'])
    @method_decorator(cache_page(60))  # Cache for 1 minute
    def data(self, request, pk=None):
        """Get widget data based on its configuration."""
        widget = self.get_object()
        
        try:
            # This would integrate with the ChartService
            from apps.analytics.services import ChartService
            chart_service = ChartService()
            
            data = chart_service.get_widget_data(widget, request.user)
            
            return Response({
                'widget_id': widget.id,
                'title': widget.title,
                'type': widget.widget_type,
                'data': data,
                'last_updated': timezone.now().isoformat()
            })
        
        except Exception as e:
            return Response(
                {'error': f'Failed to load widget data: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


# =============================================================================
# REPORTING VIEWSETS
# =============================================================================

class ReportViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing reports with generation and export capabilities.
    """
    serializer_class = ReportSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['template', 'status', 'output_format', 'requested_by']
    search_fields = ['name']
    ordering_fields = ['requested_at', 'completed_at', 'name']
    ordering = ['-requested_at']
    
    def get_queryset(self):
        """Filter reports by tenant."""
        return Report.objects.filter(tenant=self.request.tenant)
    
    def perform_create(self, serializer):
        """Set tenant and requester when creating report."""
        serializer.save(
            requested_by=self.request.user,
            tenant=self.request.tenant,
            report_id=uuid.uuid4()
        )
    
    @action(detail=False, methods=['post'])
    def generate_report(self, request):
        """Generate a new report from template."""
        template_id = request.data.get('template_id')
        parameters = request.data.get('parameters', {})
        output_format = request.data.get('output_format', 'pdf')
        
        if not template_id:
            return Response(
                {'error': 'Template ID is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            template = ReportTemplate.objects.get(
                id=template_id,
                tenant=request.tenant
            )
            
            # Check permissions
            if not template.is_public and template.allowed_roles:
                if request.user.role not in template.allowed_roles:
                    return Response(
                        {'error': 'Insufficient permissions to generate this report'},
                        status=status.HTTP_403_FORBIDDEN
                    )
            
            # Create report instance
            report = Report.objects.create(
                tenant=request.tenant,
                template=template,
                name=f"{template.name} - {timezone.now().strftime('%Y-%m-%d %H:%M')}",
                parameters=parameters,
                output_format=output_format,
                requested_by=request.user,
                report_id=uuid.uuid4()
            )
            
            # Queue report generation
            from apps.analytics.services import ReportGenerationService
            generation_service = ReportGenerationService()
            generation_service.queue_report_generation(report)
            
            serializer = self.get_serializer(report)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        except ReportTemplate.DoesNotExist:
            return Response(
                {'error': 'Template not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to generate report: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=False, methods=['post'])
    def schedule_report(self, request):
        """Schedule a report for automated generation."""
        serializer = ScheduledReportSerializer(data=request.data)
        if serializer.is_valid():
            scheduled_report = serializer.save(tenant=request.tenant)
            return Response(
                ScheduledReportSerializer(scheduled_report).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['get'])
    def export_report(self, request, pk=None):
        """Download generated report file."""
        report = self.get_object()
        
        if report.status != 'completed':
            return Response(
                {'error': 'Report is not ready for download'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not report.file_path:
            return Response(
                {'error': 'Report file not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        try:
            # This would serve the actual file
            response = FileResponse(
                open(report.file_path, 'rb'),
                content_type='application/octet-stream'
            )
            response['Content-Disposition'] = f'attachment; filename="{report.name}.{report.output_format}"'
            return response
        
        except FileNotFoundError:
            return Response(
                {'error': 'Report file not found on disk'},
                status=status.HTTP_404_NOT_FOUND
            )
    
    @action(detail=True, methods=['post'])
    def email_report(self, request, pk=None):
        """Email completed report to specified recipients."""
        report = self.get_object()
        
        if report.status != 'completed':
            return Response(
                {'error': 'Report is not ready for emailing'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        recipients = request.data.get('recipients', [])
        if not recipients:
            return Response(
                {'error': 'Recipients list is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # This would integrate with email service
            from apps.analytics.services import ReportGenerationService
            generation_service = ReportGenerationService()
            generation_service.email_report(report, recipients)
            
            return Response({'message': 'Report emailed successfully'})
        
        except Exception as e:
            return Response(
                {'error': f'Failed to email report: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ReportTemplateViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing report templates.
    """
    serializer_class = ReportTemplateSerializer
    permission_classes = [IsAuthenticated, IsTenantManagerOrAbove]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['category', 'is_public']
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'category', 'usage_count', 'created_at']
    ordering = ['name']
    
    def get_queryset(self):
        """Filter templates by tenant."""
        return ReportTemplate.objects.filter(tenant=self.request.tenant)
    
    def perform_create(self, serializer):
        """Set tenant when creating template."""
        serializer.save(tenant=self.request.tenant)


class ScheduledReportViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing scheduled reports.
    """
    serializer_class = ScheduledReportSerializer
    permission_classes = [IsAuthenticated, IsTenantManagerOrAbove]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['template', 'frequency', 'is_active']
    search_fields = ['name']
    ordering_fields = ['name', 'next_run', 'last_run']
    ordering = ['next_run']
    
    def get_queryset(self):
        """Filter scheduled reports by tenant."""
        return ScheduledReport.objects.filter(tenant=self.request.tenant)
    
    def perform_create(self, serializer):
        """Set tenant when creating scheduled report."""
        serializer.save(tenant=self.request.tenant)


# =============================================================================
# METRICS VIEWSETS
# =============================================================================

class MetricViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing metrics with tracking and trend analysis.
    """
    serializer_class = MetricDefinitionSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['category', 'metric_type', 'is_active', 'is_key_metric']
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'category', 'created_at']
    ordering = ['name']
    
    def get_queryset(self):
        """Filter metrics by tenant."""
        return MetricDefinition.objects.filter(tenant=self.request.tenant)
    
    def perform_create(self, serializer):
        """Set tenant when creating metric."""
        serializer.save(tenant=self.request.tenant)
    
    @action(detail=True, methods=['post'])
    def track_metric(self, request, pk=None):
        """Record a new metric value."""
        metric = self.get_object()
        
        value = request.data.get('value')
        timestamp = request.data.get('timestamp')
        dimensions = request.data.get('dimensions', {})
        
        if value is None:
            return Response(
                {'error': 'Value is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Parse timestamp or use current time
            if timestamp:
                timestamp = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
            else:
                timestamp = timezone.now()
            
            # Calculate period based on aggregation_period
            period_start, period_end = self._calculate_period(timestamp, metric.aggregation_period)
            
            # Get previous value for comparison
            previous_value = MetricValue.objects.filter(
                metric=metric,
                timestamp__lt=timestamp
            ).order_by('-timestamp').first()
            
            change_percentage = None
            if previous_value and previous_value.value != 0:
                change_percentage = ((Decimal(value) - previous_value.value) / previous_value.value) * 100
            
            # Create metric value
            metric_value = MetricValue.objects.create(
                tenant=request.tenant,
                metric=metric,
                value=Decimal(value),
                timestamp=timestamp,
                period_start=period_start,
                period_end=period_end,
                dimensions=dimensions,
                previous_value=previous_value.value if previous_value else None,
                change_percentage=change_percentage
            )
            
            # Calculate status
            metric_value.calculate_status()
            metric_value.save()
            
            serializer = MetricValueSerializer(metric_value)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        except Exception as e:
            return Response(
                {'error': f'Failed to track metric: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['get'])
    def get_trends(self, request, pk=None):
        """Get metric trends over time."""
        metric = self.get_object()
        
        # Get time range parameters
        days = int(request.query_params.get('days', 30))
        end_date = timezone.now()
        start_date = end_date - timedelta(days=days)
        
        # Get metric values in range
        values = MetricValue.objects.filter(
            metric=metric,
            timestamp__gte=start_date,
            timestamp__lte=end_date
        ).order_by('timestamp')
        
        # Prepare trend data
        trend_data = {
            'metric_name': metric.name,
            'period': f'Last {days} days',
            'values': MetricValueSerializer(values, many=True).data,
            'summary': {
                'count': values.count(),
                'latest': str(values.last().value) if values.last() else None,
                'average': str(values.aggregate(avg=Avg('value'))['avg'] or 0),
                'min': str(values.aggregate(min=Min('value'))['min'] or 0),
                'max': str(values.aggregate(max=Max('value'))['max'] or 0)
            }
        }
        
        return Response(trend_data)
    
    @action(detail=True, methods=['get'])
    def compare_periods(self, request, pk=None):
        """Compare metric values between two periods."""
        metric = self.get_object()
        
        # Get period parameters
        period1_start = request.query_params.get('period1_start')
        period1_end = request.query_params.get('period1_end')
        period2_start = request.query_params.get('period2_start')
        period2_end = request.query_params.get('period2_end')
        
        if not all([period1_start, period1_end, period2_start, period2_end]):
            return Response(
                {'error': 'All period parameters are required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Parse dates
            p1_start = datetime.fromisoformat(period1_start.replace('Z', '+00:00'))
            p1_end = datetime.fromisoformat(period1_end.replace('Z', '+00:00'))
            p2_start = datetime.fromisoformat(period2_start.replace('Z', '+00:00'))
            p2_end = datetime.fromisoformat(period2_end.replace('Z', '+00:00'))
            
            # Get values for each period
            period1_values = MetricValue.objects.filter(
                metric=metric,
                timestamp__gte=p1_start,
                timestamp__lte=p1_end
            )
            
            period2_values = MetricValue.objects.filter(
                metric=metric,
                timestamp__gte=p2_start,
                timestamp__lte=p2_end
            )
            
            # Calculate aggregates
            p1_stats = period1_values.aggregate(
                count=Count('id'),
                avg=Avg('value'),
                sum=Sum('value')
            )
            
            p2_stats = period2_values.aggregate(
                count=Count('id'),
                avg=Avg('value'),
                sum=Sum('value')
            )
            
            # Calculate changes
            comparison = {
                'metric_name': metric.name,
                'period1': {
                    'start': period1_start,
                    'end': period1_end,
                    'stats': p1_stats
                },
                'period2': {
                    'start': period2_start,
                    'end': period2_end,
                    'stats': p2_stats
                },
                'changes': {}
            }
            
            # Calculate percentage changes
            if p1_stats['avg'] and p2_stats['avg']:
                avg_change = ((p2_stats['avg'] - p1_stats['avg']) / p1_stats['avg']) * 100
                comparison['changes']['average'] = round(avg_change, 2)
            
            if p1_stats['sum'] and p2_stats['sum']:
                sum_change = ((p2_stats['sum'] - p1_stats['sum']) / p1_stats['sum']) * 100
                comparison['changes']['total'] = round(sum_change, 2)
            
            return Response(comparison)
        
        except Exception as e:
            return Response(
                {'error': f'Failed to compare periods: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['get'])
    def forecast(self, request, pk=None):
        """Generate simple forecast for metric values."""
        metric = self.get_object()
        
        # Get historical data (last 90 days)
        ninety_days_ago = timezone.now() - timedelta(days=90)
        historical_values = MetricValue.objects.filter(
            metric=metric,
            timestamp__gte=ninety_days_ago
        ).order_by('timestamp')
        
        if historical_values.count() < 10:
            return Response(
                {'error': 'Insufficient historical data for forecasting'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Simple linear trend calculation
            values = [float(v.value) for v in historical_values]
            timestamps = [(v.timestamp - historical_values.first().timestamp).total_seconds() for v in historical_values]
            
            # Calculate linear regression
            n = len(values)
            sum_x = sum(timestamps)
            sum_y = sum(values)
            sum_xy = sum(x * y for x, y in zip(timestamps, values))
            sum_x2 = sum(x * x for x in timestamps)
            
            slope = (n * sum_xy - sum_x * sum_y) / (n * sum_x2 - sum_x * sum_x)
            intercept = (sum_y - slope * sum_x) / n
            
            # Generate forecast for next 30 days
            forecast_data = []
            base_timestamp = historical_values.last().timestamp
            
            for i in range(1, 31):
                future_date = base_timestamp + timedelta(days=i)
                future_seconds = (future_date - historical_values.first().timestamp).total_seconds()
                forecast_value = slope * future_seconds + intercept
                
                forecast_data.append({
                    'date': future_date.isoformat(),
                    'forecast_value': round(forecast_value, 2),
                    'confidence': max(0, min(100, 95 - (i * 2)))  # Decreasing confidence
                })
            
            return Response({
                'metric_name': metric.name,
                'historical_period': f'{ninety_days_ago.date()} to {timezone.now().date()}',
                'historical_count': historical_values.count(),
                'trend_slope': round(slope, 4),
                'forecast_period': '30 days',
                'forecast_data': forecast_data
            })
        
        except Exception as e:
            return Response(
                {'error': f'Failed to generate forecast: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def _calculate_period(self, timestamp, aggregation_period):
        """Calculate period boundaries based on aggregation period."""
        if aggregation_period == 'hourly':
            start = timestamp.replace(minute=0, second=0, microsecond=0)
            end = start + timedelta(hours=1)
        elif aggregation_period == 'daily':
            start = timestamp.replace(hour=0, minute=0, second=0, microsecond=0)
            end = start + timedelta(days=1)
        elif aggregation_period == 'weekly':
            days_since_monday = timestamp.weekday()
            start = timestamp.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days_since_monday)
            end = start + timedelta(weeks=1)
        elif aggregation_period == 'monthly':
            start = timestamp.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            if start.month == 12:
                end = start.replace(year=start.year + 1, month=1)
            else:
                end = start.replace(month=start.month + 1)
        else:  # realtime
            start = timestamp
            end = timestamp
        
        return start, end


class MetricValueViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only ViewSet for metric values.
    """
    serializer_class = MetricValueSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['metric', 'status']
    ordering_fields = ['timestamp', 'value']
    ordering = ['-timestamp']
    
    def get_queryset(self):
        """Filter metric values by tenant."""
        return MetricValue.objects.filter(tenant=self.request.tenant)


# Import required for the _calculate_period method
from django.db.models import Min, Max