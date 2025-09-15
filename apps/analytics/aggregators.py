"""
Data aggregation logic for Analytics & Reporting module
Provides specialized aggregators for different business domains
"""

from datetime import datetime, timedelta
from decimal import Decimal
from typing import Dict, List, Any, Optional
from django.db.models import Sum, Avg, Count, Q, F, Case, When, Value, IntegerField
from django.utils import timezone
from django.db import connection

import logging

logger = logging.getLogger(__name__)


# =============================================================================
# BASE AGGREGATOR
# =============================================================================

class BaseAnalyticsAggregator:
    """
    Base class for analytics aggregators.
    """
    
    def __init__(self, tenant):
        self.tenant = tenant
    
    def execute_raw_query(self, query: str, params: Dict = None) -> List[Dict]:
        """Execute raw SQL query with parameters."""
        try:
            formatted_query = query
            if params:
                for key, value in params.items():
                    placeholder = f"{{{key}}}"
                    if isinstance(value, str):
                        formatted_query = formatted_query.replace(placeholder, f"'{value}'")
                    elif isinstance(value, list):
                        value_str = "', '".join(str(v) for v in value)
                        formatted_query = formatted_query.replace(placeholder, f"'{value_str}'")
                    else:
                        formatted_query = formatted_query.replace(placeholder, str(value))
            
            # Always add tenant filter
            if 'WHERE' in formatted_query.upper():
                formatted_query += f" AND tenant_id = '{self.tenant.id}'"
            else:
                formatted_query += f" WHERE tenant_id = '{self.tenant.id}'"
            
            with connection.cursor() as cursor:
                cursor.execute(formatted_query)
                columns = [col[0] for col in cursor.description]
                results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            return results
        
        except Exception as e:
            logger.error(f"Query execution failed: {str(e)}")
            raise
    
    def get_date_range_filter(self, start_date: datetime, end_date: datetime, field_name: str = 'created_at') -> Q:
        """Get date range filter for QuerySet."""
        return Q(**{
            f'{field_name}__gte': start_date,
            f'{field_name}__lte': end_date
        })


# =============================================================================
# PROPERTY ANALYTICS
# =============================================================================

class PropertyAnalytics(BaseAnalyticsAggregator):
    """
    Aggregator for property-related analytics and KPIs.
    """
    
    def get_occupancy_rate(self, start_date: datetime = None, end_date: datetime = None) -> Dict[str, Any]:
        """Calculate property occupancy rates."""
        query = """
            SELECT 
                p.id as property_id,
                p.name as property_name,
                COUNT(u.id) as total_units,
                COUNT(CASE WHEN l.status = 'active' THEN 1 END) as occupied_units,
                ROUND(
                    COUNT(CASE WHEN l.status = 'active' THEN 1 END) * 100.0 / 
                    NULLIF(COUNT(u.id), 0), 2
                ) as occupancy_rate
            FROM properties_property p
            LEFT JOIN properties_unit u ON u.property_id = p.id
            LEFT JOIN leases_lease l ON l.unit_id = u.id AND l.status = 'active'
            GROUP BY p.id, p.name
            ORDER BY occupancy_rate DESC
        """
        
        results = self.execute_raw_query(query)
        
        # Calculate overall occupancy
        total_units = sum(r['total_units'] or 0 for r in results)
        total_occupied = sum(r['occupied_units'] or 0 for r in results)
        overall_rate = (total_occupied / total_units * 100) if total_units > 0 else 0
        
        return {
            'overall_occupancy_rate': round(overall_rate, 2),
            'total_properties': len(results),
            'total_units': total_units,
            'occupied_units': total_occupied,
            'vacant_units': total_units - total_occupied,
            'property_breakdown': results
        }
    
    def get_rent_roll_summary(self, start_date: datetime = None, end_date: datetime = None) -> Dict[str, Any]:
        """Calculate rent roll summary."""
        query = """
            SELECT 
                p.id as property_id,
                p.name as property_name,
                COUNT(u.id) as total_units,
                COUNT(CASE WHEN l.status = 'active' THEN 1 END) as occupied_units,
                SUM(CASE WHEN l.status = 'active' THEN l.monthly_rent ELSE 0 END) as actual_rent,
                SUM(u.market_rent) as market_rent,
                SUM(CASE WHEN l.status = 'active' THEN l.monthly_rent ELSE 0 END) as scheduled_rent,
                SUM(CASE WHEN l.status = 'active' AND l.end_date < NOW() THEN l.monthly_rent ELSE 0 END) as delinquent_rent
            FROM properties_property p
            LEFT JOIN properties_unit u ON u.property_id = p.id
            LEFT JOIN leases_lease l ON l.unit_id = u.id AND l.status = 'active'
            GROUP BY p.id, p.name
            ORDER BY actual_rent DESC
        """
        
        results = self.execute_raw_query(query)
        
        # Calculate totals
        total_actual = sum(float(r['actual_rent'] or 0) for r in results)
        total_market = sum(float(r['market_rent'] or 0) for r in results)
        total_scheduled = sum(float(r['scheduled_rent'] or 0) for r in results)
        
        return {
            'total_actual_rent': round(total_actual, 2),
            'total_market_rent': round(total_market, 2),
            'total_scheduled_rent': round(total_scheduled, 2),
            'rent_variance': round(total_actual - total_market, 2),
            'rent_variance_percent': round((total_actual - total_market) / total_market * 100, 2) if total_market > 0 else 0,
            'property_breakdown': results
        }
    
    def get_unit_turnover_rate(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Calculate unit turnover rates."""
        query = """
            SELECT 
                p.id as property_id,
                p.name as property_name,
                COUNT(u.id) as total_units,
                COUNT(CASE WHEN l.end_date BETWEEN '{start_date}' AND '{end_date}' 
                      AND l.status = 'terminated' THEN 1 END) as turnovers,
                ROUND(
                    COUNT(CASE WHEN l.end_date BETWEEN '{start_date}' AND '{end_date}' 
                          AND l.status = 'terminated' THEN 1 END) * 100.0 / 
                    NULLIF(COUNT(u.id), 0), 2
                ) as turnover_rate
            FROM properties_property p
            LEFT JOIN properties_unit u ON u.property_id = p.id
            LEFT JOIN leases_lease l ON l.unit_id = u.id
            GROUP BY p.id, p.name
            ORDER BY turnover_rate DESC
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        # Calculate overall turnover
        total_units = sum(r['total_units'] or 0 for r in results)
        total_turnovers = sum(r['turnovers'] or 0 for r in results)
        overall_rate = (total_turnovers / total_units * 100) if total_units > 0 else 0
        
        return {
            'overall_turnover_rate': round(overall_rate, 2),
            'total_turnovers': total_turnovers,
            'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}",
            'property_breakdown': results
        }
    
    def get_property_performance_metrics(self) -> Dict[str, Any]:
        """Get comprehensive property performance metrics."""
        query = """
            SELECT 
                p.id as property_id,
                p.name as property_name,
                p.property_type,
                p.total_units,
                COUNT(l.id) as active_leases,
                AVG(l.monthly_rent) as avg_rent,
                MIN(l.monthly_rent) as min_rent,
                MAX(l.monthly_rent) as max_rent,
                COUNT(CASE WHEN l.status = 'active' THEN 1 END) as occupied_units,
                COUNT(CASE WHEN u.status = 'vacant' THEN 1 END) as vacant_units,
                COUNT(CASE WHEN u.status = 'maintenance' THEN 1 END) as maintenance_units,
                ROUND(
                    COUNT(CASE WHEN l.status = 'active' THEN 1 END) * 100.0 / 
                    NULLIF(p.total_units, 0), 2
                ) as occupancy_rate
            FROM properties_property p
            LEFT JOIN properties_unit u ON u.property_id = p.id
            LEFT JOIN leases_lease l ON l.unit_id = u.id AND l.status = 'active'
            GROUP BY p.id, p.name, p.property_type, p.total_units
            ORDER BY occupancy_rate DESC
        """
        
        results = self.execute_raw_query(query)
        
        return {
            'property_count': len(results),
            'properties': results,
            'summary': {
                'total_units': sum(r['total_units'] or 0 for r in results),
                'total_occupied': sum(r['occupied_units'] or 0 for r in results),
                'total_vacant': sum(r['vacant_units'] or 0 for r in results),
                'avg_occupancy_rate': round(sum(r['occupancy_rate'] or 0 for r in results) / len(results), 2) if results else 0
            }
        }


# =============================================================================
# LEASE ANALYTICS
# =============================================================================

class LeaseAnalytics(BaseAnalyticsAggregator):
    """
    Aggregator for lease-related analytics and KPIs.
    """
    
    def get_lease_expiration_analysis(self, months_ahead: int = 12) -> Dict[str, Any]:
        """Analyze lease expirations over time."""
        end_date = timezone.now() + timedelta(days=months_ahead * 30)
        
        query = """
            SELECT 
                DATE_TRUNC('month', l.end_date) as expiration_month,
                COUNT(l.id) as expiring_leases,
                SUM(l.monthly_rent) as expiring_rent,
                AVG(l.monthly_rent) as avg_expiring_rent
            FROM leases_lease l
            WHERE l.end_date BETWEEN NOW() AND '{end_date}'
            AND l.status = 'active'
            GROUP BY DATE_TRUNC('month', l.end_date)
            ORDER BY expiration_month
        """
        
        results = self.execute_raw_query(query, {
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        total_expiring = sum(r['expiring_leases'] or 0 for r in results)
        total_rent_impact = sum(float(r['expiring_rent'] or 0) for r in results)
        
        return {
            'expiration_timeline': results,
            'total_expiring_leases': total_expiring,
            'total_rent_impact': round(total_rent_impact, 2),
            'analysis_period': f"Next {months_ahead} months",
            'avg_monthly_expirations': round(total_expiring / months_ahead, 1) if months_ahead > 0 else 0
        }
    
    def get_lease_renewal_analysis(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze lease renewal patterns."""
        query = """
            SELECT 
                COUNT(CASE WHEN l.renewal_status = 'renewed' THEN 1 END) as renewed_leases,
                COUNT(CASE WHEN l.renewal_status = 'not_renewed' THEN 1 END) as not_renewed_leases,
                COUNT(CASE WHEN l.renewal_status = 'pending' THEN 1 END) as pending_renewals,
                COUNT(l.id) as total_expiring_leases,
                ROUND(
                    COUNT(CASE WHEN l.renewal_status = 'renewed' THEN 1 END) * 100.0 / 
                    NULLIF(COUNT(l.id), 0), 2
                ) as renewal_rate,
                AVG(CASE WHEN l.renewal_status = 'renewed' THEN l.monthly_rent END) as avg_renewed_rent,
                AVG(CASE WHEN l.renewal_status = 'not_renewed' THEN l.monthly_rent END) as avg_not_renewed_rent
            FROM leases_lease l
            WHERE l.end_date BETWEEN '{start_date}' AND '{end_date}'
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        result = results[0] if results else {}
        
        return {
            'renewal_rate': result.get('renewal_rate', 0),
            'renewed_leases': result.get('renewed_leases', 0),
            'not_renewed_leases': result.get('not_renewed_leases', 0),
            'pending_renewals': result.get('pending_renewals', 0),
            'total_expiring_leases': result.get('total_expiring_leases', 0),
            'avg_renewed_rent': round(float(result.get('avg_renewed_rent', 0) or 0), 2),
            'avg_not_renewed_rent': round(float(result.get('avg_not_renewed_rent', 0) or 0), 2),
            'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
        }
    
    def get_rent_increase_analysis(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze rent increases and market trends."""
        query = """
            SELECT 
                l.id as lease_id,
                l.monthly_rent as current_rent,
                l.previous_rent,
                l.rent_increase_amount,
                l.rent_increase_percent,
                p.name as property_name,
                u.unit_number
            FROM leases_lease l
            JOIN properties_unit u ON l.unit_id = u.id
            JOIN properties_property p ON u.property_id = p.id
            WHERE l.rent_increase_date BETWEEN '{start_date}' AND '{end_date}'
            AND l.rent_increase_amount IS NOT NULL
            ORDER BY l.rent_increase_percent DESC
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        if results:
            increases = [float(r['rent_increase_amount'] or 0) for r in results]
            percentages = [float(r['rent_increase_percent'] or 0) for r in results]
            
            avg_increase = sum(increases) / len(increases)
            avg_percent = sum(percentages) / len(percentages)
            max_increase = max(increases)
            min_increase = min(increases)
        else:
            avg_increase = avg_percent = max_increase = min_increase = 0
        
        return {
            'rent_increases': results,
            'total_increases': len(results),
            'avg_increase_amount': round(avg_increase, 2),
            'avg_increase_percent': round(avg_percent, 2),
            'max_increase_amount': round(max_increase, 2),
            'min_increase_amount': round(min_increase, 2),
            'total_increase_revenue': round(sum(float(r['rent_increase_amount'] or 0) for r in results), 2),
            'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
        }


# =============================================================================
# MAINTENANCE ANALYTICS
# =============================================================================

class MaintenanceAnalytics(BaseAnalyticsAggregator):
    """
    Aggregator for maintenance-related analytics and KPIs.
    """
    
    def get_maintenance_request_metrics(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze maintenance request patterns and metrics."""
        query = """
            SELECT 
                mr.priority,
                mr.category,
                mr.status,
                COUNT(mr.id) as request_count,
                AVG(EXTRACT(epoch FROM (mr.completed_at - mr.created_at))/3600) as avg_resolution_hours,
                SUM(mr.total_cost) as total_cost,
                AVG(mr.total_cost) as avg_cost
            FROM maintenance_maintenancerequest mr
            WHERE mr.created_at BETWEEN '{start_date}' AND '{end_date}'
            GROUP BY mr.priority, mr.category, mr.status
            ORDER BY request_count DESC
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        # Calculate summary metrics
        total_requests = sum(r['request_count'] or 0 for r in results)
        total_cost = sum(float(r['total_cost'] or 0) for r in results)
        
        completed_results = [r for r in results if r['status'] == 'completed']
        avg_resolution_time = (
            sum(float(r['avg_resolution_hours'] or 0) for r in completed_results) / len(completed_results)
            if completed_results else 0
        )
        
        return {
            'breakdown': results,
            'summary': {
                'total_requests': total_requests,
                'total_cost': round(total_cost, 2),
                'avg_cost_per_request': round(total_cost / total_requests, 2) if total_requests > 0 else 0,
                'avg_resolution_hours': round(avg_resolution_time, 2),
                'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
            }
        }
    
    def get_vendor_performance_metrics(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze vendor performance metrics."""
        query = """
            SELECT 
                v.name as vendor_name,
                v.id as vendor_id,
                COUNT(mr.id) as total_requests,
                COUNT(CASE WHEN mr.status = 'completed' THEN 1 END) as completed_requests,
                AVG(CASE WHEN mr.status = 'completed' 
                    THEN EXTRACT(epoch FROM (mr.completed_at - mr.assigned_at))/3600 END) as avg_completion_hours,
                SUM(mr.total_cost) as total_cost,
                AVG(mr.total_cost) as avg_cost_per_request,
                AVG(mr.tenant_satisfaction_rating) as avg_satisfaction_rating
            FROM vendors_vendor v
            LEFT JOIN maintenance_maintenancerequest mr ON mr.assigned_vendor_id = v.id
                AND mr.created_at BETWEEN '{start_date}' AND '{end_date}'
            GROUP BY v.id, v.name
            HAVING COUNT(mr.id) > 0
            ORDER BY avg_satisfaction_rating DESC NULLS LAST
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        return {
            'vendor_performance': results,
            'vendor_count': len(results),
            'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
        }
    
    def get_maintenance_cost_analysis(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze maintenance costs by various dimensions."""
        query = """
            SELECT 
                p.name as property_name,
                p.id as property_id,
                mr.category,
                COUNT(mr.id) as request_count,
                SUM(mr.total_cost) as total_cost,
                AVG(mr.total_cost) as avg_cost,
                SUM(mr.labor_cost) as total_labor_cost,
                SUM(mr.materials_cost) as total_materials_cost
            FROM maintenance_maintenancerequest mr
            JOIN properties_unit u ON mr.unit_id = u.id
            JOIN properties_property p ON u.property_id = p.id
            WHERE mr.created_at BETWEEN '{start_date}' AND '{end_date}'
            AND mr.total_cost IS NOT NULL
            GROUP BY p.id, p.name, mr.category
            ORDER BY total_cost DESC
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        # Calculate totals
        total_cost = sum(float(r['total_cost'] or 0) for r in results)
        total_labor = sum(float(r['total_labor_cost'] or 0) for r in results)
        total_materials = sum(float(r['total_materials_cost'] or 0) for r in results)
        total_requests = sum(r['request_count'] or 0 for r in results)
        
        return {
            'cost_breakdown': results,
            'summary': {
                'total_maintenance_cost': round(total_cost, 2),
                'total_labor_cost': round(total_labor, 2),
                'total_materials_cost': round(total_materials, 2),
                'labor_percentage': round(total_labor / total_cost * 100, 2) if total_cost > 0 else 0,
                'materials_percentage': round(total_materials / total_cost * 100, 2) if total_cost > 0 else 0,
                'avg_cost_per_request': round(total_cost / total_requests, 2) if total_requests > 0 else 0,
                'total_requests': total_requests,
                'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
            }
        }


# =============================================================================
# FINANCIAL ANALYTICS
# =============================================================================

class FinancialAnalytics(BaseAnalyticsAggregator):
    """
    Aggregator for financial analytics and KPIs.
    """
    
    def get_revenue_analysis(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze revenue streams and trends."""
        query = """
            SELECT 
                DATE_TRUNC('month', p.payment_date) as payment_month,
                SUM(CASE WHEN p.payment_type = 'rent' THEN p.amount ELSE 0 END) as rent_revenue,
                SUM(CASE WHEN p.payment_type = 'fee' THEN p.amount ELSE 0 END) as fee_revenue,
                SUM(CASE WHEN p.payment_type = 'deposit' THEN p.amount ELSE 0 END) as deposit_revenue,
                SUM(CASE WHEN p.payment_type = 'other' THEN p.amount ELSE 0 END) as other_revenue,
                SUM(p.amount) as total_revenue,
                COUNT(p.id) as payment_count
            FROM financial_payment p
            WHERE p.payment_date BETWEEN '{start_date}' AND '{end_date}'
            AND p.status = 'completed'
            GROUP BY DATE_TRUNC('month', p.payment_date)
            ORDER BY payment_month
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        # Calculate totals and trends
        total_revenue = sum(float(r['total_revenue'] or 0) for r in results)
        total_rent = sum(float(r['rent_revenue'] or 0) for r in results)
        total_fees = sum(float(r['fee_revenue'] or 0) for r in results)
        
        return {
            'monthly_breakdown': results,
            'summary': {
                'total_revenue': round(total_revenue, 2),
                'rent_revenue': round(total_rent, 2),
                'fee_revenue': round(total_fees, 2),
                'rent_percentage': round(total_rent / total_revenue * 100, 2) if total_revenue > 0 else 0,
                'fee_percentage': round(total_fees / total_revenue * 100, 2) if total_revenue > 0 else 0,
                'avg_monthly_revenue': round(total_revenue / len(results), 2) if results else 0,
                'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
            }
        }
    
    def get_accounts_receivable_aging(self, as_of_date: datetime = None) -> Dict[str, Any]:
        """Analyze accounts receivable aging."""
        if not as_of_date:
            as_of_date = timezone.now()
        
        query = """
            SELECT 
                t.first_name || ' ' || t.last_name as tenant_name,
                t.id as tenant_id,
                p.name as property_name,
                u.unit_number,
                i.amount as outstanding_amount,
                i.due_date,
                CURRENT_DATE - i.due_date as days_overdue,
                CASE 
                    WHEN CURRENT_DATE - i.due_date <= 0 THEN 'current'
                    WHEN CURRENT_DATE - i.due_date <= 30 THEN '1_30_days'
                    WHEN CURRENT_DATE - i.due_date <= 60 THEN '31_60_days'
                    WHEN CURRENT_DATE - i.due_date <= 90 THEN '61_90_days'
                    ELSE 'over_90_days'
                END as aging_bucket
            FROM financial_invoice i
            JOIN tenants_tenant t ON i.tenant_id = t.id
            JOIN leases_lease l ON i.lease_id = l.id
            JOIN properties_unit u ON l.unit_id = u.id
            JOIN properties_property p ON u.property_id = p.id
            WHERE i.status = 'outstanding'
            AND i.due_date <= '{as_of_date}'
            ORDER BY days_overdue DESC
        """
        
        results = self.execute_raw_query(query, {
            'as_of_date': as_of_date.strftime('%Y-%m-%d')
        })
        
        # Aggregate by aging buckets
        aging_summary = {
            'current': {'count': 0, 'amount': 0},
            '1_30_days': {'count': 0, 'amount': 0},
            '31_60_days': {'count': 0, 'amount': 0},
            '61_90_days': {'count': 0, 'amount': 0},
            'over_90_days': {'count': 0, 'amount': 0}
        }
        
        for record in results:
            bucket = record['aging_bucket']
            aging_summary[bucket]['count'] += 1
            aging_summary[bucket]['amount'] += float(record['outstanding_amount'] or 0)
        
        total_outstanding = sum(bucket['amount'] for bucket in aging_summary.values())
        
        return {
            'aging_detail': results,
            'aging_summary': aging_summary,
            'total_outstanding': round(total_outstanding, 2),
            'total_invoices': len(results),
            'as_of_date': as_of_date.strftime('%Y-%m-%d')
        }
    
    def get_expense_analysis(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Analyze expense patterns and categories."""
        query = """
            SELECT 
                e.category,
                e.subcategory,
                DATE_TRUNC('month', e.expense_date) as expense_month,
                COUNT(e.id) as expense_count,
                SUM(e.amount) as total_amount,
                AVG(e.amount) as avg_amount,
                p.name as property_name
            FROM financial_expense e
            LEFT JOIN properties_property p ON e.property_id = p.id
            WHERE e.expense_date BETWEEN '{start_date}' AND '{end_date}'
            GROUP BY e.category, e.subcategory, DATE_TRUNC('month', e.expense_date), p.name
            ORDER BY total_amount DESC
        """
        
        results = self.execute_raw_query(query, {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        })
        
        # Aggregate by category
        category_summary = {}
        total_expenses = 0
        
        for record in results:
            category = record['category']
            amount = float(record['total_amount'] or 0)
            
            if category not in category_summary:
                category_summary[category] = {'count': 0, 'amount': 0}
            
            category_summary[category]['count'] += record['expense_count'] or 0
            category_summary[category]['amount'] += amount
            total_expenses += amount
        
        return {
            'expense_detail': results,
            'category_summary': category_summary,
            'total_expenses': round(total_expenses, 2),
            'expense_count': len(results),
            'avg_expense_amount': round(total_expenses / len(results), 2) if results else 0,
            'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
        }
    
    def get_profit_loss_summary(self, start_date: datetime, end_date: datetime) -> Dict[str, Any]:
        """Generate profit and loss summary."""
        # Get revenue
        revenue_data = self.get_revenue_analysis(start_date, end_date)
        total_revenue = revenue_data['summary']['total_revenue']
        
        # Get expenses
        expense_data = self.get_expense_analysis(start_date, end_date)
        total_expenses = expense_data['total_expenses']
        
        # Calculate profit metrics
        gross_profit = total_revenue - total_expenses
        profit_margin = (gross_profit / total_revenue * 100) if total_revenue > 0 else 0
        
        return {
            'revenue': {
                'total_revenue': total_revenue,
                'breakdown': revenue_data['monthly_breakdown']
            },
            'expenses': {
                'total_expenses': total_expenses,
                'breakdown': expense_data['category_summary']
            },
            'profit_metrics': {
                'gross_profit': round(gross_profit, 2),
                'profit_margin_percent': round(profit_margin, 2),
                'revenue_per_unit': 0,  # Would need unit count
                'expense_per_unit': 0   # Would need unit count
            },
            'period': f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
        }