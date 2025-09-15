"""
Serializers for Analytics & Reporting module
Provides comprehensive API serialization for dashboards, reports, and metrics
"""

from rest_framework import serializers
from django.contrib.auth import get_user_model
from decimal import Decimal
from datetime import datetime, timedelta
from django.utils import timezone

from apps.analytics.models import (
    # Dashboard System
    Dashboard, DashboardWidget,
    # Reporting System
    ReportTemplate, Report, ScheduledReport,
    # Metrics System
    MetricDefinition, MetricValue
)

User = get_user_model()


# =============================================================================
# DASHBOARD SERIALIZERS
# =============================================================================

class DashboardWidgetSerializer(serializers.ModelSerializer):
    """Serializer for DashboardWidget model."""
    
    class Meta:
        model = DashboardWidget
        fields = [
            'id', 'title', 'widget_type', 'chart_type', 'data_source',
            'query', 'filters', 'position', 'configuration', 'colors',
            'is_interactive', 'drill_down_enabled', 'export_enabled',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def validate_position(self, value):
        """Validate widget position has required fields."""
        required_fields = ['x', 'y', 'w', 'h']
        if not all(field in value for field in required_fields):
            raise serializers.ValidationError(
                f"Position must contain: {', '.join(required_fields)}"
            )
        
        # Validate numeric values
        for field in required_fields:
            if not isinstance(value[field], int) or value[field] < 0:
                raise serializers.ValidationError(
                    f"Position {field} must be a non-negative integer"
                )
        
        return value
    
    def validate(self, data):
        """Validate widget configuration."""
        widget_type = data.get('widget_type')
        chart_type = data.get('chart_type')
        
        # Chart widgets must have chart_type
        if widget_type == 'chart' and not chart_type:
            raise serializers.ValidationError(
                "Chart widgets must specify a chart_type"
            )
        
        # Non-chart widgets shouldn't have chart_type
        if widget_type != 'chart' and chart_type:
            data['chart_type'] = ''
        
        return data


class DashboardSerializer(serializers.ModelSerializer):
    """Serializer for Dashboard model with widgets and layout."""
    
    widgets = DashboardWidgetSerializer(many=True, read_only=True)
    owner_name = serializers.CharField(source='owner.get_full_name', read_only=True)
    widget_count = serializers.SerializerMethodField()
    last_viewed_formatted = serializers.SerializerMethodField()
    
    class Meta:
        model = Dashboard
        fields = [
            'id', 'name', 'description', 'dashboard_type', 'owner', 'owner_name',
            'is_default', 'is_system', 'layout', 'is_public', 'shared_with_users',
            'shared_with_roles', 'refresh_interval', 'cache_duration',
            'view_count', 'last_viewed', 'last_viewed_formatted', 'widgets',
            'widget_count', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'owner_name', 'widget_count', 'last_viewed_formatted',
            'view_count', 'last_viewed', 'created_at', 'updated_at'
        ]
    
    def get_widget_count(self, obj):
        """Get the number of widgets on this dashboard."""
        return obj.widgets.count()
    
    def get_last_viewed_formatted(self, obj):
        """Get formatted last viewed timestamp."""
        if not obj.last_viewed:
            return None
        return obj.last_viewed.strftime('%Y-%m-%d %H:%M:%S')
    
    def validate_refresh_interval(self, value):
        """Validate refresh interval is reasonable."""
        if value < 30:  # Minimum 30 seconds
            raise serializers.ValidationError(
                "Refresh interval must be at least 30 seconds"
            )
        if value > 86400:  # Maximum 24 hours
            raise serializers.ValidationError(
                "Refresh interval cannot exceed 24 hours"
            )
        return value
    
    def validate_cache_duration(self, value):
        """Validate cache duration is reasonable."""
        if value < 0:
            raise serializers.ValidationError(
                "Cache duration cannot be negative"
            )
        if value > 3600:  # Maximum 1 hour
            raise serializers.ValidationError(
                "Cache duration cannot exceed 1 hour"
            )
        return value


# =============================================================================
# REPORTING SERIALIZERS
# =============================================================================

class ReportTemplateSerializer(serializers.ModelSerializer):
    """Serializer for ReportTemplate model."""
    
    parameter_count = serializers.SerializerMethodField()
    section_count = serializers.SerializerMethodField()
    last_generated_formatted = serializers.SerializerMethodField()
    
    class Meta:
        model = ReportTemplate
        fields = [
            'id', 'name', 'description', 'category', 'base_query', 'parameters',
            'sections', 'output_formats', 'default_format', 'layout_template',
            'is_public', 'allowed_roles', 'usage_count', 'last_generated',
            'last_generated_formatted', 'parameter_count', 'section_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'usage_count', 'last_generated', 'last_generated_formatted',
            'parameter_count', 'section_count', 'created_at', 'updated_at'
        ]
    
    def get_parameter_count(self, obj):
        """Get the number of parameters."""
        return len(obj.parameters) if obj.parameters else 0
    
    def get_section_count(self, obj):
        """Get the number of sections."""
        return len(obj.sections) if obj.sections else 0
    
    def get_last_generated_formatted(self, obj):
        """Get formatted last generated timestamp."""
        if not obj.last_generated:
            return None
        return obj.last_generated.strftime('%Y-%m-%d %H:%M:%S')
    
    def validate_parameters(self, value):
        """Validate parameter definitions."""
        if not isinstance(value, list):
            raise serializers.ValidationError("Parameters must be a list")
        
        required_fields = ['name', 'type', 'label']
        for i, param in enumerate(value):
            if not isinstance(param, dict):
                raise serializers.ValidationError(
                    f"Parameter {i} must be a dictionary"
                )
            
            for field in required_fields:
                if field not in param:
                    raise serializers.ValidationError(
                        f"Parameter {i} missing required field: {field}"
                    )
        
        return value
    
    def validate_sections(self, value):
        """Validate section definitions."""
        if not isinstance(value, list):
            raise serializers.ValidationError("Sections must be a list")
        
        for i, section in enumerate(value):
            if not isinstance(section, dict):
                raise serializers.ValidationError(
                    f"Section {i} must be a dictionary"
                )
            
            if 'name' not in section:
                raise serializers.ValidationError(
                    f"Section {i} missing required field: name"
                )
        
        return value


class ReportSerializer(serializers.ModelSerializer):
    """Serializer for Report model with generation capabilities."""
    
    template_name = serializers.CharField(source='template.name', read_only=True)
    requested_by_name = serializers.CharField(source='requested_by.get_full_name', read_only=True)
    duration = serializers.SerializerMethodField()
    file_size_formatted = serializers.SerializerMethodField()
    
    class Meta:
        model = Report
        fields = [
            'id', 'report_id', 'template', 'template_name', 'name', 'parameters',
            'requested_by', 'requested_by_name', 'status', 'output_format',
            'file_path', 'file_size', 'file_size_formatted', 'requested_at',
            'started_at', 'completed_at', 'expires_at', 'record_count',
            'execution_time', 'duration', 'error_message', 'retry_count'
        ]
        read_only_fields = [
            'id', 'report_id', 'template_name', 'requested_by_name', 'status',
            'file_path', 'file_size', 'file_size_formatted', 'requested_at',
            'started_at', 'completed_at', 'record_count', 'execution_time',
            'duration', 'error_message', 'retry_count'
        ]
    
    def get_duration(self, obj):
        """Calculate report generation duration."""
        if obj.started_at and obj.completed_at:
            duration = obj.completed_at - obj.started_at
            return str(duration).split('.')[0]  # Remove microseconds
        return None
    
    def get_file_size_formatted(self, obj):
        """Format file size in human readable format."""
        if not obj.file_size:
            return None
        
        size = obj.file_size
        for unit in ['B', 'KB', 'MB', 'GB']:
            if size < 1024:
                return f"{size:.1f} {unit}"
            size /= 1024
        return f"{size:.1f} TB"


class ScheduledReportSerializer(serializers.ModelSerializer):
    """Serializer for ScheduledReport model with scheduling logic."""
    
    template_name = serializers.CharField(source='template.name', read_only=True)
    recipient_count = serializers.SerializerMethodField()
    email_count = serializers.SerializerMethodField()
    next_run_formatted = serializers.SerializerMethodField()
    last_run_formatted = serializers.SerializerMethodField()
    
    class Meta:
        model = ScheduledReport
        fields = [
            'id', 'template', 'template_name', 'name', 'frequency',
            'schedule_config', 'timezone', 'parameters', 'recipients',
            'email_addresses', 'output_formats', 'is_active', 'last_run',
            'last_run_formatted', 'next_run', 'next_run_formatted',
            'run_count', 'failure_count', 'recipient_count', 'email_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'template_name', 'last_run', 'last_run_formatted',
            'next_run', 'next_run_formatted', 'run_count', 'failure_count',
            'recipient_count', 'email_count', 'created_at', 'updated_at'
        ]
    
    def get_recipient_count(self, obj):
        """Get the number of user recipients."""
        return obj.recipients.count()
    
    def get_email_count(self, obj):
        """Get the number of email addresses."""
        return len(obj.email_addresses) if obj.email_addresses else 0
    
    def get_next_run_formatted(self, obj):
        """Get formatted next run timestamp."""
        if not obj.next_run:
            return None
        return obj.next_run.strftime('%Y-%m-%d %H:%M:%S %Z')
    
    def get_last_run_formatted(self, obj):
        """Get formatted last run timestamp."""
        if not obj.last_run:
            return None
        return obj.last_run.strftime('%Y-%m-%d %H:%M:%S %Z')
    
    def create(self, validated_data):
        """Create scheduled report and calculate next run."""
        recipients_data = validated_data.pop('recipients', [])
        instance = super().create(validated_data)
        
        if recipients_data:
            instance.recipients.set(recipients_data)
        
        # Calculate initial next run
        instance.calculate_next_run()
        return instance


# =============================================================================
# METRICS SERIALIZERS
# =============================================================================

class MetricDefinitionSerializer(serializers.ModelSerializer):
    """Serializer for MetricDefinition model."""
    
    value_count = serializers.SerializerMethodField()
    latest_value = serializers.SerializerMethodField()
    status_distribution = serializers.SerializerMethodField()
    
    class Meta:
        model = MetricDefinition
        fields = [
            'id', 'name', 'description', 'category', 'metric_type',
            'calculation_query', 'aggregation_period', 'target_value',
            'warning_threshold', 'critical_threshold', 'unit', 'format_string',
            'is_active', 'is_key_metric', 'value_count', 'latest_value',
            'status_distribution', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'value_count', 'latest_value', 'status_distribution',
            'created_at', 'updated_at'
        ]
    
    def get_value_count(self, obj):
        """Get the number of metric values."""
        return obj.values.count()
    
    def get_latest_value(self, obj):
        """Get the latest metric value."""
        latest = obj.values.order_by('-timestamp').first()
        if latest:
            return {
                'value': str(latest.value),
                'timestamp': latest.timestamp.isoformat(),
                'status': latest.status
            }
        return None
    
    def get_status_distribution(self, obj):
        """Get distribution of value statuses."""
        from django.db.models import Count
        
        distribution = obj.values.values('status').annotate(
            count=Count('id')
        ).order_by('status')
        
        return {item['status'] or 'normal': item['count'] for item in distribution}


class MetricValueSerializer(serializers.ModelSerializer):
    """Serializer for MetricValue model."""
    
    metric_name = serializers.CharField(source='metric.name', read_only=True)
    metric_unit = serializers.CharField(source='metric.unit', read_only=True)
    formatted_value = serializers.SerializerMethodField()
    change_indicator = serializers.SerializerMethodField()
    
    class Meta:
        model = MetricValue
        fields = [
            'id', 'metric', 'metric_name', 'metric_unit', 'value',
            'formatted_value', 'timestamp', 'period_start', 'period_end',
            'dimensions', 'previous_value', 'change_percentage',
            'change_indicator', 'status'
        ]
        read_only_fields = [
            'id', 'metric_name', 'metric_unit', 'formatted_value',
            'change_indicator', 'status'
        ]
    
    def get_formatted_value(self, obj):
        """Get formatted value using metric format string."""
        if obj.metric.format_string:
            try:
                return obj.metric.format_string.format(obj.value)
            except:
                pass
        
        return f"{obj.value}{' ' + obj.metric.unit if obj.metric.unit else ''}"
    
    def get_change_indicator(self, obj):
        """Get change trend indicator."""
        if obj.change_percentage is None:
            return 'neutral'
        
        if obj.change_percentage > 5:
            return 'up_significant'
        elif obj.change_percentage > 0:
            return 'up_slight'
        elif obj.change_percentage < -5:
            return 'down_significant'
        elif obj.change_percentage < 0:
            return 'down_slight'
        else:
            return 'neutral'


class MetricSerializer(serializers.ModelSerializer):
    """Combined serializer for metric tracking."""
    
    definition = MetricDefinitionSerializer(read_only=True)
    recent_values = serializers.SerializerMethodField()
    trend = serializers.SerializerMethodField()
    
    class Meta:
        model = MetricDefinition
        fields = ['definition', 'recent_values', 'trend']
    
    def get_recent_values(self, obj):
        """Get recent metric values."""
        values = obj.values.order_by('-timestamp')[:10]
        return MetricValueSerializer(values, many=True).data
    
    def get_trend(self, obj):
        """Calculate metric trend."""
        from django.db.models import Avg
        
        # Get last 30 days of values
        thirty_days_ago = timezone.now() - timedelta(days=30)
        recent_avg = obj.values.filter(
            timestamp__gte=thirty_days_ago
        ).aggregate(avg=Avg('value'))['avg']
        
        # Get previous 30 days for comparison
        sixty_days_ago = timezone.now() - timedelta(days=60)
        previous_avg = obj.values.filter(
            timestamp__gte=sixty_days_ago,
            timestamp__lt=thirty_days_ago
        ).aggregate(avg=Avg('value'))['avg']
        
        if recent_avg is not None and previous_avg is not None:
            change = ((recent_avg - previous_avg) / previous_avg) * 100
            return {
                'recent_average': str(recent_avg),
                'previous_average': str(previous_avg),
                'change_percentage': round(change, 2),
                'trend_direction': 'up' if change > 0 else 'down' if change < 0 else 'stable'
            }
        
        return None


# =============================================================================
# CHART DATA SERIALIZERS
# =============================================================================

class ChartDataSerializer(serializers.Serializer):
    """Serializer for chart data formatting."""
    
    chart_type = serializers.ChoiceField(choices=[
        'line', 'bar', 'pie', 'donut', 'area', 'scatter', 'combo'
    ])
    title = serializers.CharField(max_length=200)
    data = serializers.JSONField()
    labels = serializers.ListField(child=serializers.CharField(), required=False)
    datasets = serializers.ListField(child=serializers.JSONField(), required=False)
    options = serializers.JSONField(required=False, default=dict)
    colors = serializers.ListField(child=serializers.CharField(), required=False)
    
    def validate(self, data):
        """Validate chart data structure."""
        chart_type = data.get('chart_type')
        chart_data = data.get('data', {})
        
        # Pie and donut charts need different structure
        if chart_type in ['pie', 'donut']:
            if not isinstance(chart_data, dict) or 'values' not in chart_data:
                raise serializers.ValidationError(
                    "Pie/donut charts require data.values"
                )
        
        # Line/bar/area charts need datasets
        elif chart_type in ['line', 'bar', 'area', 'combo']:
            if 'datasets' not in data and 'datasets' not in chart_data:
                raise serializers.ValidationError(
                    f"{chart_type} charts require datasets"
                )
        
        return data
    
    def to_representation(self, instance):
        """Format data for frontend chart libraries."""
        data = super().to_representation(instance)
        chart_type = data.get('chart_type')
        
        # Ensure consistent format
        formatted_data = {
            'type': chart_type,
            'title': data.get('title', ''),
            'data': data.get('data', {}),
            'options': data.get('options', {})
        }
        
        # Add colors if provided
        if data.get('colors'):
            formatted_data['colors'] = data['colors']
        
        return formatted_data