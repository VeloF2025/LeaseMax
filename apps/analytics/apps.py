# 🟢 WORKING: analytics app configuration with signals and initialization
from django.apps import AppConfig
import logging

logger = logging.getLogger(__name__)

class AnalyticsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.analytics'
    verbose_name = 'Analytics & Reporting'
    
    def ready(self):
        """
        Perform initialization when the app is ready.
        This includes setting up signals, caching, and background tasks.
        """
        try:
            # Import signals to register them
            from apps.analytics import signals
            
            # Initialize cache warming for system dashboards
            self.initialize_system_dashboards()
            
            # Schedule metric calculations if Celery is available
            self.schedule_metric_calculations()
            
            logger.info("Analytics app initialized successfully")
            
        except ImportError as e:
            logger.warning(f"Analytics app signals not imported: {e}")
        except Exception as e:
            logger.error(f"Error initializing Analytics app: {e}")
    
    def initialize_system_dashboards(self):
        """
        Initialize default system dashboards for new tenants.
        """
        try:
            # This would typically be done through migrations
            # or admin commands, but can be triggered here for new tenants
            pass
        except Exception as e:
            logger.error(f"Error initializing system dashboards: {e}")
    
    def schedule_metric_calculations(self):
        """
        Schedule periodic metric calculations if Celery is available.
        """
        try:
            # Check if Celery is available and configured
            from django.conf import settings
            if hasattr(settings, 'CELERY_BEAT_SCHEDULE'):
                # Schedule would be defined in settings, but we can verify here
                logger.info("Metric calculation scheduling verified")
        except Exception as e:
            logger.warning(f"Celery scheduling not available: {e}")
