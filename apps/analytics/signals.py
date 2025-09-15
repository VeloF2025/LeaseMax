"""
Signal handlers for Analytics & Reporting module
Handles automatic metric calculations and cache invalidation
"""

from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.core.cache import cache
from django.utils import timezone
import logging

from apps.analytics.models import Dashboard, DashboardWidget, MetricDefinition, MetricValue
from apps.analytics.services import CacheService, MetricCalculationService

logger = logging.getLogger(__name__)


# =============================================================================
# DASHBOARD SIGNALS
# =============================================================================

@receiver(post_save, sender=Dashboard)
def dashboard_post_save(sender, instance, created, **kwargs):
    """Handle dashboard creation and updates."""
    try:
        cache_service = CacheService()
        
        if created:
            logger.info(f"New dashboard created: {instance.name}")
            # Initialize cache for new dashboard
            # cache_service.warm_dashboard_cache(instance, instance.owner)
        else:
            logger.info(f"Dashboard updated: {instance.name}")
            # Invalidate existing cache
            cache_service.invalidate_dashboard_cache(instance.id)
    
    except Exception as e:
        logger.error(f"Error handling dashboard signal: {e}")


@receiver(post_save, sender=DashboardWidget)
def widget_post_save(sender, instance, created, **kwargs):
    """Handle widget creation and updates."""
    try:
        cache_service = CacheService()
        
        # Invalidate dashboard cache when widgets change
        cache_service.invalidate_dashboard_cache(instance.dashboard.id)
        
        if created:
            logger.info(f"New widget created: {instance.title}")
        else:
            logger.info(f"Widget updated: {instance.title}")
    
    except Exception as e:
        logger.error(f"Error handling widget signal: {e}")


@receiver(post_delete, sender=DashboardWidget)
def widget_post_delete(sender, instance, **kwargs):
    """Handle widget deletion."""
    try:
        cache_service = CacheService()
        
        # Invalidate dashboard cache when widgets are deleted
        cache_service.invalidate_dashboard_cache(instance.dashboard.id)
        
        logger.info(f"Widget deleted: {instance.title}")
    
    except Exception as e:
        logger.error(f"Error handling widget deletion signal: {e}")


# =============================================================================
# METRIC SIGNALS
# =============================================================================

@receiver(post_save, sender=MetricDefinition)
def metric_definition_post_save(sender, instance, created, **kwargs):
    """Handle metric definition changes."""
    try:
        if created:
            logger.info(f"New metric definition created: {instance.name}")
            
            # Calculate initial metric value for new metrics
            if instance.is_active:
                metric_service = MetricCalculationService()
                try:
                    metric_service.calculate_metric(instance)
                    logger.info(f"Initial value calculated for metric: {instance.name}")
                except Exception as e:
                    logger.warning(f"Could not calculate initial value for metric {instance.name}: {e}")
        else:
            logger.info(f"Metric definition updated: {instance.name}")
            
            # Invalidate metric cache
            cache_key = f"metric_{instance.id}_*"
            # In production, implement pattern-based cache invalidation
    
    except Exception as e:
        logger.error(f"Error handling metric definition signal: {e}")


@receiver(post_save, sender=MetricValue)
def metric_value_post_save(sender, instance, created, **kwargs):
    """Handle new metric values."""
    try:
        if created:
            logger.debug(f"New metric value recorded for {instance.metric.name}: {instance.value}")
            
            # Invalidate related caches
            cache_service = CacheService()
            metric_cache_key = cache_service.get_metric_cache_key(
                instance.metric.id, 
                instance.metric.aggregation_period
            )
            cache.delete(metric_cache_key)
    
    except Exception as e:
        logger.error(f"Error handling metric value signal: {e}")


# =============================================================================
# BUSINESS LOGIC SIGNALS
# =============================================================================

# These signals would be connected to models from other apps
# to automatically update metrics when business events occur

def handle_lease_status_change(sender, instance, **kwargs):
    """Handle lease status changes to update occupancy metrics."""
    try:
        # This would be connected to the Lease model
        # and trigger occupancy rate recalculation
        pass
    except Exception as e:
        logger.error(f"Error handling lease status change: {e}")


def handle_payment_received(sender, instance, **kwargs):
    """Handle payment received to update financial metrics."""
    try:
        # This would be connected to the Payment model
        # and trigger revenue metrics recalculation
        pass
    except Exception as e:
        logger.error(f"Error handling payment received: {e}")


def handle_maintenance_request_completed(sender, instance, **kwargs):
    """Handle maintenance request completion to update metrics."""
    try:
        # This would be connected to the MaintenanceRequest model
        # and trigger maintenance metrics recalculation
        pass
    except Exception as e:
        logger.error(f"Error handling maintenance request completion: {e}")


# To connect these signals to models from other apps, you would add:
# post_save.connect(handle_lease_status_change, sender=Lease)
# post_save.connect(handle_payment_received, sender=Payment)
# post_save.connect(handle_maintenance_request_completed, sender=MaintenanceRequest)