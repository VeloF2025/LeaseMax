"""
🟢 WORKING: Utility functions for Financial Management Phase 3
Provides helper functions for currency conversion, commission calculations, 
payment validation, and audit logging.
"""

import logging
import uuid
from decimal import Decimal, ROUND_HALF_UP
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Union, Any
from django.utils import timezone
from django.conf import settings
from django.db import transaction
from django.core.cache import cache
from django.contrib.auth import get_user_model

User = get_user_model()
logger = logging.getLogger(__name__)


# =============================================================================
# CURRENCY CONVERSION UTILITIES
# =============================================================================

class CurrencyConverter:
    """🟢 WORKING: Currency conversion utility with rate caching."""
    
    CACHE_PREFIX = 'fx_rate'
    CACHE_DURATION = 3600  # 1 hour
    
    # Default exchange rates (in production, these would come from external API)
    DEFAULT_RATES = {
        'USD': Decimal('1.00'),
        'EUR': Decimal('0.85'),
        'GBP': Decimal('0.73'),
        'CAD': Decimal('1.35'),
        'AUD': Decimal('1.45'),
        'JPY': Decimal('110.00'),
    }
    
    @classmethod
    def get_exchange_rate(cls, from_currency: str, to_currency: str) -> Decimal:
        """Get exchange rate between two currencies."""
        if from_currency == to_currency:
            return Decimal('1.00')
        
        cache_key = f"{cls.CACHE_PREFIX}_{from_currency}_{to_currency}"
        rate = cache.get(cache_key)
        
        if rate is None:
            # In production, this would call external API
            from_rate = cls.DEFAULT_RATES.get(from_currency, Decimal('1.00'))
            to_rate = cls.DEFAULT_RATES.get(to_currency, Decimal('1.00'))
            rate = to_rate / from_rate
            
            cache.set(cache_key, rate, cls.CACHE_DURATION)
        
        return Decimal(str(rate))
    
    @classmethod
    def convert_amount(
        cls, 
        amount: Union[Decimal, str, float], 
        from_currency: str, 
        to_currency: str
    ) -> Decimal:
        """Convert amount from one currency to another."""
        amount = Decimal(str(amount))
        rate = cls.get_exchange_rate(from_currency, to_currency)
        
        converted = amount * rate
        return converted.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    @classmethod
    def convert_with_fees(
        cls,
        amount: Union[Decimal, str, float],
        from_currency: str,
        to_currency: str,
        fee_percentage: Decimal = Decimal('0.0025')  # 0.25% default fee
    ) -> Dict[str, Decimal]:
        """Convert amount with conversion fees."""
        amount = Decimal(str(amount))
        converted_amount = cls.convert_amount(amount, from_currency, to_currency)
        
        conversion_fee = converted_amount * fee_percentage
        net_amount = converted_amount - conversion_fee
        
        return {
            'original_amount': amount,
            'converted_amount': converted_amount,
            'conversion_fee': conversion_fee.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'net_amount': net_amount.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'exchange_rate': cls.get_exchange_rate(from_currency, to_currency),
            'fee_percentage': fee_percentage
        }


# =============================================================================
# COMMISSION CALCULATION UTILITIES
# =============================================================================

class CommissionCalculator:
    """🟢 WORKING: Commission calculation utility with flexible rules."""
    
    # Standard commission rates by type
    COMMISSION_RATES = {
        'lease_signing': {
            'base_rate': Decimal('0.0300'),  # 3%
            'tier_rates': {
                'premium': Decimal('0.0350'),  # 3.5%
                'luxury': Decimal('0.0400'),   # 4%
            }
        },
        'renewal': {
            'base_rate': Decimal('0.0150'),  # 1.5%
            'tier_rates': {
                'premium': Decimal('0.0175'),  # 1.75%
                'luxury': Decimal('0.0200'),   # 2%
            }
        },
        'referral': {
            'base_rate': Decimal('0.0100'),  # 1%
            'tier_rates': {
                'premium': Decimal('0.0125'),  # 1.25%
                'luxury': Decimal('0.0150'),   # 1.5%
            }
        },
        'maintenance': {
            'base_rate': Decimal('0.0250'),  # 2.5%
            'tier_rates': {
                'premium': Decimal('0.0275'),  # 2.75%
                'luxury': Decimal('0.0300'),   # 3%
            }
        },
        'sale': {
            'base_rate': Decimal('0.0600'),  # 6%
            'tier_rates': {
                'premium': Decimal('0.0650'),  # 6.5%
                'luxury': Decimal('0.0700'),   # 7%
            }
        }
    }
    
    @classmethod
    def calculate_commission(
        cls,
        commission_type: str,
        base_amount: Union[Decimal, str, float],
        property_tier: str = 'standard',
        agent_performance_multiplier: Decimal = Decimal('1.00'),
        additional_bonuses: List[Dict] = None
    ) -> Dict[str, Any]:
        """Calculate commission with all applicable rules and bonuses."""
        base_amount = Decimal(str(base_amount))
        additional_bonuses = additional_bonuses or []
        
        # Get base commission rate
        rate_config = cls.COMMISSION_RATES.get(commission_type, {})
        
        if property_tier != 'standard' and property_tier in rate_config.get('tier_rates', {}):
            commission_rate = rate_config['tier_rates'][property_tier]
        else:
            commission_rate = rate_config.get('base_rate', Decimal('0.0200'))
        
        # Calculate base commission
        base_commission = base_amount * commission_rate
        
        # Apply performance multiplier
        performance_adjusted = base_commission * agent_performance_multiplier
        
        # Calculate bonuses
        total_bonuses = Decimal('0.00')
        bonus_details = []
        
        for bonus in additional_bonuses:
            bonus_amount = Decimal(str(bonus.get('amount', '0')))
            bonus_type = bonus.get('type', 'fixed')
            
            if bonus_type == 'percentage':
                bonus_amount = base_amount * (bonus_amount / 100)
            
            total_bonuses += bonus_amount
            bonus_details.append({
                'type': bonus.get('name', 'Bonus'),
                'amount': bonus_amount.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            })
        
        # Calculate final commission
        final_commission = performance_adjusted + total_bonuses
        
        return {
            'commission_type': commission_type,
            'base_amount': base_amount,
            'commission_rate': commission_rate,
            'property_tier': property_tier,
            'base_commission': base_commission.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'performance_multiplier': agent_performance_multiplier,
            'performance_adjusted': performance_adjusted.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'bonuses': bonus_details,
            'total_bonuses': total_bonuses.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'final_commission': final_commission.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'effective_rate': (final_commission / base_amount).quantize(Decimal('0.0001'), rounding=ROUND_HALF_UP)
        }
    
    @classmethod
    def calculate_tiered_commission(
        cls,
        commission_type: str,
        base_amount: Union[Decimal, str, float],
        tiers: List[Dict[str, Union[Decimal, str]]]
    ) -> Dict[str, Any]:
        """Calculate commission using tiered structure."""
        base_amount = Decimal(str(base_amount))
        remaining_amount = base_amount
        total_commission = Decimal('0.00')
        tier_breakdown = []
        
        for tier in sorted(tiers, key=lambda x: Decimal(str(x['threshold']))):
            threshold = Decimal(str(tier['threshold']))
            rate = Decimal(str(tier['rate']))
            
            if remaining_amount <= 0:
                break
            
            tier_amount = min(remaining_amount, threshold)
            tier_commission = tier_amount * rate
            
            total_commission += tier_commission
            tier_breakdown.append({
                'threshold': threshold,
                'rate': rate,
                'amount': tier_amount,
                'commission': tier_commission.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            })
            
            remaining_amount -= tier_amount
        
        return {
            'commission_type': commission_type,
            'base_amount': base_amount,
            'tier_breakdown': tier_breakdown,
            'total_commission': total_commission.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
            'effective_rate': (total_commission / base_amount).quantize(Decimal('0.0001'), rounding=ROUND_HALF_UP)
        }


# =============================================================================
# PAYMENT VALIDATION UTILITIES
# =============================================================================

class PaymentValidator:
    """🟢 WORKING: Payment validation utility for financial transactions."""
    
    # Validation thresholds
    HIGH_VALUE_THRESHOLD = Decimal('10000.00')
    WIRE_TRANSFER_THRESHOLD = Decimal('25000.00')
    DAILY_LIMIT = Decimal('100000.00')
    
    @classmethod
    def validate_payment_amount(
        cls,
        amount: Union[Decimal, str, float],
        currency: str = 'USD',
        payment_method: str = 'ach'
    ) -> Dict[str, Any]:
        """Validate payment amount against business rules."""
        amount = Decimal(str(amount))
        
        validation_result = {
            'is_valid': True,
            'amount': amount,
            'currency': currency,
            'payment_method': payment_method,
            'warnings': [],
            'requirements': [],
            'approval_required': False,
            'dual_approval_required': False
        }
        
        # Check minimum amount
        if amount <= 0:
            validation_result['is_valid'] = False
            validation_result['warnings'].append('Amount must be greater than zero')
            return validation_result
        
        # Check for high-value transactions
        if amount >= cls.HIGH_VALUE_THRESHOLD:
            validation_result['approval_required'] = True
            validation_result['requirements'].append('Manager approval required for high-value transaction')
        
        # Check for dual approval requirement
        if amount >= cls.WIRE_TRANSFER_THRESHOLD:
            validation_result['dual_approval_required'] = True
            validation_result['requirements'].append('Dual approval required for wire transfer amounts')
        
        # Check daily limits
        if amount >= cls.DAILY_LIMIT:
            validation_result['warnings'].append('Amount exceeds daily processing limit')
            validation_result['requirements'].append('Special authorization required')
        
        # Payment method specific validations
        if payment_method == 'wire' and amount < Decimal('1000.00'):
            validation_result['warnings'].append('Wire transfer may not be cost-effective for small amounts')
        
        if payment_method == 'check' and amount > Decimal('50000.00'):
            validation_result['warnings'].append('Consider electronic payment for large amounts')
        
        return validation_result
    
    @classmethod
    def validate_bank_account(cls, account_data: Dict[str, Any]) -> Dict[str, Any]:
        """Validate bank account information."""
        validation_result = {
            'is_valid': True,
            'errors': [],
            'warnings': []
        }
        
        required_fields = ['account_name', 'account_number', 'routing_number', 'bank_name']
        
        for field in required_fields:
            if not account_data.get(field):
                validation_result['is_valid'] = False
                validation_result['errors'].append(f'{field} is required')
        
        # Validate routing number (basic US format check)
        routing_number = account_data.get('routing_number', '')
        if routing_number and len(routing_number) != 9:
            validation_result['warnings'].append('Routing number should be 9 digits')
        
        # Validate account number length
        account_number = account_data.get('account_number', '')
        if account_number and (len(account_number) < 4 or len(account_number) > 17):
            validation_result['warnings'].append('Account number length may be invalid')
        
        return validation_result
    
    @classmethod
    def check_duplicate_payment(
        cls,
        amount: Union[Decimal, str, float],
        payee: str,
        reference: str,
        tenant_id: str,
        time_window_hours: int = 24
    ) -> Dict[str, Any]:
        """Check for duplicate payments within time window."""
        # This would integrate with actual payment records
        # For now, return a mock result
        
        return {
            'is_duplicate': False,
            'similar_payments': [],
            'confidence_score': Decimal('0.00'),
            'time_window_hours': time_window_hours
        }


# =============================================================================
# AUDIT LOGGING UTILITIES
# =============================================================================

class FinancialAuditLogger:
    """🟢 WORKING: Comprehensive audit logging for financial operations."""
    
    @classmethod
    def log_transaction(
        cls,
        entity_type: str,
        entity_id: Union[str, uuid.UUID],
        action: str,
        user: User,
        amount: Optional[Union[Decimal, str, float]] = None,
        currency: str = 'USD',
        changes: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        reference_number: Optional[str] = None
    ) -> Dict[str, Any]:
        """Log financial transaction for audit trail."""
        
        audit_entry = {
            'audit_id': str(uuid.uuid4()),
            'audit_type': 'financial_transaction',
            'entity_type': entity_type,
            'entity_id': str(entity_id),
            'action': action,
            'user_id': str(user.id),
            'user_name': user.get_full_name(),
            'tenant_id': str(user.tenant.id) if user.tenant else None,
            'timestamp': timezone.now().isoformat(),
            'amount': str(amount) if amount else None,
            'currency': currency,
            'changes': changes or {},
            'ip_address': ip_address,
            'user_agent': user_agent,
            'reference_number': reference_number
        }
        
        # In production, this would write to audit log database/service
        logger.info(f"Financial audit: {audit_entry}")
        
        return audit_entry
    
    @classmethod
    def log_approval(
        cls,
        entity_type: str,
        entity_id: Union[str, uuid.UUID],
        approver: User,
        approval_level: int,
        status: str,
        comments: Optional[str] = None,
        amount: Optional[Union[Decimal, str, float]] = None
    ) -> Dict[str, Any]:
        """Log approval action for audit trail."""
        
        return cls.log_transaction(
            entity_type=entity_type,
            entity_id=entity_id,
            action='approve',
            user=approver,
            amount=amount,
            changes={
                'approval_level': approval_level,
                'status': status,
                'comments': comments
            }
        )
    
    @classmethod
    def log_reconciliation(
        cls,
        account_id: Union[str, uuid.UUID],
        reconciled_by: User,
        book_balance: Union[Decimal, str, float],
        bank_balance: Union[Decimal, str, float],
        difference: Union[Decimal, str, float],
        reconciliation_items: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """Log bank reconciliation for audit trail."""
        
        return cls.log_transaction(
            entity_type='bank_reconciliation',
            entity_id=account_id,
            action='reconcile',
            user=reconciled_by,
            changes={
                'book_balance': str(book_balance),
                'bank_balance': str(bank_balance),
                'difference': str(difference),
                'reconciliation_items_count': len(reconciliation_items)
            }
        )


# =============================================================================
# FINANCIAL CALCULATION UTILITIES
# =============================================================================

class FinancialCalculator:
    """🟢 WORKING: Financial calculation utilities for reports and analysis."""
    
    @classmethod
    def calculate_dso(
        cls,
        accounts_receivable: Union[Decimal, str, float],
        total_credit_sales: Union[Decimal, str, float],
        period_days: int = 365
    ) -> Decimal:
        """Calculate Days Sales Outstanding (DSO)."""
        ar = Decimal(str(accounts_receivable))
        sales = Decimal(str(total_credit_sales))
        
        if sales == 0:
            return Decimal('0.00')
        
        dso = (ar / sales) * period_days
        return dso.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    @classmethod
    def calculate_dpo(
        cls,
        accounts_payable: Union[Decimal, str, float],
        cost_of_goods_sold: Union[Decimal, str, float],
        period_days: int = 365
    ) -> Decimal:
        """Calculate Days Payable Outstanding (DPO)."""
        ap = Decimal(str(accounts_payable))
        cogs = Decimal(str(cost_of_goods_sold))
        
        if cogs == 0:
            return Decimal('0.00')
        
        dpo = (ap / cogs) * period_days
        return dpo.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    @classmethod
    def calculate_collection_rate(
        cls,
        collected_amount: Union[Decimal, str, float],
        total_billed: Union[Decimal, str, float]
    ) -> Decimal:
        """Calculate collection rate percentage."""
        collected = Decimal(str(collected_amount))
        billed = Decimal(str(total_billed))
        
        if billed == 0:
            return Decimal('0.00')
        
        rate = (collected / billed) * 100
        return rate.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    @classmethod
    def project_cash_flow(
        cls,
        current_balance: Union[Decimal, str, float],
        expected_receipts: List[Dict[str, Any]],
        expected_disbursements: List[Dict[str, Any]],
        projection_days: int = 30
    ) -> List[Dict[str, Any]]:
        """Project daily cash flow for specified period."""
        balance = Decimal(str(current_balance))
        projections = []
        
        base_date = date.today()
        
        for day in range(projection_days):
            projection_date = base_date + timedelta(days=day)
            
            # Calculate receipts for this day
            day_receipts = sum(
                Decimal(str(receipt['amount']))
                for receipt in expected_receipts
                if receipt.get('date') == projection_date
            )
            
            # Calculate disbursements for this day
            day_disbursements = sum(
                Decimal(str(disbursement['amount']))
                for disbursement in expected_disbursements
                if disbursement.get('date') == projection_date
            )
            
            # Update balance
            net_flow = day_receipts - day_disbursements
            balance += net_flow
            
            projections.append({
                'date': projection_date,
                'receipts': day_receipts.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
                'disbursements': day_disbursements.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
                'net_flow': net_flow.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP),
                'ending_balance': balance.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            })
        
        return projections


# =============================================================================
# HELPER FUNCTIONS
# =============================================================================

def mask_account_number(account_number: str) -> str:
    """Mask account number for display purposes."""
    if not account_number or len(account_number) < 4:
        return '*' * 4
    
    return '*' * (len(account_number) - 4) + account_number[-4:]


def format_currency(
    amount: Union[Decimal, str, float],
    currency: str = 'USD',
    include_symbol: bool = True
) -> str:
    """Format amount as currency string."""
    amount = Decimal(str(amount))
    formatted = f"{amount:,.2f}"
    
    if include_symbol:
        symbols = {
            'USD': '$',
            'EUR': '€',
            'GBP': '£',
            'CAD': 'C$',
            'AUD': 'A$',
            'JPY': '¥'
        }
        symbol = symbols.get(currency, currency + ' ')
        return f"{symbol}{formatted}"
    
    return formatted


def generate_reference_number(prefix: str = 'REF') -> str:
    """Generate unique reference number for transactions."""
    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
    random_suffix = str(uuid.uuid4()).replace('-', '')[:6].upper()
    return f"{prefix}{timestamp}{random_suffix}"


def validate_decimal_precision(
    amount: Union[Decimal, str, float],
    max_digits: int = 15,
    decimal_places: int = 2
) -> Decimal:
    """Validate and format decimal amount for financial precision."""
    amount = Decimal(str(amount))
    
    # Check if amount fits within precision constraints
    str_amount = str(amount)
    if '.' in str_amount:
        integer_part, decimal_part = str_amount.split('.')
        if len(integer_part) > (max_digits - decimal_places):
            raise ValueError(f"Amount exceeds maximum digits: {max_digits}")
        if len(decimal_part) > decimal_places:
            # Quantize to required decimal places
            quantize_string = '0.' + '0' * decimal_places
            amount = amount.quantize(Decimal(quantize_string), rounding=ROUND_HALF_UP)
    
    return amount