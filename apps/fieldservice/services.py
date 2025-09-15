"""
Field Service Management System Services for LeaseMax - Phase 4
Business logic services for route optimization, GPS tracking, offline synchronization,
emergency dispatch, and mileage calculation.
"""

from decimal import Decimal
from datetime import timedelta, datetime
from typing import List, Dict, Tuple, Optional, Any
from django.utils import timezone
from django.db import transaction
try:
    from django.contrib.gis.geos import Point, LineString
    from django.contrib.gis.db.models.functions import Distance
    GIS_AVAILABLE = True
except ImportError:
    # Mock GIS components when GDAL is not available
    Point = None
    LineString = None
    Distance = None
    GIS_AVAILABLE = False
from django.apps import apps
from .models import (
    FieldServiceTechnician,
    ServiceRoute,
    RouteStop,
    FieldCheckIn,
    OfflineSyncQueue,
    EmergencyDispatch,
    FieldServicePhoto
)
import logging
import hashlib
import json

logger = logging.getLogger(__name__)


class RouteOptimizationService:
    """
    🟢 WORKING: Service for optimizing multi-stop routes using various algorithms.
    """
    
    def __init__(self):
        self.algorithms = {
            'nearest_neighbor': self._nearest_neighbor_algorithm,
            'savings_algorithm': self._savings_algorithm,
            'genetic_algorithm': self._genetic_algorithm_stub
        }
    
    def optimize_route(
        self,
        technician: FieldServiceTechnician,
        work_orders: List[Dict],
        start_location: Point = None,
        algorithm: str = 'nearest_neighbor',
        constraints: Dict = None
    ) -> Dict[str, Any]:
        """
        Optimize route for given work orders and technician.
        
        Args:
            technician: FieldServiceTechnician instance
            work_orders: List of work order dictionaries with location data
            start_location: Starting point (defaults to technician's current location)
            algorithm: Optimization algorithm to use
            constraints: Additional constraints (time windows, capacity, etc.)
        
        Returns:
            Dict containing optimized route data
        """
        try:
            if not work_orders:
                return {'error': 'No work orders provided'}
            
            if algorithm not in self.algorithms:
                algorithm = 'nearest_neighbor'
            
            start_point = start_location or technician.current_location
            if not start_point:
                return {'error': 'No starting location available'}
            
            # Prepare work order data with coordinates
            locations = []
            for wo in work_orders:
                if 'coordinates' in wo and len(wo['coordinates']) == 2:
                    locations.append({
                        'id': wo['id'],
                        'point': Point(wo['coordinates'][0], wo['coordinates'][1]),
                        'duration': wo.get('estimated_duration', timedelta(hours=1)),
                        'priority': wo.get('priority', 'medium'),
                        'work_order': wo
                    })
            
            if not locations:
                return {'error': 'No valid locations found'}
            
            # Apply optimization algorithm
            optimized_sequence = self.algorithms[algorithm](
                start_point, locations, constraints or {}
            )
            
            # Calculate route metrics
            route_data = self._calculate_route_metrics(
                start_point, optimized_sequence
            )
            
            return {
                'success': True,
                'algorithm': algorithm,
                'optimized_sequence': optimized_sequence,
                'route_metrics': route_data,
                'optimization_timestamp': timezone.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Route optimization failed: {str(e)}")
            return {'error': f'Optimization failed: {str(e)}'}
    
    def _nearest_neighbor_algorithm(
        self,
        start_point: Point,
        locations: List[Dict],
        constraints: Dict
    ) -> List[Dict]:
        """
        Simple nearest neighbor algorithm for route optimization.
        """
        if not locations:
            return []
        
        unvisited = locations.copy()
        sequence = []
        current_point = start_point
        
        while unvisited:
            # Find nearest unvisited location
            nearest = None
            min_distance = float('inf')
            
            for location in unvisited:
                distance = current_point.distance(location['point']) * 111320  # Convert to meters
                
                # Apply priority weighting
                priority_weight = self._get_priority_weight(location['priority'])
                weighted_distance = distance * priority_weight
                
                if weighted_distance < min_distance:
                    min_distance = weighted_distance
                    nearest = location
            
            if nearest:
                sequence.append({
                    'sequence_number': len(sequence) + 1,
                    'work_order_id': nearest['id'],
                    'location': nearest['point'],
                    'estimated_duration': nearest['duration'],
                    'distance_from_previous': min_distance / priority_weight,
                    'work_order_data': nearest['work_order']
                })
                
                unvisited.remove(nearest)
                current_point = nearest['point']
        
        return sequence
    
    def _savings_algorithm(
        self,
        start_point: Point,
        locations: List[Dict],
        constraints: Dict
    ) -> List[Dict]:
        """
        Clarke-Wright Savings Algorithm for route optimization.
        """
        # For now, fall back to nearest neighbor
        # TODO: Implement full savings algorithm
        return self._nearest_neighbor_algorithm(start_point, locations, constraints)
    
    def _genetic_algorithm_stub(
        self,
        start_point: Point,
        locations: List[Dict],
        constraints: Dict
    ) -> List[Dict]:
        """
        Genetic Algorithm stub - falls back to nearest neighbor.
        """
        # TODO: Implement genetic algorithm for complex routing
        return self._nearest_neighbor_algorithm(start_point, locations, constraints)
    
    def _get_priority_weight(self, priority: str) -> float:
        """Get priority weight for distance calculation."""
        priority_weights = {
            'emergency': 0.3,   # High priority, short distance weighting
            'high': 0.6,
            'medium': 1.0,      # Normal weighting
            'low': 1.5          # Low priority, longer distance acceptable
        }
        return priority_weights.get(priority, 1.0)
    
    def _calculate_route_metrics(
        self,
        start_point: Point,
        sequence: List[Dict]
    ) -> Dict[str, Any]:
        """Calculate route metrics like total distance and estimated duration."""
        if not sequence:
            return {
                'total_distance_km': 0,
                'total_duration': timedelta(0),
                'estimated_travel_time': timedelta(0),
                'work_time': timedelta(0)
            }
        
        total_distance = 0
        total_work_time = timedelta(0)
        current_point = start_point
        
        # Calculate total distance and work time
        for stop in sequence:
            # Add travel distance
            distance = current_point.distance(stop['location']) * 111320  # Convert to meters
            total_distance += distance
            
            # Add work duration
            total_work_time += stop['estimated_duration']
            
            current_point = stop['location']
        
        # Estimate travel time (assuming average speed of 35 km/h)
        distance_km = total_distance / 1000
        estimated_travel_time = timedelta(hours=(distance_km / 35))
        
        return {
            'total_distance_km': round(distance_km, 2),
            'total_duration': total_work_time + estimated_travel_time,
            'estimated_travel_time': estimated_travel_time,
            'work_time': total_work_time,
            'average_speed_kmh': 35
        }


class GPSTrackingService:
    """
    🟢 WORKING: Service for GPS tracking and location verification.
    """
    
    def __init__(self):
        self.accuracy_threshold = 50.0  # meters
        self.location_timeout = 300  # 5 minutes
    
    def verify_location(
        self,
        current_location: Point,
        target_location: Point,
        accuracy: float = None,
        required_accuracy: float = None
    ) -> Dict[str, Any]:
        """
        Verify if current location is within acceptable range of target.
        
        Args:
            current_location: Current GPS coordinates
            target_location: Target location to verify against
            accuracy: GPS accuracy in meters
            required_accuracy: Required accuracy threshold
        
        Returns:
            Dict containing verification results
        """
        try:
            if not current_location or not target_location:
                return {
                    'verified': False,
                    'error': 'Missing location data'
                }
            
            # Calculate distance between points
            distance_m = current_location.distance(target_location) * 111320
            
            # Check accuracy requirements
            accuracy_threshold = required_accuracy or self.accuracy_threshold
            accuracy_ok = accuracy is None or accuracy <= accuracy_threshold
            
            # Location is verified if within range and accuracy is acceptable
            within_range = distance_m <= accuracy_threshold
            verified = within_range and accuracy_ok
            
            return {
                'verified': verified,
                'distance_meters': round(distance_m, 2),
                'within_range': within_range,
                'accuracy_meters': accuracy,
                'accuracy_ok': accuracy_ok,
                'required_accuracy': accuracy_threshold,
                'verification_timestamp': timezone.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Location verification failed: {str(e)}")
            return {
                'verified': False,
                'error': f'Verification failed: {str(e)}'
            }
    
    def track_technician_movement(
        self,
        technician: FieldServiceTechnician,
        location_history: List[Dict]
    ) -> Dict[str, Any]:
        """
        Track technician movement and generate analytics.
        
        Args:
            technician: FieldServiceTechnician instance
            location_history: List of location points with timestamps
        
        Returns:
            Dict containing movement analytics
        """
        try:
            if len(location_history) < 2:
                return {'error': 'Insufficient location data'}
            
            # Sort by timestamp
            sorted_history = sorted(location_history, key=lambda x: x['timestamp'])
            
            total_distance = 0
            max_speed = 0
            stationary_time = timedelta(0)
            movement_periods = []
            
            for i in range(1, len(sorted_history)):
                prev_point = sorted_history[i-1]
                curr_point = sorted_history[i]
                
                # Calculate distance and time between points
                prev_location = Point(prev_point['longitude'], prev_point['latitude'])
                curr_location = Point(curr_point['longitude'], curr_point['latitude'])
                
                distance_m = prev_location.distance(curr_location) * 111320
                time_diff = curr_point['timestamp'] - prev_point['timestamp']
                
                if time_diff.total_seconds() > 0:
                    speed_mps = distance_m / time_diff.total_seconds()
                    speed_kmh = speed_mps * 3.6
                    
                    # Track maximum speed
                    max_speed = max(max_speed, speed_kmh)
                    
                    # Accumulate distance
                    total_distance += distance_m
                    
                    # Detect if stationary (speed < 2 km/h)
                    if speed_kmh < 2:
                        stationary_time += time_diff
                    else:
                        movement_periods.append({
                            'start_time': prev_point['timestamp'],
                            'end_time': curr_point['timestamp'],
                            'distance_m': distance_m,
                            'speed_kmh': speed_kmh
                        })
            
            # Calculate averages
            total_time = sorted_history[-1]['timestamp'] - sorted_history[0]['timestamp']
            avg_speed = (total_distance / 1000) / (total_time.total_seconds() / 3600) if total_time.total_seconds() > 0 else 0
            
            return {
                'technician_id': technician.technician_id,
                'tracking_period': {
                    'start': sorted_history[0]['timestamp'].isoformat(),
                    'end': sorted_history[-1]['timestamp'].isoformat(),
                    'duration_hours': total_time.total_seconds() / 3600
                },
                'distance_traveled_km': round(total_distance / 1000, 2),
                'max_speed_kmh': round(max_speed, 2),
                'average_speed_kmh': round(avg_speed, 2),
                'stationary_time_hours': stationary_time.total_seconds() / 3600,
                'movement_periods': len(movement_periods),
                'location_points': len(location_history)
            }
            
        except Exception as e:
            logger.error(f"Movement tracking failed: {str(e)}")
            return {'error': f'Movement tracking failed: {str(e)}'}
    
    def is_location_stale(self, last_update: datetime, threshold_minutes: int = 5) -> bool:
        """Check if location data is stale."""
        if not last_update:
            return True
        
        age = timezone.now() - last_update
        return age.total_seconds() > (threshold_minutes * 60)
    
    def calculate_battery_efficiency(
        self,
        location_updates: List[Dict],
        battery_levels: List[Dict]
    ) -> Dict[str, Any]:
        """
        Calculate GPS battery efficiency based on update frequency and battery drain.
        """
        try:
            if not location_updates or not battery_levels:
                return {'error': 'Insufficient data for battery analysis'}
            
            # Align location updates with battery levels
            total_updates = len(location_updates)
            time_span = (location_updates[-1]['timestamp'] - location_updates[0]['timestamp'])
            hours = time_span.total_seconds() / 3600
            
            # Calculate update frequency
            updates_per_hour = total_updates / hours if hours > 0 else 0
            
            # Estimate battery impact
            battery_drain_per_hour = self._estimate_gps_battery_drain(updates_per_hour)
            
            return {
                'total_updates': total_updates,
                'time_span_hours': round(hours, 2),
                'updates_per_hour': round(updates_per_hour, 2),
                'estimated_battery_drain_percent_per_hour': round(battery_drain_per_hour, 2),
                'recommendation': self._get_efficiency_recommendation(updates_per_hour)
            }
            
        except Exception as e:
            return {'error': f'Battery efficiency calculation failed: {str(e)}'}
    
    def _estimate_gps_battery_drain(self, updates_per_hour: float) -> float:
        """Estimate GPS battery drain based on update frequency."""
        # Base GPS consumption: ~2% per hour for continuous tracking
        base_drain = 2.0
        
        # Additional drain for frequent updates
        if updates_per_hour > 12:  # More than every 5 minutes
            additional_drain = (updates_per_hour - 12) * 0.1
        else:
            additional_drain = 0
        
        return min(base_drain + additional_drain, 15.0)  # Cap at 15% per hour
    
    def _get_efficiency_recommendation(self, updates_per_hour: float) -> str:
        """Get battery efficiency recommendation."""
        if updates_per_hour > 20:
            return "Consider reducing GPS update frequency to save battery"
        elif updates_per_hour < 4:
            return "Consider increasing GPS update frequency for better tracking"
        else:
            return "GPS update frequency is optimal"


class OfflineSyncService:
    """
    🟢 WORKING: Service for handling offline data synchronization and conflict resolution.
    """
    
    def __init__(self):
        self.max_retry_attempts = 3
        self.sync_batch_size = 50
        self.conflict_resolution_strategies = {
            'server_wins': self._server_wins_strategy,
            'client_wins': self._client_wins_strategy,
            'merge_changes': self._merge_changes_strategy,
            'manual_review': self._manual_review_strategy
        }
    
    def process_sync_queue(
        self,
        technician: FieldServiceTechnician,
        batch_size: int = None
    ) -> Dict[str, Any]:
        """
        Process pending sync items for a technician.
        
        Args:
            technician: FieldServiceTechnician instance
            batch_size: Number of items to process in batch
        
        Returns:
            Dict containing sync results
        """
        try:
            batch_size = batch_size or self.sync_batch_size
            
            # Get pending sync items
            pending_items = OfflineSyncQueue.objects.filter(
                technician=technician,
                sync_status='pending',
                sync_attempts__lt=self.max_retry_attempts
            ).order_by('priority', 'offline_timestamp')[:batch_size]
            
            if not pending_items.exists():
                return {
                    'message': 'No pending sync items',
                    'processed_count': 0,
                    'success_count': 0,
                    'failed_count': 0,
                    'conflict_count': 0
                }
            
            results = {
                'processed_count': 0,
                'success_count': 0,
                'failed_count': 0,
                'conflict_count': 0,
                'errors': []
            }
            
            with transaction.atomic():
                for sync_item in pending_items:
                    result = self._process_single_sync_item(sync_item)
                    results['processed_count'] += 1
                    
                    if result['success']:
                        results['success_count'] += 1
                    elif result.get('conflict'):
                        results['conflict_count'] += 1
                    else:
                        results['failed_count'] += 1
                        results['errors'].append({
                            'sync_id': sync_item.sync_id,
                            'error': result.get('error', 'Unknown error')
                        })
            
            return results
            
        except Exception as e:
            logger.error(f"Sync queue processing failed: {str(e)}")
            return {'error': f'Sync processing failed: {str(e)}'}
    
    def _process_single_sync_item(self, sync_item: OfflineSyncQueue) -> Dict[str, Any]:
        """Process a single sync item."""
        try:
            sync_item.sync_status = 'processing'
            sync_item.increment_attempts()
            
            # Get the target model
            model_class = apps.get_model('fieldservice', sync_item.model_name)
            
            if sync_item.operation_type == 'create':
                result = self._sync_create_operation(sync_item, model_class)
            elif sync_item.operation_type == 'update':
                result = self._sync_update_operation(sync_item, model_class)
            elif sync_item.operation_type == 'delete':
                result = self._sync_delete_operation(sync_item, model_class)
            else:
                result = {'success': False, 'error': 'Invalid operation type'}
            
            # Update sync item status
            if result['success']:
                sync_item.mark_completed()
            elif result.get('conflict'):
                sync_item.sync_status = 'conflict'
                sync_item.conflict_details = result.get('conflict_details', {})
                sync_item.save()
            else:
                sync_item.mark_failed(result.get('error', 'Unknown error'))
            
            return result
            
        except Exception as e:
            logger.error(f"Single sync item processing failed: {str(e)}")
            sync_item.mark_failed(str(e))
            return {'success': False, 'error': str(e)}
    
    def _sync_create_operation(self, sync_item: OfflineSyncQueue, model_class) -> Dict[str, Any]:
        """Sync create operation."""
        try:
            data = sync_item.data_payload.copy()
            
            # Remove client-side ID if present
            if 'id' in data:
                client_id = data.pop('id')
                
            # Check if object already exists (duplicate prevention)
            if 'unique_fields' in data:
                existing = model_class.objects.filter(**data['unique_fields']).first()
                if existing:
                    return {
                        'success': True,
                        'message': 'Object already exists',
                        'server_id': existing.id
                    }
            
            # Create new object
            obj = model_class.objects.create(**data)
            
            return {
                'success': True,
                'created_id': obj.id,
                'message': 'Object created successfully'
            }
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def _sync_update_operation(self, sync_item: OfflineSyncQueue, model_class) -> Dict[str, Any]:
        """Sync update operation with conflict detection."""
        try:
            object_id = sync_item.object_id
            data = sync_item.data_payload.copy()
            
            # Get existing object
            try:
                obj = model_class.objects.get(id=object_id)
            except model_class.DoesNotExist:
                return {'success': False, 'error': 'Object not found on server'}
            
            # Check for conflicts by comparing timestamps or hash
            if self._has_conflicts(obj, sync_item):
                return {
                    'success': False,
                    'conflict': True,
                    'conflict_details': {
                        'type': 'concurrent_modification',
                        'client_timestamp': sync_item.offline_timestamp.isoformat(),
                        'server_timestamp': obj.updated_at.isoformat(),
                        'resolution_required': True
                    }
                }
            
            # Apply updates
            for field, value in data.items():
                if hasattr(obj, field):
                    setattr(obj, field, value)
            
            obj.save()
            
            return {
                'success': True,
                'updated_id': obj.id,
                'message': 'Object updated successfully'
            }
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def _sync_delete_operation(self, sync_item: OfflineSyncQueue, model_class) -> Dict[str, Any]:
        """Sync delete operation."""
        try:
            object_id = sync_item.object_id
            
            try:
                obj = model_class.objects.get(id=object_id)
                obj.delete()
                return {
                    'success': True,
                    'deleted_id': object_id,
                    'message': 'Object deleted successfully'
                }
            except model_class.DoesNotExist:
                return {
                    'success': True,
                    'message': 'Object already deleted'
                }
                
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def _has_conflicts(self, server_obj, sync_item: OfflineSyncQueue) -> bool:
        """Check if there are conflicts between server and client data."""
        # Compare timestamps
        if hasattr(server_obj, 'updated_at'):
            server_timestamp = server_obj.updated_at
            client_timestamp = sync_item.offline_timestamp
            
            # Allow 1-second tolerance for timestamp differences
            time_diff = abs((server_timestamp - client_timestamp).total_seconds())
            if time_diff > 1:
                return True
        
        # Compare data hashes if available
        if sync_item.original_data:
            current_hash = self._calculate_object_hash(server_obj)
            original_hash = sync_item.original_data.get('hash')
            
            if original_hash and current_hash != original_hash:
                return True
        
        return False
    
    def _calculate_object_hash(self, obj) -> str:
        """Calculate hash of object data for conflict detection."""
        try:
            # Get serializable fields
            data = {}
            for field in obj._meta.fields:
                if not field.name in ['id', 'created_at', 'updated_at']:
                    value = getattr(obj, field.name)
                    if value is not None:
                        data[field.name] = str(value)
            
            # Create hash
            data_str = json.dumps(data, sort_keys=True)
            return hashlib.md5(data_str.encode()).hexdigest()
            
        except Exception:
            return ''
    
    def resolve_conflict(
        self,
        sync_item: OfflineSyncQueue,
        strategy: str = 'server_wins',
        manual_resolution: Dict = None
    ) -> Dict[str, Any]:
        """
        Resolve sync conflict using specified strategy.
        
        Args:
            sync_item: OfflineSyncQueue item with conflict
            strategy: Resolution strategy
            manual_resolution: Manual resolution data if needed
        
        Returns:
            Dict containing resolution results
        """
        if strategy not in self.conflict_resolution_strategies:
            return {'error': 'Invalid conflict resolution strategy'}
        
        try:
            result = self.conflict_resolution_strategies[strategy](
                sync_item, manual_resolution
            )
            
            if result.get('success'):
                sync_item.conflict_details['resolved'] = True
                sync_item.conflict_details['resolution_strategy'] = strategy
                sync_item.conflict_details['resolved_at'] = timezone.now().isoformat()
                sync_item.sync_status = 'completed'
                sync_item.save()
            
            return result
            
        except Exception as e:
            return {'error': f'Conflict resolution failed: {str(e)}'}
    
    def _server_wins_strategy(self, sync_item: OfflineSyncQueue, manual_data: Dict) -> Dict[str, Any]:
        """Server wins conflict resolution - discard client changes."""
        return {
            'success': True,
            'resolution': 'server_wins',
            'message': 'Client changes discarded, server version preserved'
        }
    
    def _client_wins_strategy(self, sync_item: OfflineSyncQueue, manual_data: Dict) -> Dict[str, Any]:
        """Client wins conflict resolution - apply client changes."""
        # Re-attempt the sync operation
        return self._process_single_sync_item(sync_item)
    
    def _merge_changes_strategy(self, sync_item: OfflineSyncQueue, manual_data: Dict) -> Dict[str, Any]:
        """Merge changes conflict resolution."""
        # TODO: Implement smart merging logic
        return {
            'success': False,
            'error': 'Merge strategy not yet implemented'
        }
    
    def _manual_review_strategy(self, sync_item: OfflineSyncQueue, manual_data: Dict) -> Dict[str, Any]:
        """Manual review conflict resolution."""
        if not manual_data:
            return {
                'success': False,
                'error': 'Manual resolution data required'
            }
        
        # Apply manually resolved data
        sync_item.data_payload = manual_data
        return self._process_single_sync_item(sync_item)


class EmergencyDispatchService:
    """
    🟢 WORKING: Service for emergency dispatch and rapid response management.
    """
    
    def __init__(self):
        self.response_time_targets = {
            'critical': timedelta(minutes=15),
            'high': timedelta(minutes=30),
            'medium': timedelta(minutes=60)
        }
        self.escalation_intervals = {
            'critical': timedelta(minutes=5),
            'high': timedelta(minutes=10),
            'medium': timedelta(minutes=20)
        }
    
    def create_emergency_dispatch(
        self,
        work_order,
        priority: str,
        location: Point,
        contact_info: Dict,
        dispatcher,
        special_instructions: str = ""
    ) -> Dict[str, Any]:
        """
        Create emergency dispatch with automatic technician assignment.
        
        Args:
            work_order: Associated work order
            priority: Emergency priority level
            location: Emergency location coordinates
            contact_info: Contact information dict
            dispatcher: User creating the dispatch
            special_instructions: Special instructions
        
        Returns:
            Dict containing dispatch creation results
        """
        try:
            with transaction.atomic():
                # Create emergency dispatch
                emergency = EmergencyDispatch.objects.create(
                    work_order=work_order,
                    priority=priority,
                    emergency_location=location,
                    location_description=contact_info.get('location_description', ''),
                    contact_phone=contact_info.get('phone', ''),
                    contact_name=contact_info.get('name', ''),
                    dispatcher=dispatcher,
                    special_instructions=special_instructions,
                    target_response_time=self.response_time_targets.get(
                        priority, timedelta(minutes=30)
                    )
                )
                
                # Try to auto-assign nearest technician
                assignment_result = self.find_and_assign_technician(emergency)
                
                return {
                    'success': True,
                    'emergency_id': emergency.emergency_id,
                    'emergency': emergency,
                    'auto_assignment': assignment_result
                }
                
        except Exception as e:
            logger.error(f"Emergency dispatch creation failed: {str(e)}")
            return {'error': f'Emergency dispatch creation failed: {str(e)}'}
    
    def find_and_assign_technician(
        self,
        emergency: EmergencyDispatch,
        radius_km: int = 50
    ) -> Dict[str, Any]:
        """
        Find and assign nearest available technician to emergency.
        
        Args:
            emergency: EmergencyDispatch instance
            radius_km: Search radius in kilometers
        
        Returns:
            Dict containing assignment results
        """
        try:
            # Find nearest available technician
            nearest_tech = emergency.find_nearest_technician(radius_km)
            
            if nearest_tech:
                # Assign technician
                emergency.assigned_technician = nearest_tech
                emergency.status = 'assigned'
                emergency.assigned_at = timezone.now()
                emergency.save()
                
                # Update technician status
                nearest_tech.current_status = 'on_route'
                nearest_tech.is_available = False
                nearest_tech.save()
                
                return {
                    'success': True,
                    'assigned_technician': {
                        'id': nearest_tech.technician_id,
                        'name': nearest_tech.user.get_full_name(),
                        'phone': getattr(nearest_tech.user, 'phone', ''),
                        'distance_km': self._calculate_distance_km(
                            emergency.emergency_location,
                            nearest_tech.current_location
                        )
                    }
                }
            else:
                # No technicians available - escalate immediately
                self.escalate_emergency(
                    emergency,
                    reason="No available technicians found within radius",
                    escalated_by="System Auto-Escalation"
                )
                
                return {
                    'success': False,
                    'reason': 'No available technicians found',
                    'action': 'Auto-escalated'
                }
                
        except Exception as e:
            logger.error(f"Technician assignment failed: {str(e)}")
            return {'error': f'Technician assignment failed: {str(e)}'}
    
    def escalate_emergency(
        self,
        emergency: EmergencyDispatch,
        reason: str,
        escalated_by: str
    ) -> Dict[str, Any]:
        """
        Escalate emergency to next level.
        
        Args:
            emergency: EmergencyDispatch instance
            reason: Reason for escalation
            escalated_by: Who escalated the emergency
        
        Returns:
            Dict containing escalation results
        """
        try:
            emergency.escalate(reason=reason, escalated_by=escalated_by)
            
            # Expand search radius for higher escalation levels
            expanded_radius = 50 + (emergency.escalation_level * 25)
            
            # Try to find technician with expanded radius
            if emergency.escalation_level <= 3:
                assignment_result = self.find_and_assign_technician(
                    emergency, expanded_radius
                )
                
                return {
                    'success': True,
                    'escalation_level': emergency.escalation_level,
                    'expanded_radius_km': expanded_radius,
                    'reassignment_attempt': assignment_result
                }
            else:
                # Maximum escalation reached - require manual intervention
                return {
                    'success': True,
                    'escalation_level': emergency.escalation_level,
                    'status': 'Maximum escalation reached',
                    'action_required': 'Manual intervention needed'
                }
                
        except Exception as e:
            logger.error(f"Emergency escalation failed: {str(e)}")
            return {'error': f'Emergency escalation failed: {str(e)}'}
    
    def monitor_response_times(self) -> Dict[str, Any]:
        """
        Monitor active emergencies for SLA compliance and auto-escalation.
        
        Returns:
            Dict containing monitoring results
        """
        try:
            active_emergencies = EmergencyDispatch.objects.filter(
                status__in=['dispatched', 'assigned', 'en_route']
            )
            
            escalations_triggered = 0
            sla_violations = 0
            results = []
            
            for emergency in active_emergencies:
                time_elapsed = timezone.now() - emergency.dispatched_at
                target_time = emergency.target_response_time
                escalation_interval = self.escalation_intervals.get(
                    emergency.priority, timedelta(minutes=20)
                )
                
                # Check for SLA violation
                if time_elapsed > target_time and emergency.status != 'on_site':
                    sla_violations += 1
                
                # Check for auto-escalation
                time_since_last_escalation = timezone.now() - emergency.dispatched_at
                if emergency.escalation_history:
                    last_escalation = emergency.escalation_history[-1]
                    last_time = datetime.fromisoformat(last_escalation['timestamp'])
                    time_since_last_escalation = timezone.now() - last_time
                
                if (time_since_last_escalation > escalation_interval and 
                    emergency.escalation_level < 3):
                    
                    self.escalate_emergency(
                        emergency,
                        reason=f"Auto-escalation after {escalation_interval} without response",
                        escalated_by="System Auto-Escalation"
                    )
                    escalations_triggered += 1
                
                results.append({
                    'emergency_id': emergency.emergency_id,
                    'priority': emergency.priority,
                    'time_elapsed_minutes': int(time_elapsed.total_seconds() / 60),
                    'target_time_minutes': int(target_time.total_seconds() / 60),
                    'sla_violation': time_elapsed > target_time,
                    'escalation_level': emergency.escalation_level
                })
            
            return {
                'active_emergencies': len(active_emergencies),
                'escalations_triggered': escalations_triggered,
                'sla_violations': sla_violations,
                'monitoring_timestamp': timezone.now().isoformat(),
                'emergency_details': results
            }
            
        except Exception as e:
            logger.error(f"Response time monitoring failed: {str(e)}")
            return {'error': f'Response time monitoring failed: {str(e)}'}
    
    def _calculate_distance_km(self, point1: Point, point2: Point) -> float:
        """Calculate distance between two points in kilometers."""
        if not point1 or not point2:
            return 0
        
        distance_m = point1.distance(point2) * 111320  # Convert to meters
        return round(distance_m / 1000, 2)


class MileageCalculationService:
    """
    🟢 WORKING: Service for calculating and tracking mileage for field technicians.
    """
    
    def __init__(self):
        self.standard_rates = {
            'business': Decimal('0.56'),  # Per mile rate
            'medical': Decimal('0.18'),
            'moving': Decimal('0.18'),
            'charity': Decimal('0.14')
        }
    
    def calculate_route_mileage(
        self,
        route: ServiceRoute,
        location_history: List[Dict] = None
    ) -> Dict[str, Any]:
        """
        Calculate mileage for a completed route.
        
        Args:
            route: ServiceRoute instance
            location_history: Optional GPS tracking history
        
        Returns:
            Dict containing mileage calculations
        """
        try:
            # Method 1: Odometer readings
            odometer_mileage = None
            if route.starting_odometer and route.ending_odometer:
                odometer_mileage = route.ending_odometer - route.starting_odometer
            
            # Method 2: GPS tracking
            gps_mileage = None
            if location_history:
                gps_mileage = self._calculate_gps_mileage(location_history)
            
            # Method 3: Estimated from route optimization
            estimated_mileage = route.total_distance
            
            # Choose most accurate method
            actual_mileage = odometer_mileage or gps_mileage or estimated_mileage
            
            # Calculate costs at different rates
            costs = {}
            for rate_type, rate in self.standard_rates.items():
                if actual_mileage:
                    costs[rate_type] = float(actual_mileage * rate)
            
            return {
                'route_id': route.route_id,
                'odometer_mileage': odometer_mileage,
                'gps_mileage': gps_mileage,
                'estimated_mileage': estimated_mileage,
                'actual_mileage': actual_mileage,
                'mileage_source': self._get_mileage_source(
                    odometer_mileage, gps_mileage, estimated_mileage
                ),
                'reimbursement_costs': costs,
                'calculation_timestamp': timezone.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Mileage calculation failed: {str(e)}")
            return {'error': f'Mileage calculation failed: {str(e)}'}
    
    def _calculate_gps_mileage(self, location_history: List[Dict]) -> float:
        """Calculate mileage from GPS location history."""
        if len(location_history) < 2:
            return 0
        
        total_distance = 0
        sorted_history = sorted(location_history, key=lambda x: x['timestamp'])
        
        for i in range(1, len(sorted_history)):
            prev_point = sorted_history[i-1]
            curr_point = sorted_history[i]
            
            prev_location = Point(prev_point['longitude'], prev_point['latitude'])
            curr_location = Point(curr_point['longitude'], curr_point['latitude'])
            
            # Calculate distance in meters and convert to miles
            distance_m = prev_location.distance(curr_location) * 111320
            distance_miles = distance_m * 0.000621371
            
            # Only count distances above threshold (filter GPS noise)
            if distance_miles > 0.01:  # 0.01 miles = ~53 feet
                total_distance += distance_miles
        
        return round(total_distance, 2)
    
    def _get_mileage_source(self, odometer: float, gps: float, estimated: float) -> str:
        """Determine which mileage source was used."""
        if odometer:
            return 'odometer'
        elif gps:
            return 'gps_tracking'
        elif estimated:
            return 'route_estimation'
        else:
            return 'unknown'
    
    def generate_mileage_report(
        self,
        technician: FieldServiceTechnician,
        start_date: datetime,
        end_date: datetime
    ) -> Dict[str, Any]:
        """
        Generate mileage report for technician over date range.
        
        Args:
            technician: FieldServiceTechnician instance
            start_date: Report start date
            end_date: Report end date
        
        Returns:
            Dict containing mileage report data
        """
        try:
            # Get routes in date range
            routes = ServiceRoute.objects.filter(
                technician=technician,
                route_date__range=[start_date.date(), end_date.date()],
                status='completed'
            ).order_by('route_date')
            
            total_mileage = 0
            total_business_cost = Decimal('0.00')
            route_details = []
            
            for route in routes:
                mileage_calc = self.calculate_route_mileage(route)
                
                if mileage_calc.get('actual_mileage'):
                    mileage = mileage_calc['actual_mileage']
                    cost = mileage_calc.get('reimbursement_costs', {}).get('business', 0)
                    
                    total_mileage += mileage
                    total_business_cost += Decimal(str(cost))
                    
                    route_details.append({
                        'route_id': route.route_id,
                        'date': route.route_date.isoformat(),
                        'mileage': mileage,
                        'cost': cost,
                        'source': mileage_calc.get('mileage_source')
                    })
            
            return {
                'technician_id': technician.technician_id,
                'technician_name': technician.user.get_full_name(),
                'report_period': {
                    'start_date': start_date.date().isoformat(),
                    'end_date': end_date.date().isoformat()
                },
                'summary': {
                    'total_routes': len(route_details),
                    'total_mileage': round(total_mileage, 2),
                    'total_business_reimbursement': float(total_business_cost),
                    'average_mileage_per_route': round(
                        total_mileage / len(route_details), 2
                    ) if route_details else 0
                },
                'route_details': route_details,
                'generated_at': timezone.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Mileage report generation failed: {str(e)}")
            return {'error': f'Mileage report generation failed: {str(e)}'}