"""
Celery configuration for LeaseMax application.
This module configures Celery for async task processing, scheduled tasks,
and monitoring in production environments.
"""

import os
from datetime import timedelta
from celery import Celery
from kombu import Queue, Exchange
from django.conf import settings

# Set default Django settings module
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.production')

# Create Celery application instance
app = Celery('leasemax')

# =================================================
# CELERY BASIC CONFIGURATION
# =================================================

app.config_from_object('django.conf:settings', namespace='CELERY')

# =================================================
# BROKER CONFIGURATION
# =================================================

# Redis broker configuration with failover
app.conf.update(
    # Broker settings
    broker_url=os.getenv('CELERY_BROKER_URL', 'redis://redis:6379/1'),
    broker_transport_options={
        'priority_steps': list(range(10)),
        'sep': ':',
        'queue_order_strategy': 'priority',
        'visibility_timeout': 3600,
        'max_connections': 20,
        'socket_keepalive': True,
        'socket_keepalive_options': {
            'TCP_KEEPIDLE': 1,
            'TCP_KEEPINTVL': 3,
            'TCP_KEEPCNT': 5,
        },
    },
    
    # Result backend
    result_backend=os.getenv('CELERY_RESULT_BACKEND', 'redis://redis:6379/2'),
    result_backend_transport_options={
        'master_name': 'sentinel',
        'visibility_timeout': 3600,
    },
    
    # Serialization
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
    
    # Task execution
    task_always_eager=False,
    task_eager_propagates=False,
    task_ignore_result=False,
    task_store_eager_result=True,
)

# =================================================
# QUEUE CONFIGURATION
# =================================================

# Define exchanges
default_exchange = Exchange('default', type='direct')
priority_exchange = Exchange('priority', type='direct')
maintenance_exchange = Exchange('maintenance', type='direct')
notifications_exchange = Exchange('notifications', type='direct')
reports_exchange = Exchange('reports', type='direct')

# Define queues with different priorities and routing
app.conf.task_routes = {
    # High priority tasks
    'apps.authentication.tasks.*': {
        'queue': 'priority',
        'priority': 9,
        'exchange': 'priority',
    },
    'apps.communications.tasks.send_urgent_notification': {
        'queue': 'priority',
        'priority': 8,
        'exchange': 'priority',
    },
    
    # Maintenance tasks
    'apps.maintenance.tasks.*': {
        'queue': 'maintenance',
        'priority': 6,
        'exchange': 'maintenance',
    },
    'apps.properties.tasks.sync_property_data': {
        'queue': 'maintenance',
        'priority': 5,
        'exchange': 'maintenance',
    },
    
    # Notification tasks
    'apps.communications.tasks.send_email': {
        'queue': 'notifications',
        'priority': 4,
        'exchange': 'notifications',
    },
    'apps.communications.tasks.send_sms': {
        'queue': 'notifications',
        'priority': 4,
        'exchange': 'notifications',
    },
    'apps.communications.tasks.send_push_notification': {
        'queue': 'notifications',
        'priority': 4,
        'exchange': 'notifications',
    },
    
    # Report generation tasks
    'apps.analytics.tasks.*': {
        'queue': 'reports',
        'priority': 3,
        'exchange': 'reports',
    },
    'apps.financial.tasks.generate_report': {
        'queue': 'reports',
        'priority': 3,
        'exchange': 'reports',
    },
    
    # Default queue for other tasks
    '*': {
        'queue': 'default',
        'priority': 2,
        'exchange': 'default',
    },
}

# Queue definitions
app.conf.task_queues = (
    Queue('priority', priority_exchange, routing_key='priority', queue_arguments={'x-max-priority': 10}),
    Queue('maintenance', maintenance_exchange, routing_key='maintenance', queue_arguments={'x-max-priority': 10}),
    Queue('notifications', notifications_exchange, routing_key='notifications', queue_arguments={'x-max-priority': 10}),
    Queue('reports', reports_exchange, routing_key='reports', queue_arguments={'x-max-priority': 10}),
    Queue('default', default_exchange, routing_key='default', queue_arguments={'x-max-priority': 10}),
)

# =================================================
# TASK EXECUTION CONFIGURATION
# =================================================

app.conf.update(
    # Task execution settings
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    task_time_limit=30 * 60,  # 30 minutes
    task_soft_time_limit=25 * 60,  # 25 minutes
    task_max_retries=3,
    task_default_retry_delay=60,  # 1 minute
    
    # Worker settings
    worker_prefetch_multiplier=1,
    worker_max_tasks_per_child=1000,
    worker_disable_rate_limits=False,
    worker_log_color=False,
    
    # Connection settings
    broker_connection_retry_on_startup=True,
    broker_connection_retry=True,
    broker_connection_max_retries=10,
    broker_heartbeat=30,
    
    # Result settings
    result_expires=3600,  # 1 hour
    result_compression='gzip',
    result_chord_join_timeout=60.0,
    
    # Monitoring
    worker_send_task_events=True,
    task_send_sent_event=True,
    
    # Security
    worker_hijack_root_logger=False,
    worker_log_format='[%(asctime)s: %(levelname)s/%(processName)s] %(message)s',
    worker_task_log_format='[%(asctime)s: %(levelname)s/%(processName)s][%(task_name)s(%(task_id)s)] %(message)s',
)

# =================================================
# SCHEDULED TASKS (CELERY BEAT)
# =================================================

from celery.schedules import crontab

app.conf.beat_schedule = {
    # Daily maintenance tasks
    'cleanup-expired-sessions': {
        'task': 'apps.core.tasks.cleanup_expired_sessions',
        'schedule': crontab(hour=2, minute=0),  # Daily at 2:00 AM
        'options': {'queue': 'maintenance', 'priority': 8}
    },
    
    'cleanup-temporary-files': {
        'task': 'apps.core.tasks.cleanup_temporary_files',
        'schedule': crontab(hour=3, minute=0),  # Daily at 3:00 AM
        'options': {'queue': 'maintenance', 'priority': 7}
    },
    
    # Database maintenance
    'optimize-database': {
        'task': 'apps.core.tasks.optimize_database',
        'schedule': crontab(hour=1, minute=0, day_of_week=0),  # Weekly on Sunday
        'options': {'queue': 'maintenance', 'priority': 9}
    },
    
    # Property data synchronization
    'sync-property-data': {
        'task': 'apps.properties.tasks.sync_all_property_data',
        'schedule': crontab(hour=4, minute=0),  # Daily at 4:00 AM
        'options': {'queue': 'maintenance', 'priority': 6}
    },
    
    # Maintenance request processing
    'process-pending-maintenance': {
        'task': 'apps.maintenance.tasks.process_pending_requests',
        'schedule': crontab(minute='*/15'),  # Every 15 minutes
        'options': {'queue': 'maintenance', 'priority': 7}
    },
    
    'escalate-overdue-maintenance': {
        'task': 'apps.maintenance.tasks.escalate_overdue_requests',
        'schedule': crontab(hour='*/2'),  # Every 2 hours
        'options': {'queue': 'priority', 'priority': 8}
    },
    
    # Notification tasks
    'send-daily-digest': {
        'task': 'apps.communications.tasks.send_daily_digest',
        'schedule': crontab(hour=9, minute=0),  # Daily at 9:00 AM
        'options': {'queue': 'notifications', 'priority': 5}
    },
    
    'process-scheduled-notifications': {
        'task': 'apps.communications.tasks.process_scheduled_notifications',
        'schedule': crontab(minute='*/5'),  # Every 5 minutes
        'options': {'queue': 'notifications', 'priority': 6}
    },
    
    # Financial tasks
    'process-rent-payments': {
        'task': 'apps.financial.tasks.process_scheduled_payments',
        'schedule': crontab(hour=8, minute=0),  # Daily at 8:00 AM
        'options': {'queue': 'default', 'priority': 7}
    },
    
    'generate-monthly-statements': {
        'task': 'apps.financial.tasks.generate_monthly_statements',
        'schedule': crontab(hour=6, minute=0, day=1),  # Monthly on 1st at 6:00 AM
        'options': {'queue': 'reports', 'priority': 5}
    },
    
    # Lease management
    'check-lease-renewals': {
        'task': 'apps.leases.tasks.check_upcoming_renewals',
        'schedule': crontab(hour=10, minute=0),  # Daily at 10:00 AM
        'options': {'queue': 'default', 'priority': 6}
    },
    
    'process-lease-expirations': {
        'task': 'apps.leases.tasks.process_lease_expirations',
        'schedule': crontab(hour=7, minute=0),  # Daily at 7:00 AM
        'options': {'queue': 'default', 'priority': 7}
    },
    
    # Analytics and reporting
    'generate-daily-analytics': {
        'task': 'apps.analytics.tasks.generate_daily_analytics',
        'schedule': crontab(hour=5, minute=0),  # Daily at 5:00 AM
        'options': {'queue': 'reports', 'priority': 4}
    },
    
    'update-dashboard-metrics': {
        'task': 'apps.analytics.tasks.update_dashboard_metrics',
        'schedule': crontab(minute='*/30'),  # Every 30 minutes
        'options': {'queue': 'reports', 'priority': 3}
    },
    
    # Backup tasks
    'backup-database': {
        'task': 'apps.core.tasks.backup_database',
        'schedule': crontab(hour=0, minute=30),  # Daily at 12:30 AM
        'options': {'queue': 'maintenance', 'priority': 9}
    },
    
    'backup-media-files': {
        'task': 'apps.core.tasks.backup_media_files',
        'schedule': crontab(hour=1, minute=30, day_of_week=0),  # Weekly on Sunday
        'options': {'queue': 'maintenance', 'priority': 8}
    },
    
    # Health checks
    'system-health-check': {
        'task': 'apps.core.tasks.system_health_check',
        'schedule': crontab(minute='*/10'),  # Every 10 minutes
        'options': {'queue': 'priority', 'priority': 9}
    },
    
    # External service sync
    'sync-docusign-status': {
        'task': 'apps.documents.tasks.sync_docusign_document_status',
        'schedule': crontab(minute='*/20'),  # Every 20 minutes
        'options': {'queue': 'default', 'priority': 5}
    },
    
    'sync-stripe-payments': {
        'task': 'apps.financial.tasks.sync_stripe_payment_status',
        'schedule': crontab(minute='*/15'),  # Every 15 minutes
        'options': {'queue': 'default', 'priority': 6}
    },
}

# =================================================
# ERROR HANDLING AND MONITORING
# =================================================

# Custom task base class for enhanced error handling
from celery import Task

class CallbackTask(Task):
    """Custom task class with enhanced error handling and monitoring."""
    
    def on_success(self, retval, task_id, args, kwargs):
        """Success callback."""
        pass
    
    def on_failure(self, exc, task_id, args, kwargs, einfo):
        """Failure callback with error reporting."""
        # Log error details
        import logging
        logger = logging.getLogger('celery.task')
        logger.error(
            f'Task {self.name}[{task_id}] failed: {exc}',
            exc_info=einfo,
            extra={
                'task_name': self.name,
                'task_id': task_id,
                'task_args': args,
                'task_kwargs': kwargs,
            }
        )
        
        # Send error notification for critical tasks
        if getattr(self, 'critical', False):
            from apps.communications.tasks import send_admin_alert
            send_admin_alert.delay(
                subject=f'Critical Task Failure: {self.name}',
                message=f'Task {self.name}[{task_id}] failed with error: {exc}',
                level='error'
            )
    
    def retry(self, args=None, kwargs=None, exc=None, throw=True, eta=None, countdown=None, max_retries=None, **options):
        """Enhanced retry with exponential backoff."""
        if countdown is None and eta is None:
            # Exponential backoff: 2^retry_count * 60 seconds
            countdown = (2 ** self.request.retries) * 60
        
        return super().retry(
            args=args,
            kwargs=kwargs,
            exc=exc,
            throw=throw,
            eta=eta,
            countdown=countdown,
            max_retries=max_retries,
            **options
        )

# Set the custom task base class
app.Task = CallbackTask

# =================================================
# CELERY SIGNALS
# =================================================

from celery.signals import task_prerun, task_postrun, task_failure, worker_ready

@task_prerun.connect
def task_prerun_handler(sender=None, task_id=None, task=None, args=None, kwargs=None, **kwds):
    """Pre-run task handler."""
    import logging
    logger = logging.getLogger('celery.task')
    logger.info(f'Task {task.name}[{task_id}] started')

@task_postrun.connect
def task_postrun_handler(sender=None, task_id=None, task=None, args=None, kwargs=None, retval=None, state=None, **kwds):
    """Post-run task handler."""
    import logging
    logger = logging.getLogger('celery.task')
    logger.info(f'Task {task.name}[{task_id}] completed with state: {state}')

@task_failure.connect
def task_failure_handler(sender=None, task_id=None, exception=None, traceback=None, einfo=None, **kwds):
    """Task failure handler."""
    import logging
    logger = logging.getLogger('celery.task')
    logger.error(f'Task failure: {sender.name}[{task_id}] - {exception}')

@worker_ready.connect
def worker_ready_handler(sender=None, **kwds):
    """Worker ready handler."""
    import logging
    logger = logging.getLogger('celery.worker')
    logger.info(f'Worker {sender.hostname} is ready')

# =================================================
# DJANGO INTEGRATION
# =================================================

# Auto-discover tasks from all Django apps
app.autodiscover_tasks()

# =================================================
# ENVIRONMENT-SPECIFIC CONFIGURATIONS
# =================================================

# Development overrides
if os.getenv('DJANGO_SETTINGS_MODULE', '').endswith('.development'):
    app.conf.update(
        task_always_eager=True,
        task_eager_propagates=True,
        broker_url='redis://localhost:6379/1',
        result_backend='redis://localhost:6379/2',
    )

# Testing overrides
if os.getenv('DJANGO_SETTINGS_MODULE', '').endswith('.testing'):
    app.conf.update(
        task_always_eager=True,
        task_eager_propagates=True,
        broker_url='memory://',
        result_backend='cache+memory://',
    )

# =================================================
# MONITORING AND DEBUGGING
# =================================================

# Enable task event monitoring for Flower
app.conf.worker_send_task_events = True
app.conf.task_send_sent_event = True

# Custom monitoring endpoint
@app.task(bind=True, name='celery.ping')
def ping(self):
    """Health check task for monitoring."""
    return 'pong'

# Debug task for testing
@app.task(bind=True, name='celery.debug_task')
def debug_task(self):
    """Debug task to test Celery configuration."""
    print(f'Request: {self.request!r}')
    return 'Debug task completed'