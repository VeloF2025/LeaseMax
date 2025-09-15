"""
Phase 3 Analytics & Reporting Models
Real-time dashboards, custom reports, and data visualization
"""

from django.db import models
from django.contrib.auth import get_user_model
from django.contrib.postgres.fields import ArrayField
from django.core.validators import MinValueValidator, MaxValueValidator
from django.core.exceptions import ValidationError
from django.utils import timezone
from apps.core.models import TenantAwareModel
import uuid
import json

User = get_user_model()


# =============================================================================
# DASHBOARD SYSTEM
# =============================================================================

class Dashboard(TenantAwareModel):
    """
    Customizable dashboard with widgets and layouts.
    """
    DASHBOARD_TYPES = [
        ('executive', 'Executive Overview'),
        ('operational', 'Operations'),
        ('financial', 'Financial'),
        ('property', 'Property Management'),
        ('maintenance', 'Maintenance'),
        ('custom', 'Custom'),
    ]
    
    # Basic Information
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    dashboard_type = models.CharField(max_length=20, choices=DASHBOARD_TYPES, default='custom')
    
    # Ownership
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='owned_dashboards')
    is_default = models.BooleanField(default=False)
    is_system = models.BooleanField(default=False)
    
    # Layout Configuration
    layout = models.JSONField(
        default=dict,
        help_text="Grid layout configuration"
    )
    
    # Sharing
    is_public = models.BooleanField(default=False)
    shared_with_users = models.ManyToManyField(
        User,
        blank=True,
        related_name='shared_dashboards'
    )
    shared_with_roles = models.JSONField(
        default=list,
        help_text="List of roles that can access"
    )
    
    # Settings
    refresh_interval = models.IntegerField(
        default=300,  # 5 minutes
        help_text="Auto-refresh interval in seconds"
    )
    cache_duration = models.IntegerField(
        default=60,  # 1 minute
        help_text="Widget cache duration in seconds"
    )
    
    # Usage Tracking
    view_count = models.IntegerField(default=0)
    last_viewed = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'analytics_dashboards'
        indexes = [
            models.Index(fields=['tenant', 'owner']),
            models.Index(fields=['tenant', 'is_default']),
        ]
        unique_together = [['tenant', 'owner', 'name']]
    
    def __str__(self):
        return f"{self.name} ({self.owner})"
    
    def clone(self, new_owner: User):
        """Create a copy of the dashboard for a new owner."""
        cloned = Dashboard.objects.create(
            tenant=self.tenant,
            name=f"{self.name} (Copy)",
            description=self.description,
            dashboard_type=self.dashboard_type,
            owner=new_owner,
            layout=self.layout,
            refresh_interval=self.refresh_interval,
            cache_duration=self.cache_duration
        )
        
        # Clone widgets
        for widget in self.widgets.all():
            widget.clone(cloned)
        
        return cloned


class DashboardWidget(TenantAwareModel):
    """
    Individual widget on a dashboard.
    """
    WIDGET_TYPES = [
        ('chart', 'Chart'),
        ('metric', 'Metric Card'),
        ('table', 'Data Table'),
        ('map', 'Map'),
        ('timeline', 'Timeline'),
        ('list', 'List'),
        ('gauge', 'Gauge'),
        ('heatmap', 'Heatmap'),
    ]
    
    CHART_TYPES = [
        ('line', 'Line Chart'),
        ('bar', 'Bar Chart'),
        ('pie', 'Pie Chart'),
        ('donut', 'Donut Chart'),
        ('area', 'Area Chart'),
        ('scatter', 'Scatter Plot'),
        ('combo', 'Combination Chart'),
    ]
    
    # Relations
    dashboard = models.ForeignKey(Dashboard, on_delete=models.CASCADE, related_name='widgets')
    
    # Widget Configuration
    title = models.CharField(max_length=100)
    widget_type = models.CharField(max_length=20, choices=WIDGET_TYPES)
    chart_type = models.CharField(max_length=20, choices=CHART_TYPES, blank=True)
    
    # Data Source
    data_source = models.CharField(
        max_length=100,
        help_text="Model or query identifier"
    )
    query = models.TextField(
        blank=True,
        help_text="SQL or aggregation query"
    )
    filters = models.JSONField(
        default=dict,
        help_text="Default filters to apply"
    )
    
    # Display Settings
    position = models.JSONField(
        default=dict,
        help_text="Grid position {x, y, w, h}"
    )
    configuration = models.JSONField(
        default=dict,
        help_text="Widget-specific configuration"
    )
    
    # Styling
    colors = models.JSONField(
        default=list,
        help_text="Color palette for charts"
    )
    
    # Interaction
    is_interactive = models.BooleanField(default=True)
    drill_down_enabled = models.BooleanField(default=False)
    export_enabled = models.BooleanField(default=True)
    
    class Meta:
        db_table = 'analytics_dashboard_widgets'
        indexes = [
            models.Index(fields=['dashboard', 'position']),
        ]
    
    def __str__(self):
        return f"{self.title} - {self.get_widget_type_display()}"
    
    def clone(self, new_dashboard: Dashboard):
        """Create a copy of the widget for a new dashboard."""
        return DashboardWidget.objects.create(
            tenant=self.tenant,
            dashboard=new_dashboard,
            title=self.title,
            widget_type=self.widget_type,
            chart_type=self.chart_type,
            data_source=self.data_source,
            query=self.query,
            filters=self.filters,
            position=self.position,
            configuration=self.configuration,
            colors=self.colors,
            is_interactive=self.is_interactive,
            drill_down_enabled=self.drill_down_enabled,
            export_enabled=self.export_enabled
        )


# =============================================================================
# REPORTING SYSTEM
# =============================================================================

class ReportTemplate(TenantAwareModel):
    """
    Reusable report templates.
    """
    REPORT_CATEGORIES = [
        ('financial', 'Financial'),
        ('operational', 'Operational'),
        ('compliance', 'Compliance'),
        ('performance', 'Performance'),
        ('custom', 'Custom'),
    ]
    
    OUTPUT_FORMATS = [
        ('pdf', 'PDF'),
        ('excel', 'Excel'),
        ('csv', 'CSV'),
        ('html', 'HTML'),
        ('json', 'JSON'),
    ]
    
    # Basic Information
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=20, choices=REPORT_CATEGORIES)
    
    # Query Configuration
    base_query = models.TextField(
        help_text="Base SQL query or aggregation pipeline"
    )
    parameters = models.JSONField(
        default=list,
        help_text="List of parameter definitions"
    )
    
    # Sections
    sections = models.JSONField(
        default=list,
        help_text="Report sections configuration"
    )
    
    # Formatting
    output_formats = ArrayField(
        models.CharField(max_length=10, choices=OUTPUT_FORMATS),
        default=list
    )
    default_format = models.CharField(max_length=10, choices=OUTPUT_FORMATS, default='pdf')
    
    # Layout
    layout_template = models.TextField(
        blank=True,
        help_text="HTML/CSS template for PDF generation"
    )
    
    # Permissions
    is_public = models.BooleanField(default=False)
    allowed_roles = models.JSONField(
        default=list,
        help_text="Roles that can generate this report"
    )
    
    # Usage
    usage_count = models.IntegerField(default=0)
    last_generated = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        db_table = 'analytics_report_templates'
        indexes = [
            models.Index(fields=['tenant', 'category']),
        ]
        unique_together = [['tenant', 'name']]
    
    def __str__(self):
        return f"{self.name} ({self.get_category_display()})"


class Report(TenantAwareModel):
    """
    Generated report instance.
    """
    REPORT_STATUS = [
        ('pending', 'Pending'),
        ('generating', 'Generating'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('expired', 'Expired'),
    ]
    
    # Identity
    report_id = models.UUIDField(default=uuid.uuid4, unique=True)
    
    # Template
    template = models.ForeignKey(
        ReportTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )
    
    # Configuration
    name = models.CharField(max_length=200)
    parameters = models.JSONField(
        default=dict,
        help_text="Parameters used for generation"
    )
    
    # Generation
    requested_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    status = models.CharField(max_length=20, choices=REPORT_STATUS, default='pending')
    
    # Output
    output_format = models.CharField(max_length=10)
    file_path = models.CharField(max_length=500, blank=True)
    file_size = models.IntegerField(null=True, blank=True)
    
    # Timing
    requested_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    
    # Results
    record_count = models.IntegerField(null=True, blank=True)
    execution_time = models.FloatField(
        null=True,
        blank=True,
        help_text="Execution time in seconds"
    )
    
    # Error Handling
    error_message = models.TextField(blank=True)
    retry_count = models.IntegerField(default=0)
    
    class Meta:
        db_table = 'analytics_reports'
        indexes = [
            models.Index(fields=['tenant', 'status']),
            models.Index(fields=['requested_by', 'requested_at']),
            models.Index(fields=['expires_at']),
        ]
        ordering = ['-requested_at']
    
    def __str__(self):
        return f"{self.name} - {self.get_status_display()}"
    
    def mark_as_expired(self):
        """Mark report as expired."""
        self.status = 'expired'
        self.save()


class ScheduledReport(TenantAwareModel):
    """
    Scheduled report generation.
    """
    FREQUENCY_CHOICES = [
        ('daily', 'Daily'),
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('yearly', 'Yearly'),
    ]
    
    # Template
    template = models.ForeignKey(ReportTemplate, on_delete=models.CASCADE)
    
    # Schedule
    name = models.CharField(max_length=100)
    frequency = models.CharField(max_length=20, choices=FREQUENCY_CHOICES)
    
    # Timing
    schedule_config = models.JSONField(
        help_text="Cron-like schedule configuration"
    )
    timezone = models.CharField(max_length=50, default='UTC')
    
    # Parameters
    parameters = models.JSONField(
        default=dict,
        help_text="Report parameters"
    )
    
    # Distribution
    recipients = models.ManyToManyField(User, related_name='scheduled_reports')
    email_addresses = ArrayField(
        models.EmailField(),
        default=list,
        blank=True
    )
    
    # Output
    output_formats = ArrayField(
        models.CharField(max_length=10),
        default=list
    )
    
    # Status
    is_active = models.BooleanField(default=True)
    last_run = models.DateTimeField(null=True, blank=True)
    next_run = models.DateTimeField(null=True, blank=True)
    
    # Statistics
    run_count = models.IntegerField(default=0)
    failure_count = models.IntegerField(default=0)
    
    class Meta:
        db_table = 'analytics_scheduled_reports'
        indexes = [
            models.Index(fields=['tenant', 'is_active', 'next_run']),
        ]
    
    def __str__(self):
        return f"{self.name} - {self.get_frequency_display()}"
    
    def calculate_next_run(self):
        """Calculate next run time based on schedule."""
        from croniter import croniter
        from datetime import datetime
        import pytz
        
        tz = pytz.timezone(self.timezone)
        base = datetime.now(tz)
        
        # Convert frequency to cron expression
        cron_map = {
            'daily': '0 9 * * *',  # 9 AM daily
            'weekly': '0 9 * * 1',  # 9 AM Monday
            'monthly': '0 9 1 * *',  # 9 AM first day of month
            'quarterly': '0 9 1 */3 *',  # 9 AM first day of quarter
            'yearly': '0 9 1 1 *',  # 9 AM January 1st
        }
        
        cron_expr = self.schedule_config.get('cron', cron_map[self.frequency])
        cron = croniter(cron_expr, base)
        self.next_run = cron.get_next(datetime)
        self.save()


# =============================================================================
# METRICS & KPIs
# =============================================================================

class MetricDefinition(TenantAwareModel):
    """
    Definition of business metrics and KPIs.
    """
    METRIC_TYPES = [
        ('count', 'Count'),
        ('sum', 'Sum'),
        ('average', 'Average'),
        ('percentage', 'Percentage'),
        ('ratio', 'Ratio'),
        ('custom', 'Custom Calculation'),
    ]
    
    AGGREGATION_PERIODS = [
        ('realtime', 'Real-time'),
        ('hourly', 'Hourly'),
        ('daily', 'Daily'),
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
    ]
    
    # Basic Information
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=50)
    
    # Calculation
    metric_type = models.CharField(max_length=20, choices=METRIC_TYPES)
    calculation_query = models.TextField(
        help_text="SQL or aggregation query"
    )
    
    # Aggregation
    aggregation_period = models.CharField(
        max_length=20,
        choices=AGGREGATION_PERIODS,
        default='daily'
    )
    
    # Thresholds
    target_value = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True
    )
    warning_threshold = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True
    )
    critical_threshold = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True
    )
    
    # Display
    unit = models.CharField(max_length=20, blank=True)
    format_string = models.CharField(
        max_length=50,
        blank=True,
        help_text="Python format string"
    )
    
    # Status
    is_active = models.BooleanField(default=True)
    is_key_metric = models.BooleanField(default=False)
    
    class Meta:
        db_table = 'analytics_metric_definitions'
        indexes = [
            models.Index(fields=['tenant', 'category']),
            models.Index(fields=['tenant', 'is_key_metric']),
        ]
        unique_together = [['tenant', 'name']]
    
    def __str__(self):
        return f"{self.name} ({self.get_metric_type_display()})"


class MetricValue(TenantAwareModel):
    """
    Calculated metric values over time.
    """
    # Relations
    metric = models.ForeignKey(MetricDefinition, on_delete=models.CASCADE, related_name='values')
    
    # Value
    value = models.DecimalField(max_digits=20, decimal_places=4)
    
    # Time
    timestamp = models.DateTimeField()
    period_start = models.DateTimeField()
    period_end = models.DateTimeField()
    
    # Context
    dimensions = models.JSONField(
        default=dict,
        help_text="Dimensional breakdown"
    )
    
    # Comparison
    previous_value = models.DecimalField(
        max_digits=20,
        decimal_places=4,
        null=True,
        blank=True
    )
    change_percentage = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True
    )
    
    # Status
    status = models.CharField(
        max_length=20,
        blank=True,
        help_text="normal, warning, critical based on thresholds"
    )
    
    class Meta:
        db_table = 'analytics_metric_values'
        indexes = [
            models.Index(fields=['metric', 'timestamp']),
            models.Index(fields=['metric', 'period_start', 'period_end']),
        ]
        unique_together = [['metric', 'timestamp', 'dimensions']]
    
    def calculate_status(self):
        """Calculate status based on thresholds."""
        if not self.metric.critical_threshold and not self.metric.warning_threshold:
            self.status = 'normal'
            return
        
        if self.metric.critical_threshold and self.value >= self.metric.critical_threshold:
            self.status = 'critical'
        elif self.metric.warning_threshold and self.value >= self.metric.warning_threshold:
            self.status = 'warning'
        else:
            self.status = 'normal'