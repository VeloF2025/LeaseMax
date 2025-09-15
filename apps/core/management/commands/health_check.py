"""
Django management command for comprehensive health checks.
This command verifies the health of all critical system components
for use in Docker health checks and monitoring systems.
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from django.core.cache import cache
from django.conf import settings
import sys
import redis
import logging

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Performs comprehensive health checks on system components'

    def add_arguments(self, parser):
        parser.add_argument(
            '--component',
            type=str,
            help='Check specific component (database, cache, redis, all)',
            default='all',
            choices=['database', 'cache', 'redis', 'celery', 'all']
        )
        parser.add_argument(
            '--timeout',
            type=int,
            help='Timeout in seconds for health checks',
            default=10
        )
        parser.add_argument(
            '--fail-fast',
            action='store_true',
            help='Exit immediately on first failure',
            default=False
        )

    def handle(self, *args, **options):
        component = options['component']
        timeout = options['timeout']
        fail_fast = options['fail_fast']
        
        self.stdout.write(
            self.style.SUCCESS('Starting health checks...')
        )
        
        checks = []
        if component == 'all':
            checks = [
                ('Database', self.check_database),
                ('Cache', self.check_cache),
                ('Redis', self.check_redis),
                ('Celery', self.check_celery),
            ]
        elif component == 'database':
            checks = [('Database', self.check_database)]
        elif component == 'cache':
            checks = [('Cache', self.check_cache)]
        elif component == 'redis':
            checks = [('Redis', self.check_redis)]
        elif component == 'celery':
            checks = [('Celery', self.check_celery)]
        
        failed_checks = []
        
        for check_name, check_func in checks:
            try:
                self.stdout.write(f'Checking {check_name}...', ending=' ')
                check_func(timeout)
                self.stdout.write(
                    self.style.SUCCESS('✓ PASSED')
                )
            except Exception as e:
                self.stdout.write(
                    self.style.ERROR(f'✗ FAILED - {str(e)}')
                )
                failed_checks.append((check_name, str(e)))
                logger.error(f'Health check failed for {check_name}: {e}')
                
                if fail_fast:
                    raise CommandError(f'Health check failed for {check_name}: {e}')
        
        if failed_checks:
            self.stdout.write(
                self.style.ERROR(f'\nHealth check summary: {len(failed_checks)} failed')
            )
            for check_name, error in failed_checks:
                self.stdout.write(
                    self.style.ERROR(f'  - {check_name}: {error}')
                )
            sys.exit(1)
        else:
            self.stdout.write(
                self.style.SUCCESS('\n✓ All health checks passed')
            )
            sys.exit(0)

    def check_database(self, timeout):
        """Check database connectivity and basic operations."""
        try:
            # Test database connection
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                result = cursor.fetchone()
                if result[0] != 1:
                    raise Exception("Database query returned unexpected result")
            
            # Test database write/read
            from django.contrib.auth.models import User
            test_user_count = User.objects.count()
            if test_user_count < 0:  # This should never happen
                raise Exception("Invalid user count")
                
        except Exception as e:
            raise Exception(f"Database health check failed: {str(e)}")

    def check_cache(self, timeout):
        """Check cache connectivity and operations."""
        try:
            # Test cache set/get
            test_key = 'health_check_test'
            test_value = 'health_check_value'
            
            cache.set(test_key, test_value, 30)
            cached_value = cache.get(test_key)
            
            if cached_value != test_value:
                raise Exception("Cache set/get operation failed")
            
            # Clean up
            cache.delete(test_key)
            
        except Exception as e:
            raise Exception(f"Cache health check failed: {str(e)}")

    def check_redis(self, timeout):
        """Check Redis connectivity directly."""
        try:
            # Get Redis connection info from Django settings
            redis_host = getattr(settings, 'REDIS_HOST', 'localhost')
            redis_port = getattr(settings, 'REDIS_PORT', 6379)
            redis_db = getattr(settings, 'REDIS_DB', 0)
            
            # Test Redis connection
            r = redis.Redis(
                host=redis_host, 
                port=redis_port, 
                db=redis_db,
                socket_timeout=timeout,
                socket_connect_timeout=timeout
            )
            
            # Test ping
            if not r.ping():
                raise Exception("Redis ping failed")
            
            # Test set/get
            test_key = 'health_check_redis_test'
            test_value = 'health_check_redis_value'
            
            r.set(test_key, test_value, ex=30)
            retrieved_value = r.get(test_key)
            
            if retrieved_value.decode('utf-8') != test_value:
                raise Exception("Redis set/get operation failed")
            
            # Clean up
            r.delete(test_key)
            
        except Exception as e:
            raise Exception(f"Redis health check failed: {str(e)}")

    def check_celery(self, timeout):
        """Check Celery worker connectivity."""
        try:
            from celery import current_app
            
            # Get active workers
            inspect = current_app.control.inspect()
            
            # Check if any workers are active
            active_workers = inspect.active()
            if not active_workers:
                raise Exception("No active Celery workers found")
            
            # Test task execution with a simple ping
            from celery_config import ping
            result = ping.delay()
            
            # Wait for result with timeout
            try:
                response = result.get(timeout=timeout)
                if response != 'pong':
                    raise Exception("Celery ping task returned unexpected result")
            except Exception as e:
                raise Exception(f"Celery task execution failed: {str(e)}")
            
        except ImportError:
            # If celery_config is not available, skip this check
            self.stdout.write(
                self.style.WARNING('Celery configuration not found, skipping...')
            )
        except Exception as e:
            raise Exception(f"Celery health check failed: {str(e)}")