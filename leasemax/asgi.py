"""
ASGI config for leasemax project.
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.development')

application = get_asgi_application()