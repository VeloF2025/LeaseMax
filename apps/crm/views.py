"""
CRM views for LeaseMax.
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.db.models import Q
from django.utils import timezone

from apps.core.permissions import IsTenantUser
from apps.tenants.models import Tenant
from .models import Lead
from .serializers import LeadSerializer, LeadCreateSerializer, PublicLeadCaptureSerializer


class LeadViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing leads within a tenant.
    """
    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated, IsTenantUser]
    
    def get_queryset(self):
        """Filter leads by the user's tenant."""
        if self.request.user.tenant:
            return Lead.objects.filter(tenant=self.request.user.tenant)
        return Lead.objects.none()
    
    def perform_create(self, serializer):
        """Set the tenant and assigned user when creating a lead."""
        serializer.save(
            tenant=self.request.user.tenant,
            assigned_to=self.request.user
        )
    
    @action(detail=True, methods=['post'])
    def convert(self, request, pk=None):
        """Convert lead to customer."""
        lead = self.get_object()
        
        if lead.status == 'CONVERTED':
            return Response(
                {'detail': 'Lead has already been converted.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # TODO: Create customer from lead
        lead.status = 'CONVERTED'
        lead.converted_at = timezone.now()
        lead.save()
        
        return Response(
            {'detail': 'Lead converted successfully.'},
            status=status.HTTP_200_OK
        )
    
    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Get lead statistics for the tenant."""
        queryset = self.get_queryset()
        
        stats = {
            'total': queryset.count(),
            'by_status': {
                'new': queryset.filter(status='NEW').count(),
                'contacted': queryset.filter(status='CONTACTED').count(),
                'qualified': queryset.filter(status='QUALIFIED').count(),
                'unqualified': queryset.filter(status='UNQUALIFIED').count(),
                'converted': queryset.filter(status='CONVERTED').count(),
            },
            'by_source': {}
        }
        
        # Count by source
        for source_choice in Lead.SOURCE_CHOICES:
            source_key = source_choice[0]
            stats['by_source'][source_key] = queryset.filter(source=source_key).count()
        
        return Response(stats)


class PublicLeadCaptureViewSet(viewsets.GenericViewSet):
    """
    Public endpoint for capturing leads from website forms.
    No authentication required.
    """
    serializer_class = PublicLeadCaptureSerializer
    permission_classes = [AllowAny]
    
    @action(detail=False, methods=['post'], url_path='capture')
    def capture(self, request):
        """
        Capture a lead from a public form.
        Expects tenant_id or tenant_slug in the request.
        """
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        # Get tenant from ID or slug
        tenant_id = serializer.validated_data.get('tenant_id')
        tenant_slug = serializer.validated_data.get('tenant_slug')
        
        if not tenant_id and not tenant_slug:
            return Response(
                {'detail': 'Either tenant_id or tenant_slug is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            if tenant_id:
                tenant = Tenant.objects.get(tenant_id=tenant_id)
            else:
                tenant = Tenant.objects.get(slug=tenant_slug)
        except Tenant.DoesNotExist:
            return Response(
                {'detail': 'Tenant not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Create the lead
        lead_data = {
            'tenant': tenant,
            'first_name': serializer.validated_data['first_name'],
            'last_name': serializer.validated_data.get('last_name', ''),
            'email': serializer.validated_data['email'],
            'phone': serializer.validated_data.get('phone', ''),
            'source': serializer.validated_data.get('source', 'WEBSITE'),
            'property_interest': serializer.validated_data.get('property_interest', ''),
            'message': serializer.validated_data.get('message', ''),
            'status': 'NEW',
        }
        
        lead = Lead.objects.create(**lead_data)
        
        return Response(
            {
                'detail': 'Thank you for your interest! We will contact you soon.',
                'lead_id': lead.lead_id
            },
            status=status.HTTP_201_CREATED
        )