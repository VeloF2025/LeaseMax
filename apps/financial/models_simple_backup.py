"""
Simplified Financial Management models for initial migration
"""

from decimal import Decimal
from django.db import models
from apps.core.models import TenantAwareModel


class PaymentGateway(TenantAwareModel):
    """Simple PaymentGateway model."""
    name = models.CharField(max_length=50)
    display_name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)
    
    class Meta:
        db_table = 'financial_payment_gateways'
        

class Payment(TenantAwareModel):
    """Simple Payment model."""
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, default='pending')
    
    class Meta:
        db_table = 'financial_payments'