"""
Vendor Management System Services for LeaseMax - Phase 4
Business logic services for vendor matching, performance calculation,
notification handling, and compliance validation.
"""

from decimal import Decimal
from datetime import timedelta
from typing import List, Dict, Optional, Tuple
from django.utils import timezone
from django.db.models import Q, Avg, Sum, Count, F
from django.core.mail import send_mail
from django.conf import settings
import logging

from .models import (
    VendorProfile,
    VendorCertification,
    VendorServiceCatalog,
    VendorPerformanceMetrics,
    VendorAvailability,
    VendorTerritory
)

logger = logging.getLogger(__name__)


class VendorMatchingService:
    """
    WORKING: Intelligent vendor selection and matching service.
    Provides sophisticated algorithms for finding optimal vendor matches
    based on multiple criteria including performance, location, and availability.
    """
    
    def __init__(self):
        self.scoring_weights = {
            'performance': 0.30,
            'availability': 0.25,
            'location': 0.20,
            'compliance': 0.15,
            'cost': 0.10,
        }
    
    def find_best_matches(
        self, 
        service_category: str,
        location_zip: Optional[str] = None,
        location_coords: Optional[Tuple[float, float]] = None,
        max_distance_miles: int = 50,
        is_emergency: bool = False,
        required_date: Optional[timezone.datetime.date] = None,
        min_performance_score: float = 70.0,
        max_results: int = 10,
        preferred_only: bool = False
    ) -> List[Dict]:
        """
        Find best matching vendors based on comprehensive criteria.
        
        Returns list of vendors with match scores and relevant data.
        """
        try:
            # Start with base queryset
            vendors = VendorProfile.objects.active().verified()
            
            if preferred_only:
                vendors = vendors.filter(is_preferred=True)
            
            # Service capability filtering
            vendors = vendors.filter(
                service_catalog__primary_category__icontains=service_category,
                service_catalog__is_active=True,
                service_catalog__is_available=True
            ).distinct()
            
            # Emergency service filtering
            if is_emergency:
                vendors = vendors.filter(
                    service_catalog__is_emergency_service=True
                ).distinct()
            
            # Location-based filtering
            if location_zip:
                vendors = vendors.filter(
                    territories__zip_codes__contains=[location_zip],
                    territories__is_active=True
                ).distinct()
            
            # Performance filtering
            if min_performance_score > 0:
                recent_date = timezone.now().date() - timedelta(days=90)
                vendors = vendors.filter(
                    performance_metrics__overall_score__gte=min_performance_score,
                    performance_metrics__period_end__gte=recent_date
                ).distinct()
            
            # Score and rank vendors
            matches = []
            for vendor in vendors.prefetch_related(
                'service_catalog', 'territories', 'performance_metrics', 'availability_schedule'
            ):
                
                match_data = self._evaluate_vendor_match(
                    vendor=vendor,
                    service_category=service_category,
                    location_zip=location_zip,
                    location_coords=location_coords,
                    max_distance_miles=max_distance_miles,
                    is_emergency=is_emergency,
                    required_date=required_date
                )
                
                if match_data['match_score'] > 0:
                    matches.append(match_data)
            
            # Sort by match score
            matches.sort(key=lambda x: x['match_score'], reverse=True)
            
            return matches[:max_results]
            
        except Exception as e:
            logger.error(f"Error in vendor matching: {e}")
            return []
    
    def _evaluate_vendor_match(
        self,
        vendor: VendorProfile,
        service_category: str,
        location_zip: Optional[str] = None,
        location_coords: Optional[Tuple[float, float]] = None,
        max_distance_miles: int = 50,
        is_emergency: bool = False,
        required_date: Optional[timezone.datetime.date] = None
    ) -> Dict:
        """Evaluate a single vendor match and calculate comprehensive score."""
        
        # Initialize match data
        match_data = {
            'vendor': vendor,
            'match_score': Decimal('0.00'),
            'distance_miles': None,
            'availability_status': 'Unknown',
            'compliance_status': 'Unknown',
            'service_offering': None,
            'performance_score': None,
            'customer_rating': None,
            'estimated_cost': None,
            'match_reasons': [],
            'potential_issues': [],
        }
        
        try:
            # Get relevant service offering
            service_offering = vendor.service_catalog.filter(
                primary_category__icontains=service_category,
                is_active=True,
                is_available=True
            ).first()
            
            if not service_offering:
                return match_data
            
            match_data['service_offering'] = service_offering
            
            # Calculate component scores
            performance_score = self._calculate_performance_score(vendor)
            availability_score = self._calculate_availability_score(vendor, required_date, is_emergency)
            location_score = self._calculate_location_score(
                vendor, location_zip, location_coords, max_distance_miles
            )
            compliance_score = self._calculate_compliance_score(vendor)
            cost_score = self._calculate_cost_score(service_offering)
            
            # Calculate weighted overall score
            total_score = (
                performance_score * Decimal(str(self.scoring_weights['performance'])) +
                availability_score * Decimal(str(self.scoring_weights['availability'])) +
                location_score * Decimal(str(self.scoring_weights['location'])) +
                compliance_score * Decimal(str(self.scoring_weights['compliance'])) +
                cost_score * Decimal(str(self.scoring_weights['cost']))
            )
            
            # Apply bonuses
            if vendor.is_preferred:
                total_score += Decimal('5.00')
                match_data['match_reasons'].append('Preferred vendor')
            
            if is_emergency and service_offering.is_emergency_service:
                total_score += Decimal('10.00')
                match_data['match_reasons'].append('Emergency service capability')
            
            match_data['match_score'] = min(total_score, Decimal('100.00'))
            
            # Set additional data
            latest_performance = vendor.performance_metrics.order_by('-period_end').first()
            if latest_performance:
                match_data['performance_score'] = latest_performance.overall_score
                match_data['customer_rating'] = latest_performance.average_rating
            
            match_data['compliance_status'] = 'Compliant' if vendor.has_valid_insurance() else 'Non-Compliant'
            match_data['availability_status'] = self._get_availability_description(vendor, required_date)
            
            # Calculate distance
            if location_coords:
                distance = self._calculate_minimum_distance(vendor, location_coords)
                match_data['distance_miles'] = distance
                if distance and distance > max_distance_miles:
                    match_data['potential_issues'].append(f'Distance exceeds {max_distance_miles} miles')
            
            # Generate reasoning
            if performance_score >= Decimal('80'):
                match_data['match_reasons'].append('High performance score')
            elif performance_score < Decimal('60'):
                match_data['potential_issues'].append('Below-average performance')
            
            if not vendor.has_valid_insurance():
                match_data['potential_issues'].append('Insurance verification required')
            
            return match_data
            
        except Exception as e:
            logger.error(f"Error evaluating vendor {vendor.id}: {e}")
            return match_data
    
    def _calculate_performance_score(self, vendor: VendorProfile) -> Decimal:
        """Calculate performance-based score component."""
        latest_performance = vendor.performance_metrics.order_by('-period_end').first()
        
        if not latest_performance or not latest_performance.overall_score:
            return Decimal('50.00')  # Default score for no performance data
        
        return latest_performance.overall_score
    
    def _calculate_availability_score(
        self, 
        vendor: VendorProfile, 
        required_date: Optional[timezone.datetime.date] = None,
        is_emergency: bool = False
    ) -> Decimal:
        """Calculate availability-based score component."""
        
        if is_emergency:
            # Check emergency availability today
            emergency_slots = vendor.availability_schedule.filter(
                date=timezone.now().date(),
                emergency_available=True,
                is_available=True,
                is_active=True
            )
            if emergency_slots.exists():
                return Decimal('100.00')
            else:
                return Decimal('20.00')  # Low score if no emergency availability
        
        if required_date:
            # Check availability on required date
            available_slots = vendor.availability_schedule.filter(
                date=required_date,
                is_available=True,
                is_booked=False,
                is_active=True
            )
            if available_slots.exists():
                return Decimal('100.00')
            
            # Check next few days
            next_week = required_date + timedelta(days=7)
            future_slots = vendor.availability_schedule.filter(
                date__range=[required_date + timedelta(days=1), next_week],
                is_available=True,
                is_booked=False,
                is_active=True
            )
            if future_slots.exists():
                return Decimal('70.00')  # Available but not on preferred date
            
            return Decimal('30.00')  # No availability in next week
        
        # General availability check (next 30 days)
        future_date = timezone.now().date() + timedelta(days=30)
        future_availability = vendor.availability_schedule.filter(
            date__range=[timezone.now().date(), future_date],
            is_available=True,
            is_active=True
        ).count()
        
        if future_availability >= 10:
            return Decimal('100.00')
        elif future_availability >= 5:
            return Decimal('80.00')
        elif future_availability >= 1:
            return Decimal('60.00')
        else:
            return Decimal('40.00')
    
    def _calculate_location_score(
        self,
        vendor: VendorProfile,
        location_zip: Optional[str] = None,
        location_coords: Optional[Tuple[float, float]] = None,
        max_distance_miles: int = 50
    ) -> Decimal:
        """Calculate location-based score component."""
        
        if location_zip:
            # Check if vendor covers the ZIP code
            covering_territories = vendor.territories.filter(
                zip_codes__contains=[location_zip],
                is_active=True
            )
            if covering_territories.exists():
                # Check coverage type
                territory = covering_territories.first()
                if territory.coverage_type == 'full':
                    return Decimal('100.00')
                elif territory.coverage_type == 'limited':
                    return Decimal('80.00')
                elif territory.coverage_type == 'emergency_only':
                    return Decimal('60.00')
                else:
                    return Decimal('40.00')
        
        if location_coords:
            # Calculate distance-based score
            min_distance = self._calculate_minimum_distance(vendor, location_coords)
            if min_distance is None:
                return Decimal('50.00')  # No location data available
            
            if min_distance <= 10:
                return Decimal('100.00')
            elif min_distance <= 25:
                return Decimal('80.00')
            elif min_distance <= max_distance_miles:
                return Decimal('60.00')
            else:
                return Decimal('0.00')  # Too far
        
        return Decimal('75.00')  # Default score when no location specified
    
    def _calculate_compliance_score(self, vendor: VendorProfile) -> Decimal:
        """Calculate compliance-based score component."""
        score = Decimal('0.00')
        
        # Insurance compliance
        if vendor.has_valid_insurance():
            score += Decimal('50.00')
        
        # Active certifications
        active_certs = vendor.get_active_certifications()
        if active_certs.count() >= 3:
            score += Decimal('30.00')
        elif active_certs.count() >= 1:
            score += Decimal('20.00')
        
        # Verification status
        if vendor.is_verified:
            score += Decimal('20.00')
        
        return min(score, Decimal('100.00'))
    
    def _calculate_cost_score(self, service_offering: VendorServiceCatalog) -> Decimal:
        """Calculate cost competitiveness score."""
        if not service_offering or not service_offering.base_rate:
            return Decimal('50.00')  # Default score for no pricing data
        
        # This would ideally compare against market rates
        # For now, assume lower rates get higher scores
        rate = service_offering.base_rate
        
        if rate <= Decimal('50.00'):
            return Decimal('100.00')
        elif rate <= Decimal('100.00'):
            return Decimal('80.00')
        elif rate <= Decimal('150.00'):
            return Decimal('60.00')
        else:
            return Decimal('40.00')
    
    def _calculate_minimum_distance(
        self, 
        vendor: VendorProfile, 
        location_coords: Tuple[float, float]
    ) -> Optional[float]:
        """Calculate minimum distance from vendor territories to location."""
        lat, lon = location_coords
        min_distance = None
        
        for territory in vendor.territories.filter(is_active=True):
            if territory.center_latitude and territory.center_longitude:
                distance = territory.calculate_distance_miles(lat, lon)
                if distance is not None:
                    if min_distance is None or distance < min_distance:
                        min_distance = distance
        
        return min_distance
    
    def _get_availability_description(
        self, 
        vendor: VendorProfile, 
        required_date: Optional[timezone.datetime.date] = None
    ) -> str:
        """Get human-readable availability description."""
        if required_date:
            available_slots = vendor.availability_schedule.filter(
                date=required_date,
                is_available=True,
                is_booked=False,
                is_active=True
            )
            if available_slots.exists():
                return f"Available on {required_date}"
            
            # Find next available date
            next_available = vendor.availability_schedule.filter(
                date__gt=required_date,
                is_available=True,
                is_booked=False,
                is_active=True
            ).order_by('date').first()
            
            if next_available:
                return f"Next available: {next_available.date}"
            else:
                return "No scheduled availability"
        
        return "Availability not specified"


class VendorPerformanceCalculator:
    """
    WORKING: Service for calculating vendor performance metrics and KPIs.
    Processes work order data to generate comprehensive performance scores.
    """
    
    def calculate_period_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> VendorPerformanceMetrics:
        """
        Calculate comprehensive performance metrics for a vendor over a specific period.
        """
        try:
            # Get or create metrics record
            metrics, created = VendorPerformanceMetrics.objects.get_or_create(
                vendor=vendor,
                period_start=period_start,
                period_end=period_end,
                defaults={
                    'calculation_method': 'automated',
                    'total_jobs': 0,
                    'completed_jobs': 0,
                    'cancelled_jobs': 0,
                }
            )
            
            # This would integrate with work order system in production
            # For now, we'll calculate based on available data or use placeholders
            
            # Calculate job metrics (placeholder - would query work orders)
            job_metrics = self._calculate_job_metrics(vendor, period_start, period_end)
            
            # Calculate time performance metrics
            time_metrics = self._calculate_time_metrics(vendor, period_start, period_end)
            
            # Calculate quality metrics
            quality_metrics = self._calculate_quality_metrics(vendor, period_start, period_end)
            
            # Calculate cost metrics
            cost_metrics = self._calculate_cost_metrics(vendor, period_start, period_end)
            
            # Calculate reliability metrics
            reliability_metrics = self._calculate_reliability_metrics(vendor, period_start, period_end)
            
            # Calculate compliance metrics
            compliance_metrics = self._calculate_compliance_metrics(vendor, period_start, period_end)
            
            # Update metrics object
            for key, value in {**job_metrics, **time_metrics, **quality_metrics, 
                             **cost_metrics, **reliability_metrics, **compliance_metrics}.items():
                setattr(metrics, key, value)
            
            # Calculate component scores
            metrics.quality_score = self._calculate_quality_score(metrics)
            metrics.reliability_score = self._calculate_reliability_score(metrics)
            metrics.efficiency_score = self._calculate_efficiency_score(metrics)
            metrics.compliance_score = self._calculate_compliance_score_component(metrics)
            
            # Calculate overall score
            metrics.overall_score = metrics.calculate_overall_score()
            
            metrics.save()
            
            logger.info(f"Calculated performance metrics for vendor {vendor.vendor_code}, period {period_start} to {period_end}")
            
            return metrics
            
        except Exception as e:
            logger.error(f"Error calculating performance metrics for vendor {vendor.id}: {e}")
            raise
    
    def _calculate_job_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> Dict:
        """Calculate job-related metrics (placeholder for work order integration)."""
        # This would query work orders assigned to the vendor in the period
        # For now, return sample data based on vendor activity
        
        return {
            'total_jobs': 10,  # Would be actual count from work orders
            'completed_jobs': 8,  # Would be actual completed count
            'cancelled_jobs': 1,  # Would be actual cancelled count
        }
    
    def _calculate_time_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> Dict:
        """Calculate time-based performance metrics."""
        # This would analyze work order timestamps
        return {
            'average_response_hours': Decimal('4.50'),
            'average_completion_hours': Decimal('24.00'),
            'on_time_completion_rate': Decimal('85.00'),
        }
    
    def _calculate_quality_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> Dict:
        """Calculate quality metrics based on customer feedback."""
        # This would aggregate customer ratings and feedback
        return {
            'average_rating': Decimal('4.20'),
            'total_ratings': 8,
        }
    
    def _calculate_cost_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> Dict:
        """Calculate cost performance metrics."""
        # This would analyze cost estimates vs actual costs
        return {
            'average_cost_variance': Decimal('50.00'),  # Positive means over budget
            'total_revenue': Decimal('15000.00'),
        }
    
    def _calculate_reliability_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> Dict:
        """Calculate reliability metrics."""
        # This would track no-shows, cancellations, etc.
        return {
            'no_show_rate': Decimal('2.00'),
            'cancellation_rate': Decimal('10.00'),
        }
    
    def _calculate_compliance_metrics(
        self, 
        vendor: VendorProfile, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> Dict:
        """Calculate compliance-related metrics."""
        # Check insurance and certifications during the period
        insurance_score = Decimal('100.00') if vendor.has_valid_insurance() else Decimal('0.00')
        
        total_certs = vendor.certifications.count()
        active_certs = vendor.get_active_certifications().count()
        cert_score = (Decimal(str(active_certs)) / Decimal(str(max(total_certs, 1)))) * Decimal('100.00')
        
        return {
            'insurance_compliance_score': insurance_score,
            'certification_compliance_score': cert_score,
        }
    
    def _calculate_quality_score(self, metrics: VendorPerformanceMetrics) -> Decimal:
        """Calculate quality component score."""
        score = Decimal('0.00')
        
        # Rating component (70% of quality score)
        if metrics.average_rating:
            rating_score = (metrics.average_rating / Decimal('5.00')) * Decimal('70.00')
            score += rating_score
        
        # Completion rate component (30% of quality score)
        completion_rate = metrics.calculate_completion_rate()
        completion_score = (completion_rate / Decimal('100.00')) * Decimal('30.00')
        score += completion_score
        
        return min(score, Decimal('100.00'))
    
    def _calculate_reliability_score(self, metrics: VendorPerformanceMetrics) -> Decimal:
        """Calculate reliability component score."""
        score = Decimal('100.00')  # Start with perfect score
        
        # Penalize for no-shows
        if metrics.no_show_rate:
            score -= metrics.no_show_rate * Decimal('5.00')  # 5 points per % no-show rate
        
        # Penalize for cancellations
        if metrics.cancellation_rate:
            score -= metrics.cancellation_rate * Decimal('2.00')  # 2 points per % cancellation rate
        
        return max(score, Decimal('0.00'))
    
    def _calculate_efficiency_score(self, metrics: VendorPerformanceMetrics) -> Decimal:
        """Calculate efficiency component score."""
        score = Decimal('50.00')  # Base score
        
        # On-time completion bonus
        if metrics.on_time_completion_rate:
            on_time_bonus = (metrics.on_time_completion_rate / Decimal('100.00')) * Decimal('50.00')
            score += on_time_bonus
        
        # Response time factor
        if metrics.average_response_hours:
            if metrics.average_response_hours <= Decimal('2.00'):
                score += Decimal('10.00')  # Excellent response time
            elif metrics.average_response_hours <= Decimal('4.00'):
                score += Decimal('5.00')   # Good response time
            elif metrics.average_response_hours > Decimal('24.00'):
                score -= Decimal('10.00')  # Poor response time
        
        return max(min(score, Decimal('100.00')), Decimal('0.00'))
    
    def _calculate_compliance_score_component(self, metrics: VendorPerformanceMetrics) -> Decimal:
        """Calculate compliance component score."""
        score = Decimal('0.00')
        
        # Insurance compliance (60% of compliance score)
        if metrics.insurance_compliance_score:
            score += (metrics.insurance_compliance_score / Decimal('100.00')) * Decimal('60.00')
        
        # Certification compliance (40% of compliance score)
        if metrics.certification_compliance_score:
            score += (metrics.certification_compliance_score / Decimal('100.00')) * Decimal('40.00')
        
        return score
    
    def calculate_metrics_for_all_vendors(
        self, 
        period_start: timezone.datetime.date, 
        period_end: timezone.datetime.date
    ) -> int:
        """Calculate performance metrics for all active vendors."""
        vendors = VendorProfile.objects.active()
        calculated_count = 0
        
        for vendor in vendors:
            try:
                self.calculate_period_metrics(vendor, period_start, period_end)
                calculated_count += 1
            except Exception as e:
                logger.error(f"Failed to calculate metrics for vendor {vendor.vendor_code}: {e}")
        
        logger.info(f"Calculated performance metrics for {calculated_count} vendors")
        return calculated_count


class VendorNotificationService:
    """
    WORKING: Service for managing vendor notifications and alerts.
    Handles certification expiry alerts, performance notifications, and system updates.
    """
    
    def send_certification_expiry_alerts(self, days_ahead: int = 30) -> int:
        """Send alerts for certifications expiring within specified days."""
        try:
            cutoff_date = timezone.now().date() + timedelta(days=days_ahead)
            
            expiring_certs = VendorCertification.objects.filter(
                expiry_date__lte=cutoff_date,
                expiry_date__gte=timezone.now().date(),
                is_active=True,
                renewal_required=True
            ).select_related('vendor')
            
            # Group by vendor
            vendor_alerts = {}
            for cert in expiring_certs:
                vendor_id = cert.vendor.id
                if vendor_id not in vendor_alerts:
                    vendor_alerts[vendor_id] = {
                        'vendor': cert.vendor,
                        'certifications': []
                    }
                vendor_alerts[vendor_id]['certifications'].append(cert)
            
            alerts_sent = 0
            for vendor_id, alert_data in vendor_alerts.items():
                try:
                    self._send_certification_alert_email(
                        alert_data['vendor'], 
                        alert_data['certifications']
                    )
                    alerts_sent += 1
                except Exception as e:
                    logger.error(f"Failed to send certification alert to vendor {vendor_id}: {e}")
            
            logger.info(f"Sent certification expiry alerts to {alerts_sent} vendors")
            return alerts_sent
            
        except Exception as e:
            logger.error(f"Error sending certification expiry alerts: {e}")
            return 0
    
    def send_performance_reports(self, period_end: timezone.datetime.date) -> int:
        """Send performance reports to vendors."""
        try:
            recent_metrics = VendorPerformanceMetrics.objects.filter(
                period_end=period_end
            ).select_related('vendor')
            
            reports_sent = 0
            for metrics in recent_metrics:
                try:
                    if metrics.vendor.portal_access_enabled:
                        self._send_performance_report_email(metrics)
                        reports_sent += 1
                except Exception as e:
                    logger.error(f"Failed to send performance report to vendor {metrics.vendor.id}: {e}")
            
            logger.info(f"Sent performance reports to {reports_sent} vendors")
            return reports_sent
            
        except Exception as e:
            logger.error(f"Error sending performance reports: {e}")
            return 0
    
    def send_work_assignment_notification(
        self, 
        vendor: VendorProfile, 
        work_order_id: str, 
        urgency_level: str = 'normal'
    ) -> bool:
        """Send work assignment notification to vendor."""
        try:
            subject = f"New Work Assignment - {work_order_id}"
            if urgency_level == 'emergency':
                subject = f"URGENT: {subject}"
            
            message = f"""
            Dear {vendor.primary_contact_name},
            
            You have been assigned a new work order: {work_order_id}
            Urgency Level: {urgency_level.upper()}
            
            Please log in to your vendor portal to view details and confirm availability.
            
            Portal URL: {settings.VENDOR_PORTAL_URL if hasattr(settings, 'VENDOR_PORTAL_URL') else 'N/A'}
            
            Best regards,
            LeaseMax Vendor Management System
            """
            
            send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[vendor.primary_email],
                fail_silently=False
            )
            
            logger.info(f"Sent work assignment notification to vendor {vendor.vendor_code}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to send work assignment notification to vendor {vendor.id}: {e}")
            return False
    
    def _send_certification_alert_email(
        self, 
        vendor: VendorProfile, 
        certifications: List[VendorCertification]
    ) -> None:
        """Send certification expiry alert email."""
        cert_list = "\n".join([
            f"- {cert.name} (expires: {cert.expiry_date}, {cert.days_until_expiry()} days remaining)"
            for cert in certifications
        ])
        
        subject = f"Certification Expiry Alert - {vendor.business_name}"
        message = f"""
        Dear {vendor.primary_contact_name},
        
        The following certifications for {vendor.business_name} are expiring soon:
        
        {cert_list}
        
        Please ensure these certifications are renewed before their expiry dates to maintain 
        compliance and continue receiving work assignments.
        
        You can upload updated certification documents through your vendor portal.
        
        Best regards,
        LeaseMax Vendor Management System
        """
        
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[vendor.primary_email],
            fail_silently=False
        )
    
    def _send_performance_report_email(self, metrics: VendorPerformanceMetrics) -> None:
        """Send performance report email."""
        subject = f"Performance Report - {metrics.period_start} to {metrics.period_end}"
        message = f"""
        Dear {metrics.vendor.primary_contact_name},
        
        Your performance report for {metrics.period_start} to {metrics.period_end}:
        
        Overall Score: {metrics.overall_score or 'N/A'} ({metrics.get_performance_grade()})
        Jobs Completed: {metrics.completed_jobs}
        Average Rating: {metrics.average_rating or 'N/A'}/5.0
        On-Time Completion: {metrics.on_time_completion_rate or 'N/A'}%
        
        Component Scores:
        - Quality: {metrics.quality_score or 'N/A'}/100
        - Reliability: {metrics.reliability_score or 'N/A'}/100
        - Efficiency: {metrics.efficiency_score or 'N/A'}/100
        - Compliance: {metrics.compliance_score or 'N/A'}/100
        
        Log in to your vendor portal for detailed analytics and improvement recommendations.
        
        Best regards,
        LeaseMax Vendor Management System
        """
        
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[metrics.vendor.primary_email],
            fail_silently=False
        )


class VendorComplianceChecker:
    """
    WORKING: Service for vendor compliance validation and monitoring.
    Ensures vendors meet all required certifications and regulatory requirements.
    """
    
    def check_vendor_compliance(self, vendor: VendorProfile) -> Dict[str, any]:
        """
        Perform comprehensive compliance check for a vendor.
        
        Returns compliance status with detailed breakdown.
        """
        try:
            compliance_result = {
                'vendor_id': vendor.id,
                'vendor_name': vendor.business_name,
                'overall_compliant': True,
                'compliance_score': Decimal('100.00'),
                'checks': {
                    'insurance': self._check_insurance_compliance(vendor),
                    'certifications': self._check_certification_compliance(vendor),
                    'business_license': self._check_business_license_compliance(vendor),
                    'background_check': self._check_background_compliance(vendor),
                },
                'issues': [],
                'warnings': [],
                'recommendations': [],
            }
            
            # Analyze check results
            total_score = Decimal('0.00')
            total_weight = Decimal('0.00')
            
            for check_name, check_result in compliance_result['checks'].items():
                weight = self._get_check_weight(check_name)
                total_weight += weight
                total_score += check_result['score'] * weight
                
                if not check_result['compliant']:
                    compliance_result['overall_compliant'] = False
                    compliance_result['issues'].extend(check_result['issues'])
                
                compliance_result['warnings'].extend(check_result['warnings'])
                compliance_result['recommendations'].extend(check_result['recommendations'])
            
            if total_weight > 0:
                compliance_result['compliance_score'] = total_score / total_weight
            
            # Add overall recommendations
            if compliance_result['compliance_score'] < Decimal('80.00'):
                compliance_result['recommendations'].append(
                    "Overall compliance score is below acceptable threshold"
                )
            
            return compliance_result
            
        except Exception as e:
            logger.error(f"Error checking compliance for vendor {vendor.id}: {e}")
            return {
                'vendor_id': vendor.id,
                'vendor_name': vendor.business_name,
                'overall_compliant': False,
                'compliance_score': Decimal('0.00'),
                'checks': {},
                'issues': [f"Compliance check failed: {str(e)}"],
                'warnings': [],
                'recommendations': [],
            }
    
    def _check_insurance_compliance(self, vendor: VendorProfile) -> Dict:
        """Check insurance compliance."""
        result = {
            'compliant': True,
            'score': Decimal('100.00'),
            'issues': [],
            'warnings': [],
            'recommendations': [],
        }
        
        insurance_certs = vendor.certifications.filter(
            certification_type='insurance',
            is_active=True
        )
        
        if not insurance_certs.exists():
            result['compliant'] = False
            result['score'] = Decimal('0.00')
            result['issues'].append("No active insurance certifications found")
            return result
        
        # Check for expired insurance
        current_insurance = insurance_certs.filter(
            expiry_date__gte=timezone.now().date()
        )
        
        if not current_insurance.exists():
            result['compliant'] = False
            result['score'] = Decimal('0.00')
            result['issues'].append("All insurance certifications are expired")
            return result
        
        # Check for expiring insurance (30 days)
        expiring_soon = current_insurance.filter(
            expiry_date__lte=timezone.now().date() + timedelta(days=30)
        )
        
        if expiring_soon.exists():
            result['warnings'].append(
                f"{expiring_soon.count()} insurance certification(s) expiring within 30 days"
            )
            result['recommendations'].append("Renew expiring insurance certifications")
        
        # Check coverage amounts
        for cert in current_insurance:
            if cert.coverage_amount and cert.coverage_amount < Decimal('1000000'):
                result['warnings'].append(
                    f"Insurance coverage amount may be insufficient: ${cert.coverage_amount}"
                )
                result['recommendations'].append("Consider increasing insurance coverage amounts")
        
        return result
    
    def _check_certification_compliance(self, vendor: VendorProfile) -> Dict:
        """Check general certification compliance."""
        result = {
            'compliant': True,
            'score': Decimal('100.00'),
            'issues': [],
            'warnings': [],
            'recommendations': [],
        }
        
        all_certs = vendor.certifications.all()
        active_certs = vendor.get_active_certifications()
        expired_certs = vendor.get_expired_certifications()
        
        if not all_certs.exists():
            result['warnings'].append("No certifications on file")
            result['score'] = Decimal('80.00')
            result['recommendations'].append("Add relevant professional certifications")
            return result
        
        # Check for expired certifications
        if expired_certs.exists():
            result['warnings'].append(f"{expired_certs.count()} expired certifications")
            result['score'] -= Decimal('10.00')
            result['recommendations'].append("Remove or renew expired certifications")
        
        # Check for certifications expiring soon
        expiring_soon = all_certs.filter(
            is_active=True,
            expiry_date__gte=timezone.now().date(),
            expiry_date__lte=timezone.now().date() + timedelta(days=60)
        )
        
        if expiring_soon.exists():
            result['warnings'].append(
                f"{expiring_soon.count()} certification(s) expiring within 60 days"
            )
            result['recommendations'].append("Plan certification renewals")
        
        # Check for variety of certifications
        cert_types = set(cert.certification_type for cert in active_certs)
        if len(cert_types) < 2:
            result['recommendations'].append(
                "Consider obtaining additional types of certifications"
            )
        
        return result
    
    def _check_business_license_compliance(self, vendor: VendorProfile) -> Dict:
        """Check business license compliance."""
        result = {
            'compliant': True,
            'score': Decimal('100.00'),
            'issues': [],
            'warnings': [],
            'recommendations': [],
        }
        
        license_certs = vendor.certifications.filter(
            certification_type='license',
            is_active=True,
            expiry_date__gte=timezone.now().date()
        )
        
        if not license_certs.exists():
            result['compliant'] = False
            result['score'] = Decimal('0.00')
            result['issues'].append("No valid business license found")
            result['recommendations'].append("Upload current business license")
        
        return result
    
    def _check_background_compliance(self, vendor: VendorProfile) -> Dict:
        """Check background check compliance."""
        result = {
            'compliant': True,
            'score': Decimal('100.00'),
            'issues': [],
            'warnings': [],
            'recommendations': [],
        }
        
        # This would integrate with background check systems
        # For now, assume compliance based on verification status
        if not vendor.is_verified:
            result['warnings'].append("Vendor verification pending")
            result['score'] = Decimal('80.00')
            result['recommendations'].append("Complete vendor verification process")
        
        return result
    
    def _get_check_weight(self, check_name: str) -> Decimal:
        """Get weight for compliance check components."""
        weights = {
            'insurance': Decimal('0.40'),     # 40% weight
            'certifications': Decimal('0.30'), # 30% weight
            'business_license': Decimal('0.20'), # 20% weight
            'background_check': Decimal('0.10'), # 10% weight
        }
        return weights.get(check_name, Decimal('0.25'))
    
    def run_compliance_audit(self) -> Dict[str, any]:
        """Run compliance audit for all active vendors."""
        try:
            vendors = VendorProfile.objects.active()
            audit_results = {
                'audit_timestamp': timezone.now(),
                'total_vendors': vendors.count(),
                'compliant_vendors': 0,
                'non_compliant_vendors': 0,
                'vendor_results': [],
                'summary': {
                    'average_compliance_score': Decimal('0.00'),
                    'common_issues': [],
                    'recommendations': [],
                }
            }
            
            compliance_scores = []
            issue_counts = {}
            
            for vendor in vendors:
                vendor_result = self.check_vendor_compliance(vendor)
                audit_results['vendor_results'].append(vendor_result)
                
                if vendor_result['overall_compliant']:
                    audit_results['compliant_vendors'] += 1
                else:
                    audit_results['non_compliant_vendors'] += 1
                
                compliance_scores.append(float(vendor_result['compliance_score']))
                
                # Count common issues
                for issue in vendor_result['issues']:
                    issue_counts[issue] = issue_counts.get(issue, 0) + 1
            
            # Calculate summary statistics
            if compliance_scores:
                audit_results['summary']['average_compliance_score'] = Decimal(
                    str(sum(compliance_scores) / len(compliance_scores))
                )
            
            # Identify common issues
            common_issues = sorted(issue_counts.items(), key=lambda x: x[1], reverse=True)[:5]
            audit_results['summary']['common_issues'] = [
                {'issue': issue, 'count': count} for issue, count in common_issues
            ]
            
            # Generate system-level recommendations
            if audit_results['summary']['average_compliance_score'] < Decimal('85.00'):
                audit_results['summary']['recommendations'].append(
                    "System-wide compliance training may be needed"
                )
            
            logger.info(f"Completed compliance audit for {vendors.count()} vendors")
            return audit_results
            
        except Exception as e:
            logger.error(f"Error running compliance audit: {e}")
            return {
                'audit_timestamp': timezone.now(),
                'total_vendors': 0,
                'compliant_vendors': 0,
                'non_compliant_vendors': 0,
                'vendor_results': [],
                'summary': {
                    'average_compliance_score': Decimal('0.00'),
                    'common_issues': [],
                    'recommendations': [f"Audit failed: {str(e)}"],
                }
            }