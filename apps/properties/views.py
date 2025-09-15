"""
Property Management Views for LeaseMax - Phase 2
Comprehensive API viewsets for properties, units, and amenities with tenant isolation.
"""

from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Q, Count, Avg
from django.db import transaction
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiResponse
from drf_spectacular.types import OpenApiTypes

from apps.properties.models import (
    Property, Unit, PropertyAmenity,
    PropertyAmenityAssignment, UnitAmenityAssignment,
    OccupancySnapshot
)
from apps.properties.serializers import (
    PropertySerializer, PropertyCreateSerializer, PropertyUpdateSerializer,
    UnitSerializer, PropertyAmenitySerializer,
    OccupancySnapshotSerializer, PropertySearchSerializer,
    BulkUnitUpdateSerializer, PropertyOccupancyReportSerializer,
    UnitSummarySerializer
)
from apps.core.permissions import TenantAwarePermission
from apps.core.pagination import StandardResultsSetPagination


class PropertyViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing properties with comprehensive features.
    Includes search, filtering, occupancy tracking, and bulk operations.
    """
    
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['property_type', 'status', 'city', 'state', 'zip_code']
    search_fields = ['name', 'street_address', 'city', 'description']
    ordering_fields = ['name', 'created_at', 'year_built', 'total_units']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """
        Get queryset filtered by tenant with optional search parameters.
        """
        queryset = Property.objects.filter(
            tenant=self.request.user.tenant
        ).select_related(
            'property_manager'
        ).prefetch_related(
            'units',
            'amenity_assignments__amenity'
        )
        
        # Apply additional filters from query params
        params = self.request.query_params
        
        if params.get('min_year'):
            queryset = queryset.filter(year_built__gte=params['min_year'])
        
        if params.get('max_year'):
            queryset = queryset.filter(year_built__lte=params['max_year'])
        
        if params.get('min_units'):
            queryset = queryset.filter(total_units__gte=params['min_units'])
        
        if params.get('max_units'):
            queryset = queryset.filter(total_units__lte=params['max_units'])
        
        # Filter by occupancy rate
        if params.get('min_occupancy'):
            # This would require a more complex query or annotation
            pass
        
        return queryset
    
    def get_serializer_class(self):
        """
        Return appropriate serializer based on action.
        """
        if self.action == 'create':
            return PropertyCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return PropertyUpdateSerializer
        else:
            return PropertySerializer
    
    @extend_schema(
        summary="Search properties",
        description="Advanced property search with multiple filters",
        parameters=[PropertySearchSerializer],
        responses={200: PropertySerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def search(self, request):
        """
        Advanced property search endpoint.
        """
        serializer = PropertySearchSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        
        queryset = self.get_queryset()
        filters = serializer.validated_data
        
        # Apply search filters
        if filters.get('query'):
            query = filters['query']
            queryset = queryset.filter(
                Q(name__icontains=query) |
                Q(street_address__icontains=query) |
                Q(city__icontains=query) |
                Q(description__icontains=query)
            )
        
        if filters.get('property_type'):
            queryset = queryset.filter(property_type=filters['property_type'])
        
        if filters.get('status'):
            queryset = queryset.filter(status=filters['status'])
        
        if filters.get('city'):
            queryset = queryset.filter(city__icontains=filters['city'])
        
        if filters.get('state'):
            queryset = queryset.filter(state__icontains=filters['state'])
        
        if filters.get('zip_code'):
            queryset = queryset.filter(zip_code=filters['zip_code'])
        
        # Apply year range filters
        if filters.get('min_year'):
            queryset = queryset.filter(year_built__gte=filters['min_year'])
        
        if filters.get('max_year'):
            queryset = queryset.filter(year_built__lte=filters['max_year'])
        
        # Apply unit count filters
        if filters.get('min_units'):
            queryset = queryset.filter(total_units__gte=filters['min_units'])
        
        if filters.get('max_units'):
            queryset = queryset.filter(total_units__lte=filters['max_units'])
        
        # Paginate results
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = PropertySerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = PropertySerializer(queryset, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Get property occupancy report",
        description="Generate occupancy report for a specific property",
        responses={200: OpenApiResponse(description="Occupancy report data")}
    )
    @action(detail=True, methods=['get'])
    def occupancy_report(self, request, pk=None):
        """
        Generate occupancy report for a specific property.
        """
        property_obj = self.get_object()
        
        report = {
            'property_id': property_obj.property_id,
            'property_name': property_obj.name,
            'report_date': timezone.now().date(),
            'summary': property_obj.get_occupancy_summary(),
            'units': {
                'total': property_obj.total_units,
                'occupied': property_obj.get_occupied_units(),
                'vacant': property_obj.get_vacant_units(),
                'maintenance': property_obj.units.filter(status='maintenance').count(),
                'available_now': property_obj.get_units_available_now().count()
            },
            'financial': {
                'potential_revenue': sum(
                    unit.base_rent for unit in property_obj.units.all()
                ),
                'actual_revenue': sum(
                    unit.base_rent for unit in property_obj.units.filter(status='occupied')
                ),
                'vacancy_loss': sum(
                    unit.base_rent for unit in property_obj.units.filter(status='vacant')
                )
            }
        }
        
        return Response(report)
    
    @extend_schema(
        summary="Create occupancy snapshot",
        description="Create a historical occupancy snapshot for the property",
        responses={201: OccupancySnapshotSerializer}
    )
    @action(detail=True, methods=['post'])
    def create_snapshot(self, request, pk=None):
        """
        Create an occupancy snapshot for historical tracking.
        """
        property_obj = self.get_object()
        snapshot = property_obj.create_occupancy_snapshot()
        serializer = OccupancySnapshotSerializer(snapshot)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @extend_schema(
        summary="Get occupancy history",
        description="Get historical occupancy snapshots for the property",
        responses={200: OccupancySnapshotSerializer(many=True)}
    )
    @action(detail=True, methods=['get'])
    def occupancy_history(self, request, pk=None):
        """
        Get historical occupancy snapshots for the property.
        """
        property_obj = self.get_object()
        snapshots = property_obj.occupancy_snapshots.order_by('-snapshot_date')[:30]
        serializer = OccupancySnapshotSerializer(snapshots, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Get tenant-wide occupancy report",
        description="Generate occupancy report across all properties",
        responses={200: PropertyOccupancyReportSerializer}
    )
    @action(detail=False, methods=['get'])
    def tenant_occupancy_report(self, request):
        """
        Generate tenant-wide occupancy report.
        """
        report = Property.objects.get_tenant_occupancy_report(
            tenant=request.user.tenant
        )
        serializer = PropertyOccupancyReportSerializer(data=report)
        serializer.is_valid()
        return Response(serializer.data)


class UnitViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing property units with bulk operations.
    """
    
    serializer_class = UnitSerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['property_ref', 'unit_type', 'status', 'bedrooms', 'bathrooms']
    ordering_fields = ['unit_number', 'base_rent', 'square_feet', 'created_at']
    ordering = ['property_ref', 'unit_number']
    
    def get_queryset(self):
        """
        Get units filtered by tenant through property relationship.
        """
        return Unit.objects.filter(
            property_ref__tenant=self.request.user.tenant
        ).select_related(
            'property_ref'
        ).prefetch_related(
            'amenity_assignments__amenity'
        )
    
    @extend_schema(
        summary="Get available units",
        description="Get all units available for lease",
        responses={200: UnitSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def available(self, request):
        """
        Get all available units across properties.
        """
        queryset = self.get_queryset().filter(
            status__in=['vacant', 'pending_lease']
        )
        
        # Optional filtering by property
        property_id = request.query_params.get('property_id')
        if property_id:
            queryset = queryset.filter(property_ref_id=property_id)
        
        # Optional filtering by date
        available_date = request.query_params.get('available_date')
        if available_date:
            queryset = queryset.filter(
                Q(available_date__isnull=True) |
                Q(available_date__lte=available_date)
            )
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Bulk update units",
        description="Perform bulk operations on multiple units",
        request=BulkUnitUpdateSerializer,
        responses={200: OpenApiResponse(description="Bulk operation result")}
    )
    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_update(self, request):
        """
        Perform bulk operations on multiple units.
        """
        serializer = BulkUnitUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        data = serializer.validated_data
        unit_ids = data['unit_ids']
        operation = data['operation']
        
        # Ensure units belong to user's tenant
        units = Unit.objects.filter(
            id__in=unit_ids,
            property_ref__tenant=request.user.tenant
        )
        
        if units.count() != len(unit_ids):
            return Response(
                {'error': 'Some units not found or not accessible'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        result = {'updated': 0, 'operation': operation}
        
        if operation == 'update_status':
            result['updated'] = units.update(status=data['status'])
        
        elif operation == 'rent_increase_amount':
            from django.db.models import F
            result['updated'] = units.update(
                base_rent=F('base_rent') + data['amount']
            )
        
        elif operation == 'rent_increase_percentage':
            from django.db.models import F
            from decimal import Decimal
            percentage = data['percentage']
            multiplier = Decimal('1') + (percentage / Decimal('100'))
            result['updated'] = units.update(
                base_rent=F('base_rent') * multiplier
            )
        
        elif operation == 'update_available_date':
            result['updated'] = units.update(available_date=data['available_date'])
        
        elif operation == 'assign_amenity':
            amenity = PropertyAmenity.objects.get(
                id=data['amenity_id'],
                tenant=request.user.tenant
            )
            created_count = 0
            for unit in units:
                _, created = UnitAmenityAssignment.objects.get_or_create(
                    unit=unit,
                    amenity=amenity
                )
                if created:
                    created_count += 1
            result['updated'] = created_count
        
        return Response(result)
    
    @extend_schema(
        summary="Update unit status",
        description="Quick update for unit status",
        request={'status': str},
        responses={200: UnitSerializer}
    )
    @action(detail=True, methods=['patch'])
    def update_status(self, request, pk=None):
        """
        Quick status update for a unit.
        """
        unit = self.get_object()
        new_status = request.data.get('status')
        
        if new_status not in dict(Unit.STATUS_CHOICES):
            return Response(
                {'error': 'Invalid status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        unit.status = new_status
        unit.save()
        
        serializer = self.get_serializer(unit)
        return Response(serializer.data)


class PropertyAmenityViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing property amenities.
    """
    
    serializer_class = PropertyAmenitySerializer
    permission_classes = [IsAuthenticated, TenantAwarePermission]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['category', 'is_active']
    ordering_fields = ['name', 'category', 'created_at']
    ordering = ['category', 'name']
    
    def get_queryset(self):
        """
        Get amenities filtered by tenant.
        """
        return PropertyAmenity.objects.filter(
            tenant=self.request.user.tenant
        )
    
    def perform_create(self, serializer):
        """
        Create amenity with tenant association.
        """
        serializer.save(tenant=self.request.user.tenant)
    
    @extend_schema(
        summary="Get amenities by category",
        description="Get all amenities in a specific category",
        parameters=[
            OpenApiParameter(
                name='category',
                type=OpenApiTypes.STR,
                location=OpenApiParameter.PATH,
                required=True
            )
        ],
        responses={200: PropertyAmenitySerializer(many=True)}
    )
    @action(detail=False, methods=['get'], url_path='category/(?P<category>\\w+)')
    def by_category(self, request, category=None):
        """
        Get amenities filtered by category.
        """
        queryset = self.get_queryset().filter(category=category)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Assign amenity to property",
        description="Assign an amenity to a specific property",
        request={'property_id': int},
        responses={201: OpenApiResponse(description="Assignment created")}
    )
    @action(detail=True, methods=['post'])
    def assign_to_property(self, request, pk=None):
        """
        Assign amenity to a property.
        """
        amenity = self.get_object()
        property_id = request.data.get('property_id')
        
        try:
            property_obj = Property.objects.get(
                id=property_id,
                tenant=request.user.tenant
            )
        except Property.DoesNotExist:
            return Response(
                {'error': 'Property not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        assignment, created = PropertyAmenityAssignment.objects.get_or_create(
            property_ref=property_obj,
            amenity=amenity
        )
        
        if created:
            return Response(
                {'message': 'Amenity assigned to property'},
                status=status.HTTP_201_CREATED
            )
        else:
            return Response(
                {'message': 'Amenity already assigned to property'},
                status=status.HTTP_200_OK
            )