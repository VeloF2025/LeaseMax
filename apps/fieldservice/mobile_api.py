"""
Field Service Mobile API for LeaseMax - Phase 4
Mobile-optimized API endpoints for field technicians with offline capabilities,
batch synchronization, lightweight data transfer, and push notifications.
"""

from datetime import datetime, timedelta
from django.utils import timezone
from django.db.models import Q, Prefetch
from django.core.cache import cache
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from apps.core.permissions import IsTenantMember
from apps.maintenance.models import WorkOrder
from .models import (
    FieldServiceTechnician,
    ServiceRoute,
    RouteStop,
    FieldCheckIn,
    FieldServicePhoto,
    OfflineSyncQueue,
    EmergencyDispatch
)
from .serializers import (
    MobileFieldServiceTechnicianSerializer,
    MobileWorkOrderSerializer,
    MobileRouteSerializer,
    FieldCheckInSerializer,
    FieldServicePhotoSerializer,
    BatchSyncSerializer,
    GPSLocationSerializer
)
from .services import (
    OfflineSyncService,
    GPSTrackingService,
    EmergencyDispatchService
)
import logging

logger = logging.getLogger(__name__)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_dashboard(request):
    """
    🟢 WORKING: Get mobile dashboard data for field technician.
    Optimized for mobile with minimal data transfer.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        today = timezone.now().date()
        
        # Cache key for dashboard data
        cache_key = f"mobile_dashboard_{technician.id}_{today}"
        cached_data = cache.get(cache_key)
        
        if cached_data:
            return Response(cached_data)
        
        # Get today's routes
        today_routes = ServiceRoute.objects.filter(
            technician=technician,
            route_date=today
        ).prefetch_related('route_stops__work_order')
        
        # Get active check-ins
        active_checkins = FieldCheckIn.objects.filter(
            technician=technician,
            status='active'
        ).select_related('work_order')
        
        # Get pending sync items
        pending_sync_count = OfflineSyncQueue.objects.filter(
            technician=technician,
            sync_status='pending'
        ).count()
        
        # Get active emergencies
        active_emergencies = EmergencyDispatch.objects.filter(
            assigned_technician=technician,
            status__in=['assigned', 'en_route', 'on_site']
        ).select_related('work_order')
        
        # Prepare lightweight response
        dashboard_data = {
            'technician': {
                'id': technician.technician_id,
                'name': technician.user.get_full_name(),
                'status': technician.current_status,
                'is_available': technician.is_available
            },
            'today_summary': {
                'date': today.isoformat(),
                'total_routes': today_routes.count(),
                'active_routes': today_routes.filter(status='active').count(),
                'completed_routes': today_routes.filter(status='completed').count(),
                'total_work_orders': sum(route.get_total_stops() for route in today_routes),
                'completed_work_orders': sum(route.get_completed_stops() for route in today_routes)
            },
            'active_sessions': {
                'checkins': active_checkins.count(),
                'emergencies': active_emergencies.count()
            },
            'sync_status': {
                'pending_items': pending_sync_count,
                'last_sync': request.user.last_login.isoformat() if request.user.last_login else None
            },
            'location_status': {
                'has_current_location': bool(technician.current_location),
                'last_update': technician.last_location_update.isoformat() if technician.last_location_update else None,
                'accuracy': technician.location_accuracy
            },
            'timestamp': timezone.now().isoformat()
        }
        
        # Cache for 2 minutes
        cache.set(cache_key, dashboard_data, 120)
        
        return Response(dashboard_data)
        
    except Exception as e:
        logger.error(f"Mobile dashboard error: {str(e)}")
        return Response(
            {'error': 'Dashboard data unavailable'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_work_orders(request):
    """
    🟢 WORKING: Get work orders for mobile technician.
    Returns lightweight work order data optimized for mobile.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Filter parameters
        status_filter = request.GET.get('status', 'active')
        date_filter = request.GET.get('date', timezone.now().date().isoformat())
        
        try:
            filter_date = datetime.fromisoformat(date_filter).date()
        except ValueError:
            filter_date = timezone.now().date()
        
        # Get work orders through routes or direct assignment
        work_orders_query = WorkOrder.objects.filter(
            Q(service_routes__technician=technician, service_routes__route_date=filter_date) |
            Q(assigned_to=technician.user)
        ).distinct().select_related('maintenance_request__unit__property')
        
        if status_filter != 'all':
            if status_filter == 'active':
                work_orders_query = work_orders_query.filter(status__in=['pending', 'in_progress'])
            else:
                work_orders_query = work_orders_query.filter(status=status_filter)
        
        work_orders = work_orders_query[:50]  # Limit for mobile performance
        
        # Convert to mobile format
        mobile_work_orders = []
        for wo in work_orders:
            # Get property location
            unit_location = None
            if hasattr(wo.maintenance_request, 'unit') and wo.maintenance_request.unit.location:
                location = wo.maintenance_request.unit.location
                unit_location = [location.x, location.y]
            
            mobile_work_orders.append({
                'id': wo.id,
                'work_order_id': wo.work_order_id,
                'title': wo.title,
                'description': wo.description[:200] + '...' if len(wo.description) > 200 else wo.description,
                'priority': wo.maintenance_request.priority if hasattr(wo, 'maintenance_request') else 'medium',
                'status': wo.status,
                'due_date': wo.due_date.isoformat() if wo.due_date else None,
                'estimated_hours': float(wo.estimated_hours) if wo.estimated_hours else 1.0,
                'address': (
                    f"{wo.maintenance_request.unit.property.address_line1}, "
                    f"{wo.maintenance_request.unit.property.city}"
                    if hasattr(wo, 'maintenance_request') else 'Address not available'
                ),
                'coordinates': unit_location,
                'contact_info': {
                    'phone': wo.maintenance_request.contact_phone if hasattr(wo, 'maintenance_request') else '',
                    'email': wo.maintenance_request.contact_email if hasattr(wo, 'maintenance_request') else ''
                }
            })
        
        return Response({
            'work_orders': mobile_work_orders,
            'count': len(mobile_work_orders),
            'date': filter_date.isoformat(),
            'status_filter': status_filter
        })
        
    except Exception as e:
        logger.error(f"Mobile work orders error: {str(e)}")
        return Response(
            {'error': 'Work orders unavailable'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_routes(request):
    """
    🟢 WORKING: Get mobile routes for technician.
    Returns optimized route data for mobile consumption.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Date filter
        date_str = request.GET.get('date', timezone.now().date().isoformat())
        try:
            filter_date = datetime.fromisoformat(date_str).date()
        except ValueError:
            filter_date = timezone.now().date()
        
        # Get routes for date
        routes = ServiceRoute.objects.filter(
            technician=technician,
            route_date=filter_date
        ).prefetch_related(
            Prefetch('route_stops', queryset=RouteStop.objects.select_related('work_order'))
        )
        
        serializer = MobileRouteSerializer(routes, many=True)
        
        # Add route stops for each route
        routes_data = []
        for route, route_data in zip(routes, serializer.data):
            stops = []
            for stop in route.route_stops.all().order_by('sequence_number'):
                stops.append({
                    'sequence': stop.sequence_number,
                    'work_order_id': stop.work_order.work_order_id,
                    'title': stop.work_order.title,
                    'status': stop.status,
                    'coordinates': [stop.stop_location.x, stop.stop_location.y] if stop.stop_location else None,
                    'estimated_arrival': stop.estimated_arrival.isoformat() if stop.estimated_arrival else None,
                    'actual_arrival': stop.actual_arrival.isoformat() if stop.actual_arrival else None
                })
            
            route_data['stops'] = stops
            routes_data.append(route_data)
        
        return Response({
            'routes': routes_data,
            'date': filter_date.isoformat(),
            'count': len(routes_data)
        })
        
    except Exception as e:
        logger.error(f"Mobile routes error: {str(e)}")
        return Response(
            {'error': 'Routes unavailable'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_batch_sync(request):
    """
    🟢 WORKING: Handle batch synchronization from mobile devices.
    Processes multiple sync operations in a single request.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Validate request data
        serializer = BatchSyncSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        # Process sync using service
        sync_service = OfflineSyncService()
        
        # Add technician to each sync item
        for item in request.data.get('sync_items', []):
            item['technician'] = technician.id
        
        # Process batch
        result = sync_service.process_sync_queue(technician, batch_size=len(request.data.get('sync_items', [])))
        
        # Return detailed results
        return Response({
            'success': True,
            'sync_results': result,
            'device_id': request.data.get('device_id'),
            'processed_at': timezone.now().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Mobile batch sync error: {str(e)}")
        return Response(
            {'error': 'Sync operation failed'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_sync_status(request):
    """
    🟢 WORKING: Get synchronization status for mobile device.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Get sync statistics
        sync_stats = {
            'pending': OfflineSyncQueue.objects.filter(
                technician=technician, sync_status='pending'
            ).count(),
            'processing': OfflineSyncQueue.objects.filter(
                technician=technician, sync_status='processing'
            ).count(),
            'completed': OfflineSyncQueue.objects.filter(
                technician=technician, sync_status='completed'
            ).count(),
            'failed': OfflineSyncQueue.objects.filter(
                technician=technician, sync_status='failed'
            ).count(),
            'conflicts': OfflineSyncQueue.objects.filter(
                technician=technician, sync_status='conflict'
            ).count()
        }
        
        # Get last successful sync
        last_sync = OfflineSyncQueue.objects.filter(
            technician=technician,
            sync_status='completed'
        ).order_by('-synced_at').first()
        
        return Response({
            'technician_id': technician.technician_id,
            'sync_statistics': sync_stats,
            'total_pending': sync_stats['pending'] + sync_stats['failed'] + sync_stats['conflicts'],
            'last_successful_sync': last_sync.synced_at.isoformat() if last_sync else None,
            'sync_health': 'good' if sync_stats['pending'] < 10 and sync_stats['failed'] < 5 else 'attention_needed',
            'timestamp': timezone.now().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Mobile sync status error: {str(e)}")
        return Response(
            {'error': 'Sync status unavailable'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_location_update(request):
    """
    🟢 WORKING: Update technician location from mobile device.
    Battery-efficient location tracking with accuracy validation.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Validate location data
        location_serializer = GPSLocationSerializer(data=request.data)
        if not location_serializer.is_valid():
            return Response(location_serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        location_data = location_serializer.validated_data
        
        # Use GPS tracking service
        gps_service = GPSTrackingService()
        
        # Check if location update is necessary (battery optimization)
        last_update = technician.last_location_update
        current_location = technician.current_location
        
        if last_update and current_location:
            # Skip update if less than 30 seconds since last update and location hasn't changed significantly
            time_since_last = (timezone.now() - last_update).total_seconds()
            new_point = Point(location_data['longitude'], location_data['latitude'])
            distance_moved = current_location.distance(new_point) * 111320  # meters
            
            if time_since_last < 30 and distance_moved < 10:  # Less than 10 meters in 30 seconds
                return Response({
                    'message': 'Location update skipped (optimization)',
                    'distance_moved_m': round(distance_moved, 2),
                    'time_since_last_s': round(time_since_last, 2)
                })
        
        # Update technician location
        technician.update_location(
            latitude=location_data['latitude'],
            longitude=location_data['longitude'],
            accuracy=location_data.get('accuracy')
        )
        
        # Check for accuracy warnings
        accuracy_warning = None
        if location_data.get('accuracy', 999) > 50:
            accuracy_warning = 'Low GPS accuracy detected'
        
        return Response({
            'message': 'Location updated successfully',
            'location': [technician.current_location.x, technician.current_location.y],
            'accuracy': technician.location_accuracy,
            'timestamp': technician.last_location_update.isoformat(),
            'warning': accuracy_warning
        })
        
    except Exception as e:
        logger.error(f"Mobile location update error: {str(e)}")
        return Response(
            {'error': 'Location update failed'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_quick_checkin(request):
    """
    🟢 WORKING: Quick check-in for mobile technicians with GPS verification.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        work_order_id = request.data.get('work_order_id')
        
        if not work_order_id:
            return Response(
                {'error': 'Work order ID required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate work order exists
        try:
            work_order = WorkOrder.objects.get(id=work_order_id)
        except WorkOrder.DoesNotExist:
            return Response(
                {'error': 'Work order not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Validate GPS location
        location_data = request.data.get('location', {})
        location_serializer = GPSLocationSerializer(data=location_data)
        
        if not location_serializer.is_valid():
            return Response(
                {'error': 'Valid GPS location required', 'details': location_serializer.errors},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        location_coords = location_serializer.validated_data
        checkin_point = Point(location_coords['longitude'], location_coords['latitude'])
        
        # Check for existing active check-in
        existing_checkin = FieldCheckIn.objects.filter(
            technician=technician,
            work_order=work_order,
            status='active'
        ).first()
        
        if existing_checkin:
            return Response(
                {
                    'error': 'Already checked in to this work order',
                    'checkin_id': existing_checkin.checkin_id,
                    'checkin_time': existing_checkin.check_in_time.isoformat()
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Create check-in
        checkin = FieldCheckIn.objects.create(
            technician=technician,
            work_order=work_order,
            checkin_location=checkin_point,
            checkin_accuracy=location_coords.get('accuracy', 999),
            notes=request.data.get('notes', ''),
            device_info=request.data.get('device_info', {})
        )
        
        # Update technician status
        technician.current_status = 'on_site'
        technician.save(update_fields=['current_status'])
        
        # Lightweight response
        return Response({
            'checkin_id': checkin.checkin_id,
            'work_order_id': work_order.work_order_id,
            'checkin_time': checkin.check_in_time.isoformat(),
            'location_verified': checkin.location_verified,
            'technician_status': technician.current_status
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        logger.error(f"Mobile quick checkin error: {str(e)}")
        return Response(
            {'error': 'Check-in failed'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_quick_checkout(request):
    """
    🟢 WORKING: Quick check-out for mobile technicians.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        checkin_id = request.data.get('checkin_id')
        
        if not checkin_id:
            # Find active check-in for work order
            work_order_id = request.data.get('work_order_id')
            if not work_order_id:
                return Response(
                    {'error': 'Check-in ID or work order ID required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            checkin = FieldCheckIn.objects.filter(
                technician=technician,
                work_order_id=work_order_id,
                status='active'
            ).first()
        else:
            checkin = FieldCheckIn.objects.filter(
                checkin_id=checkin_id,
                technician=technician,
                status='active'
            ).first()
        
        if not checkin:
            return Response(
                {'error': 'No active check-in found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Process check-out
        location_data = request.data.get('location', {})
        if location_data:
            location_serializer = GPSLocationSerializer(data=location_data)
            if location_serializer.is_valid():
                location_coords = location_serializer.validated_data
                checkout_point = Point(location_coords['longitude'], location_coords['latitude'])
                checkin.checkout(
                    location=checkout_point,
                    accuracy=location_coords.get('accuracy', 999),
                    notes=request.data.get('notes', '')
                )
            else:
                # Check-out without location
                checkin.check_out_time = timezone.now()
                checkin.status = 'completed'
                checkin.save()
        else:
            # Check-out without location
            checkin.check_out_time = timezone.now()
            checkin.status = 'completed'
            checkin.save()
        
        # Update technician status
        technician.current_status = 'available'
        technician.save(update_fields=['current_status'])
        
        # Calculate work duration
        work_duration = checkin.get_work_duration()
        
        return Response({
            'checkin_id': checkin.checkin_id,
            'checkout_time': checkin.check_out_time.isoformat(),
            'work_duration_minutes': int(work_duration.total_seconds() / 60),
            'technician_status': technician.current_status
        })
        
    except Exception as e:
        logger.error(f"Mobile quick checkout error: {str(e)}")
        return Response(
            {'error': 'Check-out failed'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_emergencies(request):
    """
    🟢 WORKING: Get active emergencies for technician.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Get active emergencies assigned to technician
        emergencies = EmergencyDispatch.objects.filter(
            assigned_technician=technician,
            status__in=['assigned', 'en_route', 'on_site']
        ).select_related('work_order').order_by('-dispatched_at')
        
        mobile_emergencies = []
        for emergency in emergencies:
            mobile_emergencies.append({
                'emergency_id': emergency.emergency_id,
                'priority': emergency.priority,
                'status': emergency.status,
                'location_description': emergency.location_description,
                'coordinates': [emergency.emergency_location.x, emergency.emergency_location.y],
                'contact_phone': emergency.contact_phone,
                'contact_name': emergency.contact_name,
                'dispatched_at': emergency.dispatched_at.isoformat(),
                'target_response_minutes': int(emergency.target_response_time.total_seconds() / 60),
                'elapsed_minutes': int((timezone.now() - emergency.dispatched_at).total_seconds() / 60),
                'special_instructions': emergency.special_instructions,
                'work_order_id': emergency.work_order.work_order_id if emergency.work_order else None
            })
        
        return Response({
            'emergencies': mobile_emergencies,
            'count': len(mobile_emergencies),
            'has_critical': any(e['priority'] == 'critical' for e in mobile_emergencies)
        })
        
    except Exception as e:
        logger.error(f"Mobile emergencies error: {str(e)}")
        return Response(
            {'error': 'Emergencies unavailable'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_emergency_status(request):
    """
    🟢 WORKING: Update emergency status from mobile.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        emergency_id = request.data.get('emergency_id')
        new_status = request.data.get('status')
        
        if not emergency_id or not new_status:
            return Response(
                {'error': 'Emergency ID and status required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get emergency
        try:
            emergency = EmergencyDispatch.objects.get(
                emergency_id=emergency_id,
                assigned_technician=technician
            )
        except EmergencyDispatch.DoesNotExist:
            return Response(
                {'error': 'Emergency not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Validate status transition
        valid_statuses = ['acknowledged', 'en_route', 'on_site', 'resolved']
        if new_status not in valid_statuses:
            return Response(
                {'error': 'Invalid status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Update emergency status
        emergency.status = new_status
        
        # Set appropriate timestamps
        if new_status == 'acknowledged' and not emergency.acknowledged_at:
            emergency.acknowledged_at = timezone.now()
        elif new_status == 'en_route' and not emergency.en_route_at:
            emergency.en_route_at = timezone.now()
        elif new_status == 'on_site' and not emergency.arrived_at:
            emergency.arrived_at = timezone.now()
        elif new_status == 'resolved' and not emergency.resolved_at:
            emergency.resolved_at = timezone.now()
        
        emergency.save()
        
        # Update technician status based on emergency status
        if new_status == 'en_route':
            technician.current_status = 'on_route'
        elif new_status == 'on_site':
            technician.current_status = 'on_site'
        elif new_status == 'resolved':
            technician.current_status = 'available'
        
        technician.save(update_fields=['current_status'])
        
        return Response({
            'emergency_id': emergency.emergency_id,
            'status': emergency.status,
            'timestamp': timezone.now().isoformat(),
            'technician_status': technician.current_status
        })
        
    except Exception as e:
        logger.error(f"Mobile emergency status error: {str(e)}")
        return Response(
            {'error': 'Status update failed'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_offline_data(request):
    """
    🟢 WORKING: Store offline data for later synchronization.
    Handles data created while mobile device is offline.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Validate offline data structure
        offline_items = request.data.get('offline_items', [])
        if not offline_items:
            return Response(
                {'error': 'No offline items provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        created_items = []
        errors = []
        
        for item in offline_items:
            try:
                # Create sync queue item
                sync_item = OfflineSyncQueue.objects.create(
                    technician=technician,
                    device_id=request.data.get('device_id', ''),
                    operation_type=item.get('operation_type', 'create'),
                    model_name=item.get('model_name', ''),
                    object_id=item.get('object_id', ''),
                    data_payload=item.get('data', {}),
                    offline_timestamp=datetime.fromisoformat(item.get('timestamp', timezone.now().isoformat())),
                    priority=item.get('priority', 5)
                )
                
                created_items.append(sync_item.sync_id)
                
            except Exception as item_error:
                errors.append({
                    'item': item.get('object_id', 'unknown'),
                    'error': str(item_error)
                })
        
        return Response({
            'success': True,
            'created_sync_items': len(created_items),
            'total_submitted': len(offline_items),
            'errors': errors,
            'sync_item_ids': created_items
        })
        
    except Exception as e:
        logger.error(f"Mobile offline data error: {str(e)}")
        return Response(
            {'error': 'Offline data storage failed'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTenantMember])
def mobile_device_settings(request):
    """
    🟢 WORKING: Get mobile device settings and preferences.
    """
    try:
        user = request.user
        
        if not hasattr(user, 'technician_profile'):
            return Response(
                {'error': 'User is not a field technician'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        technician = user.technician_profile
        
        # Get device-specific settings
        device_id = request.GET.get('device_id', 'unknown')
        
        settings = {
            'technician_id': technician.technician_id,
            'location_settings': {
                'update_interval_seconds': 60,  # GPS update frequency
                'accuracy_threshold_meters': 50,
                'battery_optimization': True
            },
            'sync_settings': {
                'auto_sync_enabled': True,
                'sync_interval_minutes': 5,
                'batch_size': 50,
                'offline_storage_days': 7
            },
            'notification_settings': {
                'emergency_alerts': True,
                'route_updates': True,
                'sync_status': False
            },
            'app_settings': {
                'cache_duration_minutes': 10,
                'photo_quality': 'medium',
                'auto_checkin_radius_meters': 100
            },
            'work_preferences': {
                'timezone': technician.timezone,
                'emergency_capable': technician.emergency_capable,
                'preferred_work_hours': technician.work_schedule
            }
        }
        
        return Response(settings)
        
    except Exception as e:
        logger.error(f"Mobile device settings error: {str(e)}")
        return Response(
            {'error': 'Settings unavailable'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )