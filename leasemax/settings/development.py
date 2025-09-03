"""Development settings for LeaseMax."""

from .base import *

# Development specific settings
DEBUG = True

# Database for development
DATABASES['default']['NAME'] = 'leasemax_dev'

# Email backend for development
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

# Disable caching in development
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.dummy.DummyCache',
    }
}

# Development middleware
# MIDDLEWARE += [
#     'debug_toolbar.middleware.DebugToolbarMiddleware',
# ]

# Debug Toolbar (disabled due to missing dependency)
# INSTALLED_APPS += ['debug_toolbar']
INTERNAL_IPS = ['127.0.0.1', 'localhost']

# Development logging
LOGGING['handlers']['console']['level'] = 'DEBUG'
LOGGING['root']['level'] = 'DEBUG'