"""
Financial app signals for LeaseMax
Handles automatic financial operations and integrations
"""

from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from decimal import Decimal
from apps.financial.models import (
    Payment, Transaction, GeneralLedger, ChartOfAccounts,
    Invoice, InvoiceItem
)


@receiver(post_save, sender=Payment)
def create_ledger_entries_for_payment(sender, instance, created, **kwargs):
    """
    Create general ledger entries when a payment is completed.
    """
    if instance.status == 'completed' and created:
        # Get or create accounts
        cash_account, _ = ChartOfAccounts.objects.get_or_create(
            tenant=instance.tenant,
            account_code='1001',
            defaults={
                'account_name': 'Cash',
                'account_type': 'asset',
                'is_active': True
            }
        )
        
        revenue_account, _ = ChartOfAccounts.objects.get_or_create(
            tenant=instance.tenant,
            account_code='4001',
            defaults={
                'account_name': 'Rental Revenue',
                'account_type': 'revenue',
                'is_active': True
            }
        )
        
        # Create debit entry (Cash account)
        GeneralLedger.objects.create(
            tenant=instance.tenant,
            account=cash_account,
            transaction_date=instance.processed_at.date(),
            description=f"Payment received - {instance.payment_reference}",
            debit_amount=instance.net_amount,
            credit_amount=Decimal('0.00'),
            reference_type='payment',
            reference_id=str(instance.id),
            created_by=instance.payer
        )
        
        # Create credit entry (Revenue account)
        GeneralLedger.objects.create(
            tenant=instance.tenant,
            account=revenue_account,
            transaction_date=instance.processed_at.date(),
            description=f"Payment received - {instance.payment_reference}",
            debit_amount=Decimal('0.00'),
            credit_amount=instance.net_amount,
            reference_type='payment',
            reference_id=str(instance.id),
            created_by=instance.payer
        )
        
        # Update account balances
        cash_account.update_balance()
        revenue_account.update_balance()


@receiver(post_save, sender=Invoice)
def create_ledger_entries_for_invoice(sender, instance, created, **kwargs):
    """
    Create accounts receivable entries when invoice is sent.
    """
    if instance.status == 'sent' and created:
        # Get or create accounts
        ar_account, _ = ChartOfAccounts.objects.get_or_create(
            tenant=instance.tenant,
            account_code='1200',
            defaults={
                'account_name': 'Accounts Receivable',
                'account_type': 'asset',
                'is_active': True
            }
        )
        
        revenue_account, _ = ChartOfAccounts.objects.get_or_create(
            tenant=instance.tenant,
            account_code='4001',
            defaults={
                'account_name': 'Rental Revenue',
                'account_type': 'revenue',
                'is_active': True
            }
        )
        
        # Create debit entry (Accounts Receivable)
        GeneralLedger.objects.create(
            tenant=instance.tenant,
            account=ar_account,
            transaction_date=instance.invoice_date,
            description=f"Invoice created - {instance.invoice_number}",
            debit_amount=instance.total_amount,
            credit_amount=Decimal('0.00'),
            reference_type='invoice',
            reference_id=str(instance.id),
            created_by=instance.customer  # Placeholder - would need proper user context
        )
        
        # Create credit entry (Revenue account)  
        GeneralLedger.objects.create(
            tenant=instance.tenant,
            account=revenue_account,
            transaction_date=instance.invoice_date,
            description=f"Invoice created - {instance.invoice_number}",
            debit_amount=Decimal('0.00'),
            credit_amount=instance.total_amount,
            reference_type='invoice',
            reference_id=str(instance.id),
            created_by=instance.customer  # Placeholder - would need proper user context
        )
        
        # Update account balances
        ar_account.update_balance()
        revenue_account.update_balance()


@receiver(post_save, sender=InvoiceItem)
@receiver(post_delete, sender=InvoiceItem)
def update_invoice_totals(sender, instance, **kwargs):
    """
    Update invoice totals when items are added/removed/modified.
    """
    if instance.invoice_id:
        instance.invoice.calculate_totals()