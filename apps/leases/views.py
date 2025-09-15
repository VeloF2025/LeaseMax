"""
Lease Management Views for LeaseMax - Phase 2
Comprehensive API viewsets for leases, payments, and documents with tenant isolation.
"""

from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Q, Count, Sum, Avg, Prefetch
from django.db import transaction
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiResponse
from drf_spectacular.types import OpenApiTypes
from datetime import date, timedelta
from decimal import Decimal

from apps.leases.models import Lease, LeasePayment
from apps.documents.models import Document
from apps.leases.serializers import (
    LeaseSerializer, LeaseCreateSerializer, LeaseUpdateSerializer,
    LeaseRenewalSerializer, PaymentScheduleSerializer, LeaseDocumentSerializer,
    LeaseTerminationSerializer
)
from apps.core.permissions import TenantAwarePermission
from apps.core.pagination import StandardResultsSetPagination


class LeaseViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing leases with comprehensive features.
    Includes CRUD operations, renewals, terminations, and payment schedule management.
    """
    
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'lease_type', 'lessee', 'unit']
    search_fields = ['lease_id', 'lessee__first_name', 'lessee__last_name', 'lessee__email', 
                    'unit__unit_number', 'unit__property_ref__name']
    ordering_fields = ['start_date', 'end_date', 'created_at', 'monthly_rent']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """
        Get queryset filtered by tenant with optimized queries.
        """
        return Lease.objects.filter(
            tenant=self.request.user.tenant
        ).select_related(
            'unit',
            'unit__property_ref',
            'lessee',
            'lead'
        ).prefetch_related(
            Prefetch(
                'payments',
                queryset=LeasePayment.objects.order_by('due_date')
            )
        )
    
    def get_serializer_class(self):
        """
        Return appropriate serializer based on action.
        """
        if self.action == 'create':
            return LeaseCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return LeaseUpdateSerializer
        elif self.action == 'renew':
            return LeaseRenewalSerializer
        elif self.action == 'terminate':
            return LeaseTerminationSerializer
        else:
            return LeaseSerializer
    
    @extend_schema(
        summary="Activate lease",
        description="Change lease status to active and update unit status",
        responses={200: OpenApiResponse(description="Lease activated successfully")}
    )
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """
        Activate a lease and update related unit status.
        """
        lease = self.get_object()
        
        # Validate that lease can be activated
        if lease.status != 'draft':
            return Response(
                {'error': 'Only draft leases can be activated'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check for overlapping active leases
        overlapping_leases = Lease.objects.filter(
            unit=lease.unit,
            status='active'
        ).filter(
            Q(start_date__lte=lease.end_date) & Q(end_date__gte=lease.start_date)
        ).exclude(pk=lease.pk)
        
        if overlapping_leases.exists():
            return Response(
                {'error': 'Unit has overlapping active lease for the specified dates'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        with transaction.atomic():
            # Activate the lease
            lease.status = 'active'
            lease.save()
            
            # Update unit status
            lease.unit.status = 'occupied'
            lease.unit.save()
            
            # Generate payment schedule if not already generated
            if not lease.payments.exists():
                lease.generate_rent_payments(create_payments=True)
        
        serializer = self.get_serializer(lease)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Renew lease",
        description="Create a renewal lease based on the current lease",
        request=LeaseRenewalSerializer,
        responses={201: LeaseSerializer}
    )
    @action(detail=True, methods=['post'])
    def renew(self, request, pk=None):
        """
        Create a renewal lease based on the current lease.
        """
        current_lease = self.get_object()
        
        # Validate that lease can be renewed
        if current_lease.status not in ['active', 'expired']:
            return Response(
                {'error': 'Only active or expired leases can be renewed'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = LeaseRenewalSerializer(
            data=request.data,
            context={'request': request, 'lease': current_lease}
        )
        serializer.is_valid(raise_exception=True)
        
        # Create renewal lease
        renewal_lease = serializer.create_renewal(current_lease)
        
        # Return the new lease data
        response_serializer = LeaseSerializer(
            renewal_lease,
            context={'request': request}
        )
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)
    
    @extend_schema(
        summary="Terminate lease early",
        description="Handle early lease termination with fees and unit updates",
        request=LeaseTerminationSerializer,
        responses={200: LeaseSerializer}
    )
    @action(detail=True, methods=['post'])
    def terminate(self, request, pk=None):
        """
        Handle early lease termination.
        """
        lease = self.get_object()
        
        # Validate that lease can be terminated
        if lease.status not in ['active', 'draft']:
            return Response(
                {'error': 'Only active or draft leases can be terminated'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = LeaseTerminationSerializer(
            data=request.data,
            context={'request': request, 'lease': lease}
        )
        serializer.is_valid(raise_exception=True)
        
        # Terminate the lease
        terminated_lease = serializer.terminate_lease(lease)
        
        # Return updated lease data
        response_serializer = LeaseSerializer(
            terminated_lease,
            context={'request': request}
        )
        return Response(response_serializer.data)
    
    @extend_schema(
        summary="Generate payment schedule",
        description="Generate or regenerate payment schedule for the lease",
        responses={200: OpenApiResponse(description="Payment schedule generated")}
    )
    @action(detail=True, methods=['post'])
    def generate_payment_schedule(self, request, pk=None):
        """
        Generate or regenerate payment schedule for the lease.
        """
        lease = self.get_object()
        
        # Clear existing unpaid payments
        lease.payments.filter(
            status__in=['pending', 'partial'],
            due_date__gte=timezone.now().date()
        ).delete()
        
        # Generate new payment schedule
        payments = lease.generate_rent_payments(create_payments=True)
        
        # Serialize and return payment data
        serializer = PaymentScheduleSerializer(payments, many=True)
        
        return Response({
            'message': f'Generated {len(payments)} payment records',
            'payments': serializer.data
        })
    
    @extend_schema(
        summary="Get upcoming lease expirations",
        description="Get leases expiring in the next 30-90 days",
        parameters=[
            OpenApiParameter(
                name='days',
                type=OpenApiTypes.INT,
                location=OpenApiParameter.QUERY,
                description='Number of days to look ahead (default: 60)'
            ),
            OpenApiParameter(
                name='max_days',
                type=OpenApiTypes.INT,
                location=OpenApiParameter.QUERY,
                description='Maximum days to look ahead (default: 90)'
            )
        ],
        responses={200: LeaseSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def upcoming_expirations(self, request):
        """
        Get leases expiring within specified timeframe.
        """
        days = int(request.query_params.get('days', 60))
        max_days = int(request.query_params.get('max_days', 90))
        
        # Calculate date range
        today = timezone.now().date()
        start_date = today + timedelta(days=days)
        end_date = today + timedelta(days=max_days)
        
        # Get expiring leases
        queryset = self.get_queryset().filter(
            status='active',
            end_date__gte=start_date,
            end_date__lte=end_date
        ).order_by('end_date')
        
        # Paginate results
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = LeaseSerializer(page, many=True, context={'request': request})
            return self.get_paginated_response(serializer.data)
        
        serializer = LeaseSerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)
    
    @extend_schema(
        summary="Get lease statistics",
        description="Get statistics for leases within the tenant",
        responses={200: OpenApiResponse(description="Lease statistics")}
    )
    @action(detail=False, methods=['get'])
    def statistics(self, request):
        """
        Get lease statistics for the tenant.
        """
        queryset = self.get_queryset()
        
        # Basic counts
        total_leases = queryset.count()
        active_leases = queryset.filter(status='active').count()
        expired_leases = queryset.filter(status='expired').count()
        terminated_leases = queryset.filter(status='terminated').count()
        
        # Financial statistics
        active_leases_qs = queryset.filter(status='active')
        total_monthly_rent = active_leases_qs.aggregate(
            total=Sum('monthly_rent')
        )['total'] or Decimal('0.00')
        
        average_rent = active_leases_qs.aggregate(
            avg=Avg('monthly_rent')
        )['avg'] or Decimal('0.00')
        
        # Expiring leases (next 90 days)
        today = timezone.now().date()
        expiring_soon = active_leases_qs.filter(
            end_date__lte=today + timedelta(days=90)
        ).count()
        
        # Payment statistics
        overdue_payments = LeasePayment.objects.filter(
            lease__tenant=request.user.tenant,
            due_date__lt=today,
            status__in=['pending', 'partial']
        ).count()
        
        # Calculate outstanding balance more accurately
        pending_payments = LeasePayment.objects.filter(
            lease__tenant=request.user.tenant,
            status__in=['pending', 'partial', 'overdue']
        ).aggregate(
            total_due=Sum('amount_due') or Decimal('0.00'),
            total_paid=Sum('amount_paid') or Decimal('0.00')
        )
        
        outstanding_amount = (pending_payments['total_due'] - pending_payments['total_paid'])
        
        statistics = {
            'lease_counts': {
                'total': total_leases,
                'active': active_leases,
                'expired': expired_leases,
                'terminated': terminated_leases,
                'expiring_soon': expiring_soon
            },
            'financial': {
                'total_monthly_rent': str(total_monthly_rent),
                'average_rent': str(average_rent),
                'outstanding_balance': str(outstanding_amount)
            },
            'payments': {
                'overdue_payments': overdue_payments
            }
        }
        
        return Response(statistics)


class PaymentScheduleViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing lease payment schedules.
    """
    
    serializer_class = PaymentScheduleSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['lease', 'payment_type', 'status']
    ordering_fields = ['due_date', 'amount_due', 'created_at']
    ordering = ['due_date']
    
    def get_queryset(self):
        """
        Get payment schedule filtered by tenant.
        """
        return LeasePayment.objects.filter(
            lease__tenant=self.request.user.tenant
        ).select_related(
            'lease',
            'lease__unit',
            'lease__lessee'
        )
    
    @extend_schema(
        summary="Mark payment as paid",
        description="Mark a payment as fully or partially paid",
        request={
            'type': 'object',
            'properties': {
                'amount_paid': {'type': 'number', 'format': 'decimal'},
                'payment_method': {'type': 'string'},
                'payment_date': {'type': 'string', 'format': 'date'},
                'transaction_id': {'type': 'string'},
                'notes': {'type': 'string'}
            }
        },
        responses={200: PaymentScheduleSerializer}
    )
    @action(detail=True, methods=['post'])
    def mark_paid(self, request, pk=None):
        """
        Mark a payment as paid.
        """
        payment = self.get_object()
        
        # Validate payment can be updated
        if payment.status == 'paid':
            return Response(
                {'error': 'Payment is already fully paid'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get payment details
        amount_paid = request.data.get('amount_paid')
        payment_method = request.data.get('payment_method')
        payment_date = request.data.get('payment_date')
        transaction_id = request.data.get('transaction_id')
        notes = request.data.get('notes', '')
        
        # Validate amount
        if not amount_paid:
            return Response(
                {'error': 'Amount paid is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        amount_paid = Decimal(str(amount_paid))
        
        if amount_paid <= 0:
            return Response(
                {'error': 'Amount paid must be positive'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if payment.amount_paid + amount_paid > payment.amount_due:
            return Response(
                {'error': 'Total payment cannot exceed amount due'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update payment
        with transaction.atomic():
            payment.amount_paid += amount_paid
            
            if payment_method:
                payment.payment_method = payment_method
            
            if payment_date:
                payment.payment_date = payment_date
            else:
                payment.payment_date = timezone.now().date()
            
            if transaction_id:
                payment.transaction_id = transaction_id
            
            if notes:
                existing_notes = payment.notes or ''
                payment.notes = f"{existing_notes}\n{notes}" if existing_notes else notes
            
            # Status will be automatically updated by the model's save method
            payment.save()
        
        serializer = self.get_serializer(payment)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Get overdue payments",
        description="Get all overdue payments for the tenant",
        responses={200: PaymentScheduleSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def overdue(self, request):
        """
        Get overdue payments.
        """
        queryset = self.get_queryset().overdue()
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Apply late fees",
        description="Apply late fees to overdue payments",
        responses={200: OpenApiResponse(description="Late fees applied")}
    )
    @action(detail=False, methods=['post'])
    def apply_late_fees(self, request):
        """
        Apply late fees to eligible overdue payments.
        """
        overdue_payments = self.get_queryset().overdue().filter(
            late_fee_applied=False
        )
        
        applied_count = 0
        total_fees = Decimal('0.00')
        
        with transaction.atomic():
            for payment in overdue_payments:
                if payment.apply_late_fee():
                    applied_count += 1
                    total_fees += payment.late_fee_amount
        
        return Response({
            'message': f'Applied late fees to {applied_count} payments',
            'total_fees_applied': str(total_fees),
            'payments_processed': applied_count
        })


class LeaseDocumentViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing lease-related documents.
    """
    
    serializer_class = LeaseDocumentSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category', 'status', 'is_confidential']
    search_fields = ['title', 'description', 'tags']
    ordering_fields = ['title', 'created_at', 'expires_at']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """
        Get lease documents filtered by tenant.
        For now, we'll filter documents by lease-related categories.
        """
        # Get lease-related document categories
        lease_categories = DocumentCategory.objects.filter(
            tenant=self.request.user.tenant,
            name__in=['Lease Agreement', 'Lease Documents', 'Rental Documents']
        )
        
        return Document.objects.filter(
            tenant=self.request.user.tenant,
            category__in=lease_categories
        ).select_related(
            'category',
            'uploaded_by'
        )
    
    def perform_create(self, serializer):
        """
        Set tenant and uploaded_by when creating documents.
        """
        serializer.save(
            tenant=self.request.user.tenant,
            uploaded_by=self.request.user
        )
    
    @extend_schema(
        summary="Get expiring documents",
        description="Get documents expiring within specified days",
        parameters=[
            OpenApiParameter(
                name='days',
                type=OpenApiTypes.INT,
                location=OpenApiParameter.QUERY,
                description='Number of days to look ahead (default: 30)'
            )
        ],
        responses={200: LeaseDocumentSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def expiring(self, request):
        """
        Get documents expiring within specified timeframe.
        """
        days = int(request.query_params.get('days', 30))
        
        queryset = self.get_queryset().filter(
            expires_at__isnull=False,
            expires_at__lte=timezone.now() + timedelta(days=days),
            expires_at__gte=timezone.now()
        ).order_by('expires_at')
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)