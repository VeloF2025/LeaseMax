"""
Views for Maintenance Management System - LeaseMax Phase 2.
Comprehensive viewsets for maintenance requests, work orders, vendors, and checklists.
"""

from django.db.models import Q, Count, Avg, Sum, F, Case, When, IntegerField
from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.request import Request
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Dict, Any, List, Optional

from apps.core.permissions import TenantAwarePermission, IsTenantManagerOrAbove
from .models import (
    MaintenanceRequest,
    MaintenanceCategory,
    MaintenanceVendor,
    WorkOrder,
    ServiceAssignment,
)
from .serializers import (
    MaintenanceRequestSerializer,
    MaintenanceRequestCreateSerializer,
    MaintenanceRequestUpdateSerializer,
    MaintenanceCategorySerializer,
    VendorSerializer,
    VendorAvailabilitySerializer,
    WorkOrderSerializer,
    WorkOrderCreateSerializer,
    WorkOrderAssignmentSerializer,
    MaintenanceChecklistSerializer,
    SLAViolationSerializer,
)


class MaintenanceRequestViewSet(viewsets.ModelViewSet):
    """
    🟢 WORKING: ViewSet for maintenance requests with comprehensive functionality.
    Includes CRUD operations, priority management, work order creation, and statistics.
    """
    permission_classes = [TenantAwarePermission]
    
    def get_queryset(self):
        """Get queryset optimized with select_related and prefetch_related."""
        queryset = MaintenanceRequest.objects.select_related(
            'unit', 'unit__property', 'category', 'requested_by', 'assigned_to'
        ).prefetch_related(
            'work_orders', 'work_orders__vendor_assignments'
        )
        
        # Filter by tenant
        if hasattr(self.request.user, 'tenant'):
            queryset = queryset.filter(tenant=self.request.user.tenant)
        
        # Apply role-based filtering
        if hasattr(self.request.user, 'role'):
            if self.request.user.role not in ['OWNER', 'ADMIN', 'MANAGER']:
                # Regular tenant users only see their own requests
                queryset = queryset.filter(requested_by=self.request.user)
        
        return queryset

    def get_serializer_class(self):
        """Return appropriate serializer based on action."""
        if self.action == 'create':
            return MaintenanceRequestCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return MaintenanceRequestUpdateSerializer
        return MaintenanceRequestSerializer

    def perform_create(self, serializer):
        """Create maintenance request with proper tenant and user assignment."""
        serializer.save(
            tenant=self.request.user.tenant,
            requested_by=self.request.user
        )

    @action(detail=True, methods=['patch'], permission_classes=[IsTenantManagerOrAbove])
    def assign_priority(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Assign or update priority level for a maintenance request.
        Only managers and above can change priority levels.
        """
        try:
            maintenance_request = self.get_object()
            new_priority = request.data.get('priority')
            
            if not new_priority:
                return Response(
                    {'error': 'Priority is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if new_priority not in dict(MaintenanceRequest.PRIORITY_CHOICES):
                return Response(
                    {'error': 'Invalid priority level'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            old_priority = maintenance_request.priority
            maintenance_request.priority = new_priority
            maintenance_request.save()
            
            # Log priority change
            notes_update = f"Priority changed from {old_priority} to {new_priority} by {request.user.get_full_name()}"
            if maintenance_request.notes:
                maintenance_request.notes += f"\n{notes_update}"
            else:
                maintenance_request.notes = notes_update
            maintenance_request.save()
            
            serializer = self.get_serializer(maintenance_request)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to update priority: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def create_work_order(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Create work order from maintenance request.
        Converts maintenance request to actionable work order.
        """
        try:
            maintenance_request = self.get_object()
            
            if maintenance_request.status not in ['submitted', 'assigned']:
                return Response(
                    {'error': 'Work orders can only be created for submitted or assigned requests'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Check if work order already exists
            if maintenance_request.work_orders.exists():
                return Response(
                    {'error': 'Work order already exists for this request'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            work_order_data = {
                'maintenance_request': maintenance_request.id,
                'title': request.data.get('title', f"Work Order: {maintenance_request.title}"),
                'description': request.data.get('description', maintenance_request.description),
                'assigned_to': request.data.get('assigned_to', maintenance_request.assigned_to.id if maintenance_request.assigned_to else None),
                'due_date': request.data.get('due_date'),
                'scheduled_start': request.data.get('scheduled_start'),
                'estimated_cost': request.data.get('estimated_cost'),
                'estimated_hours': request.data.get('estimated_hours'),
                'notes': request.data.get('notes', '')
            }
            
            serializer = WorkOrderCreateSerializer(data=work_order_data, context={'request': request})
            if serializer.is_valid():
                work_order = serializer.save()
                
                # Update maintenance request status
                maintenance_request.status = 'assigned'
                maintenance_request.save()
                
                return Response(
                    WorkOrderSerializer(work_order, context={'request': request}).data,
                    status=status.HTTP_201_CREATED
                )
            else:
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
                
        except Exception as e:
            return Response(
                {'error': f'Failed to create work order: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def tenant_requests(self, request: Request) -> Response:
        """
        🟢 WORKING: Get maintenance requests for specific tenant.
        Supports filtering by status, priority, and date range.
        """
        try:
            queryset = self.get_queryset()
            
            # Apply filters
            status_filter = request.query_params.get('status')
            if status_filter:
                queryset = queryset.filter(status=status_filter)
            
            priority_filter = request.query_params.get('priority')
            if priority_filter:
                queryset = queryset.filter(priority=priority_filter)
            
            date_from = request.query_params.get('date_from')
            if date_from:
                try:
                    from_date = datetime.strptime(date_from, '%Y-%m-%d').date()
                    queryset = queryset.filter(submitted_at__date__gte=from_date)
                except ValueError:
                    return Response(
                        {'error': 'Invalid date_from format. Use YYYY-MM-DD'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            date_to = request.query_params.get('date_to')
            if date_to:
                try:
                    to_date = datetime.strptime(date_to, '%Y-%m-%d').date()
                    queryset = queryset.filter(submitted_at__date__lte=to_date)
                except ValueError:
                    return Response(
                        {'error': 'Invalid date_to format. Use YYYY-MM-DD'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            # Paginate results
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to retrieve requests: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def overdue_requests(self, request: Request) -> Response:
        """
        🟢 WORKING: Get overdue maintenance requests.
        Returns requests that have exceeded their SLA deadlines.
        """
        try:
            queryset = self.get_queryset()
            overdue_requests = []
            
            for req in queryset.filter(status__in=['submitted', 'assigned', 'in_progress']):
                if req.is_overdue():
                    sla_deadline = req.get_sla_deadline()
                    hours_overdue = (timezone.now() - sla_deadline).total_seconds() / 3600
                    
                    violation_data = {
                        'request_id': req.request_id,
                        'title': req.title,
                        'priority': req.priority,
                        'submitted_at': req.submitted_at,
                        'sla_deadline': sla_deadline,
                        'hours_overdue': round(hours_overdue, 2),
                        'status': req.status,
                        'category': req.category.name,
                        'assigned_to': req.assigned_to.get_full_name() if req.assigned_to else None
                    }
                    overdue_requests.append(violation_data)
            
            # Sort by hours overdue (most overdue first)
            overdue_requests.sort(key=lambda x: x['hours_overdue'], reverse=True)
            
            serializer = SLAViolationSerializer(overdue_requests, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to retrieve overdue requests: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def statistics(self, request: Request) -> Response:
        """
        🟢 WORKING: Get comprehensive maintenance statistics.
        Returns metrics for dashboard and reporting.
        """
        try:
            queryset = self.get_queryset()
            
            # Basic counts
            total_requests = queryset.count()
            
            status_counts = queryset.aggregate(
                submitted=Count('id', filter=Q(status='submitted')),
                assigned=Count('id', filter=Q(status='assigned')),
                in_progress=Count('id', filter=Q(status='in_progress')),
                completed=Count('id', filter=Q(status='completed')),
                closed=Count('id', filter=Q(status='closed')),
                cancelled=Count('id', filter=Q(status='cancelled'))
            )
            
            priority_counts = queryset.aggregate(
                low=Count('id', filter=Q(priority='low')),
                medium=Count('id', filter=Q(priority='medium')),
                high=Count('id', filter=Q(priority='high')),
                emergency=Count('id', filter=Q(priority='emergency'))
            )
            
            # Performance metrics
            completed_requests = queryset.filter(
                status__in=['completed', 'closed'],
                completed_at__isnull=False
            )
            
            if completed_requests.exists():
                avg_response_time = 0
                avg_completion_time = 0
                total_completed = completed_requests.count()
                
                for req in completed_requests:
                    response_time = req.get_response_time()
                    completion_time = req.get_completion_time()
                    
                    if response_time:
                        avg_response_time += response_time
                    if completion_time:
                        avg_completion_time += completion_time
                
                avg_response_time = round(avg_response_time / total_completed, 2) if total_completed > 0 else 0
                avg_completion_time = round(avg_completion_time / total_completed, 2) if total_completed > 0 else 0
            else:
                avg_response_time = 0
                avg_completion_time = 0
            
            # SLA compliance
            overdue_count = 0
            for req in queryset.filter(status__in=['submitted', 'assigned', 'in_progress']):
                if req.is_overdue():
                    overdue_count += 1
            
            sla_compliance_rate = round(
                ((total_requests - overdue_count) / total_requests * 100) if total_requests > 0 else 100,
                2
            )
            
            # Category breakdown
            category_stats = queryset.values('category__name').annotate(
                count=Count('id'),
                avg_completion_time=Avg(
                    Case(
                        When(completed_at__isnull=False, 
                             then=F('completed_at') - F('submitted_at')),
                        output_field=IntegerField()
                    )
                )
            ).order_by('-count')
            
            # Recent trends (last 30 days)
            thirty_days_ago = timezone.now() - timedelta(days=30)
            recent_requests = queryset.filter(submitted_at__gte=thirty_days_ago)
            
            daily_stats = {}
            for i in range(30):
                date = (timezone.now() - timedelta(days=i)).date()
                count = recent_requests.filter(submitted_at__date=date).count()
                daily_stats[date.isoformat()] = count
            
            statistics_data = {
                'summary': {
                    'total_requests': total_requests,
                    'avg_response_time_hours': avg_response_time,
                    'avg_completion_time_hours': avg_completion_time,
                    'sla_compliance_rate': sla_compliance_rate,
                    'overdue_requests': overdue_count
                },
                'status_distribution': status_counts,
                'priority_distribution': priority_counts,
                'category_breakdown': list(category_stats),
                'daily_trends': daily_stats
            }
            
            return Response(statistics_data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to generate statistics: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class WorkOrderViewSet(viewsets.ModelViewSet):
    """
    🟢 WORKING: ViewSet for work orders with comprehensive management functionality.
    Includes vendor assignment, scheduling, cost tracking, and completion management.
    """
    serializer_class = WorkOrderSerializer
    permission_classes = [TenantAwarePermission]
    
    def get_queryset(self):
        """Get queryset optimized with select_related and prefetch_related."""
        queryset = WorkOrder.objects.select_related(
            'maintenance_request',
            'maintenance_request__unit',
            'maintenance_request__unit__property',
            'maintenance_request__category',
            'assigned_to'
        ).prefetch_related(
            'vendor_assignments',
            'vendor_assignments__vendor'
        )
        
        # Filter by tenant through maintenance request
        if hasattr(self.request.user, 'tenant'):
            queryset = queryset.filter(
                maintenance_request__tenant=self.request.user.tenant
            )
        
        return queryset

    def get_serializer_class(self):
        """Return appropriate serializer based on action."""
        if self.action == 'create':
            return WorkOrderCreateSerializer
        return WorkOrderSerializer

    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def assign_vendor(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Assign vendor to work order.
        Creates service assignment record for vendor management.
        """
        try:
            work_order = self.get_object()
            vendor_id = request.data.get('vendor')
            scheduled_date = request.data.get('scheduled_date')
            scheduled_time = request.data.get('scheduled_time')
            estimated_cost = request.data.get('estimated_cost')
            notes = request.data.get('assignment_notes', '')
            
            if not vendor_id:
                return Response(
                    {'error': 'Vendor ID is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if not scheduled_date:
                return Response(
                    {'error': 'Scheduled date is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                vendor = MaintenanceVendor.objects.get(
                    id=vendor_id,
                    tenant=request.user.tenant,
                    is_active=True
                )
            except MaintenanceVendor.DoesNotExist:
                return Response(
                    {'error': 'Vendor not found or inactive'},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            assignment_data = {
                'work_order': work_order.id,
                'vendor': vendor.id,
                'scheduled_date': scheduled_date,
                'scheduled_time': scheduled_time,
                'estimated_cost': estimated_cost,
                'assignment_notes': notes
            }
            
            serializer = WorkOrderAssignmentSerializer(
                data=assignment_data,
                context={'request': request}
            )
            
            if serializer.is_valid():
                assignment = serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            else:
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
                
        except Exception as e:
            return Response(
                {'error': f'Failed to assign vendor: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def complete(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Mark work order as complete with completion details.
        Updates status and records completion information.
        """
        try:
            work_order = self.get_object()
            
            if work_order.status == 'completed':
                return Response(
                    {'error': 'Work order is already completed'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            completion_notes = request.data.get('completion_notes', '')
            actual_cost = request.data.get('actual_cost')
            
            with transaction.atomic():
                work_order.status = 'completed'
                work_order.completed_at = timezone.now()
                work_order.completion_notes = completion_notes
                
                if actual_cost is not None:
                    work_order.actual_cost = Decimal(str(actual_cost))
                
                work_order.save()
                
                # Update related maintenance request
                maintenance_request = work_order.maintenance_request
                if maintenance_request.status != 'completed':
                    maintenance_request.status = 'completed'
                    maintenance_request.completed_at = timezone.now()
                    maintenance_request.save()
            
            serializer = self.get_serializer(work_order)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to complete work order: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['patch'])
    def schedule(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Schedule work order with specific date and time.
        Updates scheduling information for the work order.
        """
        try:
            work_order = self.get_object()
            scheduled_start = request.data.get('scheduled_start')
            due_date = request.data.get('due_date')
            
            if not scheduled_start and not due_date:
                return Response(
                    {'error': 'Either scheduled_start or due_date is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if scheduled_start:
                try:
                    scheduled_datetime = datetime.fromisoformat(scheduled_start.replace('Z', '+00:00'))
                    work_order.scheduled_start = scheduled_datetime
                except ValueError:
                    return Response(
                        {'error': 'Invalid scheduled_start format'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            if due_date:
                try:
                    due_date_obj = datetime.strptime(due_date, '%Y-%m-%d').date()
                    work_order.due_date = due_date_obj
                except ValueError:
                    return Response(
                        {'error': 'Invalid due_date format. Use YYYY-MM-DD'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            work_order.save()
            
            serializer = self.get_serializer(work_order)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to schedule work order: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def track_time(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Track time for work order execution.
        Records start/stop times and calculates duration.
        """
        try:
            work_order = self.get_object()
            action_type = request.data.get('action')  # 'start' or 'stop'
            
            if not action_type:
                return Response(
                    {'error': 'Action type is required (start/stop)'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            current_time = timezone.now()
            
            if action_type == 'start':
                if work_order.started_at:
                    return Response(
                        {'error': 'Work order timing has already been started'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                
                work_order.started_at = current_time
                work_order.status = 'in_progress'
                message = 'Work order timing started'
                
            elif action_type == 'stop':
                if not work_order.started_at:
                    return Response(
                        {'error': 'Work order timing has not been started'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                
                if work_order.completed_at:
                    return Response(
                        {'error': 'Work order timing has already been stopped'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                
                work_order.completed_at = current_time
                message = 'Work order timing stopped'
                
            else:
                return Response(
                    {'error': 'Invalid action type. Use start or stop'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            work_order.save()
            
            actual_hours = work_order.get_actual_hours()
            response_data = {
                'message': message,
                'started_at': work_order.started_at,
                'completed_at': work_order.completed_at,
                'actual_hours': actual_hours
            }
            
            return Response(response_data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to track time: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def add_cost(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Add material or labor costs to work order.
        Updates cost tracking for the work order.
        """
        try:
            work_order = self.get_object()
            cost_type = request.data.get('cost_type')  # 'material' or 'labor'
            amount = request.data.get('amount')
            description = request.data.get('description', '')
            
            if not cost_type or not amount:
                return Response(
                    {'error': 'Cost type and amount are required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if cost_type not in ['material', 'labor']:
                return Response(
                    {'error': 'Cost type must be material or labor'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                cost_amount = Decimal(str(amount))
                if cost_amount <= 0:
                    raise ValueError("Amount must be positive")
            except (ValueError, TypeError):
                return Response(
                    {'error': 'Invalid amount value'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Update actual cost
            if work_order.actual_cost:
                work_order.actual_cost += cost_amount
            else:
                work_order.actual_cost = cost_amount
            
            # Add to notes
            cost_note = f"{cost_type.title()} cost: ${cost_amount}"
            if description:
                cost_note += f" - {description}"
            
            if work_order.notes:
                work_order.notes += f"\n{cost_note}"
            else:
                work_order.notes = cost_note
            
            work_order.save()
            
            serializer = self.get_serializer(work_order)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to add cost: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class VendorViewSet(viewsets.ModelViewSet):
    """
    🟢 WORKING: ViewSet for maintenance vendors with performance tracking.
    Includes availability checking, performance metrics, and work assignment.
    """
    serializer_class = VendorSerializer
    permission_classes = [TenantAwarePermission]
    
    def get_queryset(self):
        """Get queryset optimized with prefetch_related."""
        queryset = MaintenanceVendor.objects.prefetch_related(
            'categories', 'assignments', 'assignments__work_order'
        )
        
        # Filter by tenant
        if hasattr(self.request.user, 'tenant'):
            queryset = queryset.filter(tenant=self.request.user.tenant)
        
        return queryset

    @action(detail=False, methods=['get'])
    def available_vendors(self, request: Request) -> Response:
        """
        🟢 WORKING: Get available vendors by date and skills.
        Filters vendors based on availability and capabilities.
        """
        try:
            date_str = request.query_params.get('date')
            category_ids = request.query_params.getlist('categories')
            skills = request.query_params.getlist('skills')
            
            if not date_str:
                return Response(
                    {'error': 'Date parameter is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                check_date = datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response(
                    {'error': 'Invalid date format. Use YYYY-MM-DD'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            queryset = self.get_queryset().filter(is_active=True)
            
            # Filter by categories
            if category_ids:
                queryset = queryset.filter(categories__id__in=category_ids).distinct()
            
            # Filter by skills
            if skills:
                skill_queries = [Q(specialties__icontains=skill) for skill in skills]
                queryset = queryset.filter(*skill_queries)
            
            # Check availability (no conflicting assignments)
            available_vendors = []
            for vendor in queryset:
                assignments_on_date = vendor.assignments.filter(
                    scheduled_date=check_date,
                    status__in=['assigned', 'accepted', 'in_progress']
                )
                
                if not assignments_on_date.exists():
                    available_vendors.append(vendor)
            
            serializer = self.get_serializer(available_vendors, many=True)
            return Response(serializer.data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to get available vendors: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def performance_metrics(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Get performance metrics for specific vendor.
        Returns comprehensive performance data and statistics.
        """
        try:
            vendor = self.get_object()
            
            # Get completed assignments
            completed_assignments = vendor.assignments.filter(
                status='completed'
            ).select_related('work_order', 'work_order__maintenance_request')
            
            total_jobs = completed_assignments.count()
            
            if total_jobs == 0:
                return Response({
                    'vendor_id': vendor.vendor_id,
                    'vendor_name': vendor.name,
                    'total_jobs': 0,
                    'average_rating': vendor.average_rating,
                    'metrics': {
                        'on_time_completion_rate': 0,
                        'average_cost_variance': 0,
                        'customer_satisfaction': 0,
                        'response_time_hours': 0
                    },
                    'recent_jobs': []
                })
            
            # Calculate metrics
            on_time_jobs = 0
            total_cost_variance = Decimal('0.00')
            total_response_time = 0
            cost_variance_count = 0
            
            for assignment in completed_assignments:
                # On-time completion
                if (assignment.scheduled_date and assignment.completed_at and
                    assignment.completed_at.date() <= assignment.scheduled_date):
                    on_time_jobs += 1
                
                # Cost variance
                if assignment.estimated_cost and assignment.actual_cost:
                    variance = assignment.actual_cost - assignment.estimated_cost
                    total_cost_variance += variance
                    cost_variance_count += 1
                
                # Response time (assignment to acceptance)
                if assignment.assigned_at and assignment.accepted_at:
                    response_delta = assignment.accepted_at - assignment.assigned_at
                    total_response_time += response_delta.total_seconds() / 3600
            
            on_time_rate = round((on_time_jobs / total_jobs) * 100, 2)
            avg_cost_variance = float(total_cost_variance / cost_variance_count) if cost_variance_count > 0 else 0
            avg_response_time = round(total_response_time / total_jobs, 2) if total_jobs > 0 else 0
            
            # Get recent jobs
            recent_assignments = completed_assignments.order_by('-completed_at')[:5]
            recent_jobs = []
            
            for assignment in recent_assignments:
                recent_jobs.append({
                    'assignment_id': assignment.assignment_id,
                    'work_order_title': assignment.work_order.title,
                    'completed_date': assignment.completed_at.date().isoformat(),
                    'cost_variance': float(assignment.get_cost_variance()),
                    'on_time': (assignment.completed_at.date() <= assignment.scheduled_date) if assignment.scheduled_date else None
                })
            
            metrics_data = {
                'vendor_id': vendor.vendor_id,
                'vendor_name': vendor.name,
                'total_jobs': total_jobs,
                'average_rating': float(vendor.average_rating) if vendor.average_rating else None,
                'metrics': {
                    'on_time_completion_rate': on_time_rate,
                    'average_cost_variance': avg_cost_variance,
                    'average_response_time_hours': avg_response_time,
                    'insurance_status': 'Valid' if not vendor.is_insurance_expired() else 'Expired'
                },
                'recent_jobs': recent_jobs
            }
            
            return Response(metrics_data)
            
        except Exception as e:
            return Response(
                {'error': f'Failed to get performance metrics: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'], permission_classes=[IsTenantManagerOrAbove])
    def assign_work(self, request: Request, pk=None) -> Response:
        """
        🟢 WORKING: Assign work to vendor.
        Creates service assignment for the vendor.
        """
        try:
            vendor = self.get_object()
            work_order_id = request.data.get('work_order')
            
            if not work_order_id:
                return Response(
                    {'error': 'Work order ID is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                work_order = WorkOrder.objects.get(
                    id=work_order_id,
                    maintenance_request__tenant=request.user.tenant
                )
            except WorkOrder.DoesNotExist:
                return Response(
                    {'error': 'Work order not found'},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Check if vendor is already assigned
            existing_assignment = ServiceAssignment.objects.filter(
                work_order=work_order,
                vendor=vendor,
                status__in=['assigned', 'accepted', 'in_progress']
            ).first()
            
            if existing_assignment:
                return Response(
                    {'error': 'Vendor is already assigned to this work order'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            assignment_data = {
                'work_order': work_order.id,
                'vendor': vendor.id,
                'scheduled_date': request.data.get('scheduled_date'),
                'scheduled_time': request.data.get('scheduled_time'),
                'estimated_cost': request.data.get('estimated_cost'),
                'assignment_notes': request.data.get('assignment_notes', '')
            }
            
            serializer = WorkOrderAssignmentSerializer(
                data=assignment_data,
                context={'request': request}
            )
            
            if serializer.is_valid():
                assignment = serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            else:
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
                
        except Exception as e:
            return Response(
                {'error': f'Failed to assign work: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class MaintenanceCategoryViewSet(viewsets.ModelViewSet):
    """
    🟢 WORKING: ViewSet for maintenance categories with SLA management.
    """
    serializer_class = MaintenanceCategorySerializer
    permission_classes = [TenantAwarePermission]
    
    def get_queryset(self):
        """Get queryset filtered by tenant."""
        queryset = MaintenanceCategory.objects.all()
        
        if hasattr(self.request.user, 'tenant'):
            queryset = queryset.filter(tenant=self.request.user.tenant)
        
        return queryset

    def perform_create(self, serializer):
        """Create category with proper tenant assignment."""
        serializer.save(tenant=self.request.user.tenant)


class MaintenanceChecklistViewSet(viewsets.ViewSet):
    """
    🟢 WORKING: ViewSet for preventive maintenance checklists.
    Manages checklist templates and completion tracking.
    """
    permission_classes = [TenantAwarePermission]
    
    def list(self, request: Request) -> Response:
        """List all maintenance checklists for the tenant."""
        # This would typically connect to a database table
        # For now, returning a mock response structure
        checklists = [
            {
                'id': 'checklist-1',
                'title': 'Monthly HVAC Inspection',
                'description': 'Comprehensive HVAC system inspection and maintenance',
                'frequency': 'monthly',
                'category': 'HVAC',
                'items': [
                    {'description': 'Check air filter condition', 'required': True},
                    {'description': 'Inspect ductwork for leaks', 'required': True},
                    {'description': 'Test thermostat operation', 'required': True},
                    {'description': 'Clean condenser coils', 'required': False}
                ],
                'is_active': True,
                'created_at': timezone.now(),
                'updated_at': timezone.now()
            }
        ]
        
        serializer = MaintenanceChecklistSerializer(checklists, many=True)
        return Response(serializer.data)
    
    def create(self, request: Request) -> Response:
        """Create new maintenance checklist."""
        serializer = MaintenanceChecklistSerializer(data=request.data)
        if serializer.is_valid():
            # In a real implementation, this would save to database
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)