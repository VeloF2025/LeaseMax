"""
Services for Analytics & Reporting module
Provides business logic for report generation, chart data, exports, and metrics
"""

import os
import json
import uuid
import logging
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Dict, List, Any, Optional, Union
import pandas as pd
from io import BytesIO

from django.conf import settings
from django.utils import timezone
from django.db.models import QuerySet, Q
from django.core.cache import cache
from django.template.loader import render_to_string
from django.core.mail import EmailMessage
from django.db import connection

from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill

from apps.analytics.models import (
    Dashboard, DashboardWidget, Report, ReportTemplate,
    ScheduledReport, MetricDefinition, MetricValue
)

logger = logging.getLogger(__name__)


# =============================================================================
# REPORT GENERATION SERVICE
# =============================================================================

class ReportGenerationService:
    """
    Service for generating reports from templates.
    """
    
    def __init__(self):
        self.base_reports_dir = os.path.join(settings.MEDIA_ROOT, 'reports')
        os.makedirs(self.base_reports_dir, exist_ok=True)
    
    def queue_report_generation(self, report: Report) -> None:
        """Queue report for background generation."""
        try:
            # Update status
            report.status = 'generating'
            report.started_at = timezone.now()
            report.save()
            
            # In production, this would use Celery
            # For now, generate synchronously
            self.generate_report_sync(report)
            
        except Exception as e:
            logger.error(f"Failed to queue report {report.report_id}: {str(e)}")
            report.status = 'failed'
            report.error_message = str(e)
            report.save()
    
    def generate_report_sync(self, report: Report) -> None:
        """Generate report synchronously."""
        start_time = timezone.now()
        
        try:
            # Get template
            template = report.template
            if not template:
                raise ValueError("Report template not found")
            
            # Execute base query with parameters
            query_result = self._execute_query(
                template.base_query,
                report.parameters,
                report.tenant
            )
            
            # Generate report based on format
            if report.output_format == 'pdf':
                file_path = self._generate_pdf_report(report, template, query_result)
            elif report.output_format == 'excel':
                file_path = self._generate_excel_report(report, template, query_result)
            elif report.output_format == 'csv':
                file_path = self._generate_csv_report(report, template, query_result)
            elif report.output_format == 'html':
                file_path = self._generate_html_report(report, template, query_result)
            else:
                raise ValueError(f"Unsupported output format: {report.output_format}")
            
            # Update report record
            end_time = timezone.now()
            execution_time = (end_time - start_time).total_seconds()
            
            report.status = 'completed'
            report.completed_at = end_time
            report.execution_time = execution_time
            report.file_path = file_path
            report.file_size = os.path.getsize(file_path) if os.path.exists(file_path) else 0
            report.record_count = len(query_result) if isinstance(query_result, list) else query_result.count()
            report.expires_at = timezone.now() + timedelta(days=30)  # 30 days retention
            
            # Update template usage
            template.usage_count += 1
            template.last_generated = timezone.now()
            template.save()
            
            report.save()
            
            logger.info(f"Report {report.report_id} generated successfully in {execution_time:.2f}s")
            
        except Exception as e:
            logger.error(f"Failed to generate report {report.report_id}: {str(e)}")
            report.status = 'failed'
            report.error_message = str(e)
            report.completed_at = timezone.now()
            report.save()
    
    def _execute_query(self, query: str, parameters: Dict, tenant) -> Any:
        """Execute SQL query with parameters."""
        try:
            # Replace parameter placeholders
            formatted_query = query
            for key, value in parameters.items():
                placeholder = f"{{{key}}}"
                if isinstance(value, str):
                    formatted_query = formatted_query.replace(placeholder, f"'{value}'")
                else:
                    formatted_query = formatted_query.replace(placeholder, str(value))
            
            # Add tenant filter if not present
            if 'WHERE' in formatted_query.upper():
                formatted_query += f" AND tenant_id = '{tenant.id}'"
            else:
                formatted_query += f" WHERE tenant_id = '{tenant.id}'"
            
            # Execute query
            with connection.cursor() as cursor:
                cursor.execute(formatted_query)
                columns = [col[0] for col in cursor.description]
                results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            return results
            
        except Exception as e:
            logger.error(f"Query execution failed: {str(e)}")
            raise
    
    def _generate_pdf_report(self, report: Report, template: ReportTemplate, data: List[Dict]) -> str:
        """Generate PDF report."""
        filename = f"report_{report.report_id}.pdf"
        file_path = os.path.join(self.base_reports_dir, filename)
        
        # Create PDF document
        doc = SimpleDocTemplate(file_path, pagesize=A4)
        story = []
        styles = getSampleStyleSheet()
        
        # Title
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=20,
            spaceAfter=30,
            alignment=1  # Center alignment
        )
        story.append(Paragraph(report.name, title_style))
        story.append(Spacer(1, 20))
        
        # Metadata
        metadata = [
            ['Generated:', timezone.now().strftime('%Y-%m-%d %H:%M:%S')],
            ['Template:', template.name],
            ['Records:', str(len(data))],
        ]
        metadata_table = Table(metadata, colWidths=[100, 300])
        metadata_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.grey),
            ('TEXTCOLOR', (0, 0), (0, -1), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
            ('BACKGROUND', (1, 0), (1, -1), colors.beige),
        ]))
        story.append(metadata_table)
        story.append(Spacer(1, 30))
        
        # Data table
        if data:
            # Create table headers
            headers = list(data[0].keys())
            table_data = [headers]
            
            # Add data rows (limit to first 100 rows for PDF)
            for row in data[:100]:
                table_data.append([str(row.get(col, '')) for col in headers])
            
            # Create table
            data_table = Table(table_data)
            data_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 10),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                ('FONTSIZE', (0, 1), (-1, -1), 8),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(data_table)
        
        # Build PDF
        doc.build(story)
        return file_path
    
    def _generate_excel_report(self, report: Report, template: ReportTemplate, data: List[Dict]) -> str:
        """Generate Excel report."""
        filename = f"report_{report.report_id}.xlsx"
        file_path = os.path.join(self.base_reports_dir, filename)
        
        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = "Report Data"
        
        # Styles
        header_font = Font(bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="366092", end_color="366092", fill_type="solid")
        header_alignment = Alignment(horizontal="center", vertical="center")
        
        if data:
            # Headers
            headers = list(data[0].keys())
            for col, header in enumerate(headers, 1):
                cell = ws.cell(row=1, column=col, value=header)
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = header_alignment
            
            # Data rows
            for row_idx, row_data in enumerate(data, 2):
                for col_idx, header in enumerate(headers, 1):
                    ws.cell(row=row_idx, column=col_idx, value=row_data.get(header, ''))
            
            # Auto-adjust column widths
            for column in ws.columns:
                max_length = 0
                column_letter = column[0].column_letter
                for cell in column:
                    try:
                        if len(str(cell.value)) > max_length:
                            max_length = len(str(cell.value))
                    except:
                        pass
                adjusted_width = min(max_length + 2, 50)
                ws.column_dimensions[column_letter].width = adjusted_width
        
        # Save workbook
        wb.save(file_path)
        return file_path
    
    def _generate_csv_report(self, report: Report, template: ReportTemplate, data: List[Dict]) -> str:
        """Generate CSV report."""
        filename = f"report_{report.report_id}.csv"
        file_path = os.path.join(self.base_reports_dir, filename)
        
        if data:
            df = pd.DataFrame(data)
            df.to_csv(file_path, index=False, encoding='utf-8')
        else:
            # Create empty CSV
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write("No data available\n")
        
        return file_path
    
    def _generate_html_report(self, report: Report, template: ReportTemplate, data: List[Dict]) -> str:
        """Generate HTML report."""
        filename = f"report_{report.report_id}.html"
        file_path = os.path.join(self.base_reports_dir, filename)
        
        # Create HTML content
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <title>{report.name}</title>
            <style>
                body {{ font-family: Arial, sans-serif; margin: 40px; }}
                table {{ border-collapse: collapse; width: 100%; }}
                th, td {{ border: 1px solid #ddd; padding: 8px; text-align: left; }}
                th {{ background-color: #f2f2f2; }}
                .metadata {{ background-color: #f9f9f9; padding: 20px; margin-bottom: 30px; }}
            </style>
        </head>
        <body>
            <h1>{report.name}</h1>
            <div class="metadata">
                <p><strong>Generated:</strong> {timezone.now().strftime('%Y-%m-%d %H:%M:%S')}</p>
                <p><strong>Template:</strong> {template.name}</p>
                <p><strong>Records:</strong> {len(data)}</p>
            </div>
        """
        
        if data:
            html_content += "<table><thead><tr>"
            headers = list(data[0].keys())
            for header in headers:
                html_content += f"<th>{header}</th>"
            html_content += "</tr></thead><tbody>"
            
            for row in data:
                html_content += "<tr>"
                for header in headers:
                    html_content += f"<td>{row.get(header, '')}</td>"
                html_content += "</tr>"
            html_content += "</tbody></table>"
        else:
            html_content += "<p>No data available</p>"
        
        html_content += "</body></html>"
        
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(html_content)
        
        return file_path
    
    def email_report(self, report: Report, recipients: List[str]) -> None:
        """Email completed report to recipients."""
        try:
            subject = f"Report: {report.name}"
            message = f"""
            Your requested report "{report.name}" has been generated successfully.
            
            Report Details:
            - Generated: {report.completed_at.strftime('%Y-%m-%d %H:%M:%S')}
            - Records: {report.record_count}
            - Format: {report.output_format.upper()}
            - File Size: {self._format_file_size(report.file_size)}
            
            Please find the report attached.
            """
            
            email = EmailMessage(
                subject=subject,
                body=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=recipients
            )
            
            # Attach report file
            if report.file_path and os.path.exists(report.file_path):
                with open(report.file_path, 'rb') as f:
                    email.attach(
                        f"{report.name}.{report.output_format}",
                        f.read(),
                        self._get_mime_type(report.output_format)
                    )
            
            email.send()
            logger.info(f"Report {report.report_id} emailed to {len(recipients)} recipients")
            
        except Exception as e:
            logger.error(f"Failed to email report {report.report_id}: {str(e)}")
            raise
    
    def _format_file_size(self, size_bytes: int) -> str:
        """Format file size in human readable format."""
        if not size_bytes:
            return "0 B"
        
        for unit in ['B', 'KB', 'MB', 'GB']:
            if size_bytes < 1024:
                return f"{size_bytes:.1f} {unit}"
            size_bytes /= 1024
        return f"{size_bytes:.1f} TB"
    
    def _get_mime_type(self, format: str) -> str:
        """Get MIME type for file format."""
        mime_types = {
            'pdf': 'application/pdf',
            'excel': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'csv': 'text/csv',
            'html': 'text/html'
        }
        return mime_types.get(format, 'application/octet-stream')


# =============================================================================
# CHART SERVICE
# =============================================================================

class ChartService:
    """
    Service for preparing chart data from various sources.
    """
    
    def __init__(self):
        self.cache_timeout = 300  # 5 minutes default cache
    
    def get_widget_data(self, widget: DashboardWidget, user) -> Dict[str, Any]:
        """Get data for a dashboard widget."""
        cache_key = f"widget_data_{widget.id}_{user.id}"
        
        # Try cache first
        cached_data = cache.get(cache_key)
        if cached_data:
            return cached_data
        
        try:
            # Execute widget query
            raw_data = self._execute_widget_query(widget, user)
            
            # Format data based on widget type
            if widget.widget_type == 'chart':
                formatted_data = self._format_chart_data(widget, raw_data)
            elif widget.widget_type == 'metric':
                formatted_data = self._format_metric_data(widget, raw_data)
            elif widget.widget_type == 'table':
                formatted_data = self._format_table_data(widget, raw_data)
            elif widget.widget_type == 'gauge':
                formatted_data = self._format_gauge_data(widget, raw_data)
            else:
                formatted_data = {'data': raw_data, 'type': 'raw'}
            
            # Cache the result
            cache.set(cache_key, formatted_data, widget.dashboard.cache_duration)
            return formatted_data
            
        except Exception as e:
            logger.error(f"Failed to get widget data for widget {widget.id}: {str(e)}")
            return {'error': str(e)}
    
    def _execute_widget_query(self, widget: DashboardWidget, user) -> List[Dict]:
        """Execute widget query with filters."""
        try:
            query = widget.query
            filters = widget.filters or {}
            
            # Apply user-specific filters
            if hasattr(user, 'properties'):
                filters['user_properties'] = [p.id for p in user.properties.all()]
            
            # Replace filter placeholders in query
            for key, value in filters.items():
                placeholder = f"{{{key}}}"
                if isinstance(value, list):
                    value_str = "', '".join(str(v) for v in value)
                    query = query.replace(placeholder, f"'{value_str}'")
                else:
                    query = query.replace(placeholder, f"'{value}'")
            
            # Add tenant filter
            if 'WHERE' in query.upper():
                query += f" AND tenant_id = '{widget.tenant.id}'"
            else:
                query += f" WHERE tenant_id = '{widget.tenant.id}'"
            
            # Execute query
            with connection.cursor() as cursor:
                cursor.execute(query)
                columns = [col[0] for col in cursor.description]
                results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            return results
            
        except Exception as e:
            logger.error(f"Widget query execution failed: {str(e)}")
            raise
    
    def _format_chart_data(self, widget: DashboardWidget, data: List[Dict]) -> Dict[str, Any]:
        """Format data for chart widgets."""
        chart_type = widget.chart_type
        config = widget.configuration or {}
        
        if not data:
            return {'labels': [], 'datasets': [], 'type': chart_type}
        
        if chart_type in ['pie', 'donut']:
            return self._format_pie_chart_data(data, config)
        elif chart_type in ['line', 'bar', 'area']:
            return self._format_series_chart_data(data, config, chart_type)
        else:
            return {'data': data, 'type': chart_type}
    
    def _format_pie_chart_data(self, data: List[Dict], config: Dict) -> Dict[str, Any]:
        """Format data for pie/donut charts."""
        label_field = config.get('label_field', list(data[0].keys())[0])
        value_field = config.get('value_field', list(data[0].keys())[-1])
        
        labels = [str(row.get(label_field, '')) for row in data]
        values = [float(row.get(value_field, 0)) for row in data]
        
        return {
            'labels': labels,
            'datasets': [{
                'data': values,
                'backgroundColor': self._generate_colors(len(labels))
            }]
        }
    
    def _format_series_chart_data(self, data: List[Dict], config: Dict, chart_type: str) -> Dict[str, Any]:
        """Format data for line/bar/area charts."""
        x_field = config.get('x_field', list(data[0].keys())[0])
        y_field = config.get('y_field', list(data[0].keys())[-1])
        
        labels = [str(row.get(x_field, '')) for row in data]
        values = [float(row.get(y_field, 0)) for row in data]
        
        return {
            'labels': labels,
            'datasets': [{
                'label': config.get('dataset_label', y_field),
                'data': values,
                'backgroundColor': self._generate_colors(1)[0] if chart_type == 'bar' else 'transparent',
                'borderColor': self._generate_colors(1)[0],
                'fill': chart_type == 'area'
            }]
        }
    
    def _format_metric_data(self, widget: DashboardWidget, data: List[Dict]) -> Dict[str, Any]:
        """Format data for metric widgets."""
        if not data:
            return {'value': 0, 'change': 0, 'trend': 'neutral'}
        
        config = widget.configuration or {}
        value_field = config.get('value_field', list(data[0].keys())[-1])
        
        current_value = float(data[0].get(value_field, 0))
        
        # Calculate change if historical data available
        change = 0
        trend = 'neutral'
        if len(data) > 1:
            previous_value = float(data[1].get(value_field, 0))
            if previous_value != 0:
                change = ((current_value - previous_value) / previous_value) * 100
                trend = 'up' if change > 0 else 'down' if change < 0 else 'neutral'
        
        return {
            'value': current_value,
            'change': round(change, 2),
            'trend': trend,
            'formatted_value': config.get('format', '{:.2f}').format(current_value)
        }
    
    def _format_table_data(self, widget: DashboardWidget, data: List[Dict]) -> Dict[str, Any]:
        """Format data for table widgets."""
        config = widget.configuration or {}
        
        # Apply column configuration
        columns = config.get('columns', [])
        if columns:
            formatted_data = []
            for row in data:
                formatted_row = {}
                for col_config in columns:
                    field = col_config.get('field')
                    if field in row:
                        formatted_row[col_config.get('title', field)] = row[field]
                formatted_data.append(formatted_row)
        else:
            formatted_data = data
        
        return {
            'data': formatted_data,
            'pagination': {
                'total': len(data),
                'page_size': config.get('page_size', 10)
            }
        }
    
    def _format_gauge_data(self, widget: DashboardWidget, data: List[Dict]) -> Dict[str, Any]:
        """Format data for gauge widgets."""
        if not data:
            return {'value': 0, 'min': 0, 'max': 100}
        
        config = widget.configuration or {}
        value_field = config.get('value_field', list(data[0].keys())[-1])
        
        value = float(data[0].get(value_field, 0))
        min_val = config.get('min', 0)
        max_val = config.get('max', 100)
        
        return {
            'value': value,
            'min': min_val,
            'max': max_val,
            'percentage': ((value - min_val) / (max_val - min_val)) * 100 if max_val > min_val else 0
        }
    
    def _generate_colors(self, count: int) -> List[str]:
        """Generate color palette for charts."""
        colors = [
            '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF',
            '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384'
        ]
        return colors[:count] if count <= len(colors) else colors * ((count // len(colors)) + 1)


# =============================================================================
# EXPORT SERVICE
# =============================================================================

class ExportService:
    """
    Service for exporting data in various formats.
    """
    
    def __init__(self):
        self.export_dir = os.path.join(settings.MEDIA_ROOT, 'exports')
        os.makedirs(self.export_dir, exist_ok=True)
    
    def export_dashboard_data(self, dashboard: Dashboard, format: str = 'excel') -> str:
        """Export all dashboard widget data."""
        filename = f"dashboard_{dashboard.id}_{timezone.now().strftime('%Y%m%d_%H%M%S')}.{format}"
        file_path = os.path.join(self.export_dir, filename)
        
        if format == 'excel':
            return self._export_dashboard_excel(dashboard, file_path)
        elif format == 'csv':
            return self._export_dashboard_csv(dashboard, file_path)
        else:
            raise ValueError(f"Unsupported export format: {format}")
    
    def _export_dashboard_excel(self, dashboard: Dashboard, file_path: str) -> str:
        """Export dashboard data to Excel."""
        wb = Workbook()
        wb.remove(wb.active)  # Remove default sheet
        
        chart_service = ChartService()
        
        for widget in dashboard.widgets.all():
            # Create sheet for each widget
            ws = wb.create_sheet(title=widget.title[:31])  # Excel sheet name limit
            
            try:
                widget_data = chart_service.get_widget_data(widget, dashboard.owner)
                
                if 'data' in widget_data and isinstance(widget_data['data'], list):
                    data = widget_data['data']
                    if data:
                        # Headers
                        headers = list(data[0].keys())
                        for col, header in enumerate(headers, 1):
                            ws.cell(row=1, column=col, value=header)
                        
                        # Data
                        for row_idx, row_data in enumerate(data, 2):
                            for col_idx, header in enumerate(headers, 1):
                                ws.cell(row=row_idx, column=col_idx, value=row_data.get(header, ''))
            except Exception as e:
                # Add error sheet
                ws.cell(row=1, column=1, value=f"Error loading data: {str(e)}")
        
        wb.save(file_path)
        return file_path
    
    def _export_dashboard_csv(self, dashboard: Dashboard, base_file_path: str) -> str:
        """Export dashboard data to CSV (creates multiple files)."""
        import zipfile
        
        zip_path = base_file_path.replace('.csv', '.zip')
        
        with zipfile.ZipFile(zip_path, 'w') as zip_file:
            chart_service = ChartService()
            
            for widget in dashboard.widgets.all():
                try:
                    widget_data = chart_service.get_widget_data(widget, dashboard.owner)
                    
                    if 'data' in widget_data and isinstance(widget_data['data'], list):
                        data = widget_data['data']
                        if data:
                            df = pd.DataFrame(data)
                            csv_content = df.to_csv(index=False)
                            zip_file.writestr(f"{widget.title}.csv", csv_content)
                except Exception as e:
                    # Add error file
                    zip_file.writestr(f"{widget.title}_error.txt", f"Error: {str(e)}")
        
        return zip_path


# =============================================================================
# METRIC CALCULATION SERVICE
# =============================================================================

class MetricCalculationService:
    """
    Service for calculating and updating metric values.
    """
    
    def __init__(self):
        pass
    
    def calculate_all_metrics(self, tenant) -> Dict[str, int]:
        """Calculate all active metrics for a tenant."""
        results = {'success': 0, 'failed': 0}
        
        metrics = MetricDefinition.objects.filter(tenant=tenant, is_active=True)
        
        for metric in metrics:
            try:
                self.calculate_metric(metric)
                results['success'] += 1
            except Exception as e:
                logger.error(f"Failed to calculate metric {metric.name}: {str(e)}")
                results['failed'] += 1
        
        return results
    
    def calculate_metric(self, metric: MetricDefinition) -> MetricValue:
        """Calculate a single metric value."""
        try:
            # Execute metric query
            query_result = self._execute_metric_query(metric)
            
            if not query_result:
                raise ValueError("Metric query returned no results")
            
            # Get the calculated value
            value = self._extract_metric_value(query_result, metric)
            
            # Calculate time periods
            now = timezone.now()
            period_start, period_end = self._calculate_metric_period(now, metric.aggregation_period)
            
            # Check if value already exists for this period
            existing_value = MetricValue.objects.filter(
                metric=metric,
                period_start=period_start,
                period_end=period_end
            ).first()
            
            if existing_value:
                # Update existing value
                existing_value.value = value
                existing_value.timestamp = now
                existing_value.calculate_status()
                existing_value.save()
                return existing_value
            else:
                # Create new value
                metric_value = MetricValue.objects.create(
                    tenant=metric.tenant,
                    metric=metric,
                    value=value,
                    timestamp=now,
                    period_start=period_start,
                    period_end=period_end
                )
                metric_value.calculate_status()
                metric_value.save()
                return metric_value
                
        except Exception as e:
            logger.error(f"Failed to calculate metric {metric.name}: {str(e)}")
            raise
    
    def _execute_metric_query(self, metric: MetricDefinition) -> List[Dict]:
        """Execute metric calculation query."""
        query = metric.calculation_query
        
        # Add tenant filter
        if 'WHERE' in query.upper():
            query += f" AND tenant_id = '{metric.tenant.id}'"
        else:
            query += f" WHERE tenant_id = '{metric.tenant.id}'"
        
        with connection.cursor() as cursor:
            cursor.execute(query)
            columns = [col[0] for col in cursor.description]
            results = [dict(zip(columns, row)) for row in cursor.fetchall()]
        
        return results
    
    def _extract_metric_value(self, query_result: List[Dict], metric: MetricDefinition) -> Decimal:
        """Extract metric value from query result."""
        if not query_result:
            return Decimal('0')
        
        result_row = query_result[0]
        
        # Look for common value field names
        value_fields = ['value', 'count', 'sum', 'avg', 'total', 'amount']
        
        for field in value_fields:
            if field in result_row:
                return Decimal(str(result_row[field]))
        
        # If no standard field found, take the first numeric value
        for key, value in result_row.items():
            if isinstance(value, (int, float, Decimal)):
                return Decimal(str(value))
        
        raise ValueError(f"No numeric value found in query result: {result_row}")
    
    def _calculate_metric_period(self, timestamp: datetime, aggregation_period: str) -> tuple:
        """Calculate period boundaries for metric aggregation."""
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


# =============================================================================
# CACHE SERVICE
# =============================================================================

class CacheService:
    """
    Service for managing analytics caching.
    """
    
    def __init__(self):
        self.default_timeout = 300  # 5 minutes
    
    def get_dashboard_cache_key(self, dashboard_id: int, user_id: int) -> str:
        """Generate cache key for dashboard data."""
        return f"dashboard_{dashboard_id}_user_{user_id}"
    
    def get_widget_cache_key(self, widget_id: int, user_id: int) -> str:
        """Generate cache key for widget data."""
        return f"widget_{widget_id}_user_{user_id}"
    
    def get_report_cache_key(self, template_id: int, parameters: Dict) -> str:
        """Generate cache key for report data."""
        param_hash = hash(json.dumps(parameters, sort_keys=True))
        return f"report_template_{template_id}_params_{param_hash}"
    
    def get_metric_cache_key(self, metric_id: int, period: str) -> str:
        """Generate cache key for metric data."""
        return f"metric_{metric_id}_period_{period}"
    
    def invalidate_dashboard_cache(self, dashboard_id: int) -> None:
        """Invalidate all cache entries for a dashboard."""
        # This is a simplified implementation
        # In production, you'd want to track cache keys more systematically
        pattern = f"dashboard_{dashboard_id}_*"
        # Django's cache doesn't support pattern deletion by default
        # You'd need to implement this with Redis or memcached
        logger.info(f"Cache invalidation requested for dashboard {dashboard_id}")
    
    def invalidate_tenant_cache(self, tenant_id: str) -> None:
        """Invalidate all cache entries for a tenant."""
        pattern = f"*_tenant_{tenant_id}_*"
        logger.info(f"Cache invalidation requested for tenant {tenant_id}")
    
    def warm_dashboard_cache(self, dashboard: Dashboard, user) -> None:
        """Pre-populate dashboard cache."""
        try:
            chart_service = ChartService()
            
            for widget in dashboard.widgets.all():
                cache_key = self.get_widget_cache_key(widget.id, user.id)
                data = chart_service.get_widget_data(widget, user)
                cache.set(cache_key, data, dashboard.cache_duration)
            
            logger.info(f"Cache warmed for dashboard {dashboard.id}")
            
        except Exception as e:
            logger.error(f"Failed to warm cache for dashboard {dashboard.id}: {str(e)}")