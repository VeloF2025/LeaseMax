"""
Django app configuration for Financial Management module.
"""

from django.apps import AppConfig


class FinancialConfig(AppConfig):
    """Configuration for Financial Management app."""
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.financial'
    verbose_name = 'Financial Management'
    
    def ready(self):
        """Initialize signals and other app-level setup."""
        # from apps.financial import signals  # noqa: F401
        pass