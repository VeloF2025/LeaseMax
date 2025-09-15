"""
Test configuration for integration and other tests.
"""

import os
import django
import pytest

# Configure Django settings for testing
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.settings.testing')
django.setup()

# Basic fixtures that don't require Django models
@pytest.fixture
def api_client():
    """Return a Django REST framework API client."""
    from rest_framework.test import APIClient
    return APIClient()

@pytest.fixture
def sample_data():
    """Sample test data."""
    return {
        'name': 'Test Item',
        'email': 'test@example.com',
        'phone': '555-0123'
    }