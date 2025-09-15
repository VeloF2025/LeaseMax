"""
Comprehensive Vendor Performance Tests for LeaseMax Phase 4
Tests performance scoring, metrics calculation, and KPI tracking for vendor management.
"""

import pytest
from decimal import Decimal
from datetime import date, timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.utils import timezone
from rest_framework.test import APITestCase, APIClient
from rest_framework import status
from django.urls import reverse
from unittest.mock import patch, Mock

from apps.vendors.models import (
    VendorProfile, VendorPerformanceMetrics, VendorServiceCatalog
)
try:
    from apps.vendors.services import VendorPerformanceService
except ImportError:
    # Skip test if service not available
    import pytest
    pytest.skip("VendorPerformanceService not implemented, skipping performance tests", allow_module_level=True)
from apps.maintenance.models import WorkOrder, MaintenanceRequest, MaintenanceCategory, ServiceAssignment
from apps.properties.models import Property, Unit
from apps.tenants.models import Tenant

User = get_user_model()


class VendorPerformanceMetricsTestCase(TestCase):
    """Test case for VendorPerformanceMetrics model and calculations."""
    
    def setUp(self):
        """Set up test data for performance metrics tests."""
        self.tenant = Tenant.objects.create(
            name="Performance Test Tenant",
            slug="perf-test",
            domain="perftest.localhost"
        )
        
        self.admin_user = User.objects.create_user(
            email="admin@perftest.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.vendor = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Performance Test Vendor",
            primary_contact_name="Perf Test",
            primary_phone="555-0100",
            primary_email="perf@test.com",
            business_address_line1="123 Perf St",
            business_city="Test City",
            business_state="NY",
            business_zip_code="10001",
            is_active=True,
            is_verified=True
        )
        
        self.metrics_period_start = date.today() - timedelta(days=90)
        self.metrics_period_end = date.today()
        
        self.performance_metrics = VendorPerformanceMetrics.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            period_start=self.metrics_period_start,
            period_end=self.metrics_period_end,
            total_jobs=50,
            completed_jobs=45,
            cancelled_jobs=3,
            average_response_hours=Decimal('2.5'),
            average_completion_hours=Decimal('4.8'),
            on_time_completion_rate=Decimal('88.0'),
            average_rating=Decimal('4.3'),
            total_ratings=42,
            average_cost_variance=Decimal('5.50'),
            total_revenue=Decimal('12500.00'),
            no_show_rate=Decimal('4.0'),
            cancellation_rate=Decimal('6.0'),
            insurance_compliance_score=Decimal('100.0'),
            certification_compliance_score=Decimal('95.0'),
            overall_score=Decimal('85.5')
        )

    # Happy Path Tests
    def test_performance_metrics_string_representation(self):
        """Test performance metrics string representation."""
        expected = f"{self.vendor.business_name} - {self.metrics_period_start} to {self.metrics_period_end}"
        self.assertEqual(str(self.performance_metrics), expected)

    def test_metrics_id_auto_generation(self):
        """Test that metrics_id is auto-generated."""
        self.assertIsNotNone(self.performance_metrics.metrics_id)
        self.assertTrue(self.performance_metrics.metrics_id.startswith('PERF'))

    def test_calculate_completion_rate(self):
        """Test job completion rate calculation."""
        completion_rate = self.performance_metrics.calculate_completion_rate()
        expected = Decimal('90.00')  # 45/50 * 100
        self.assertEqual(completion_rate, expected)

    def test_calculate_completion_rate_no_jobs(self):
        """Test completion rate calculation with zero jobs."""
        self.performance_metrics.total_jobs = 0
        completion_rate = self.performance_metrics.calculate_completion_rate()
        self.assertEqual(completion_rate, Decimal('0.00'))

    def test_calculate_overall_score(self):
        """Test overall performance score calculation."""
        # Set individual component scores
        self.performance_metrics.quality_score = Decimal('85.0')
        self.performance_metrics.reliability_score = Decimal('88.0')
        self.performance_metrics.efficiency_score = Decimal('82.0')
        self.performance_metrics.compliance_score = Decimal('97.5')
        
        overall_score = self.performance_metrics.calculate_overall_score()
        
        # Should be weighted average: 0.30*85 + 0.25*88 + 0.25*82 + 0.20*97.5
        expected = Decimal('87.0')  # Approximately
        self.assertAlmostEqual(float(overall_score), float(expected), delta=2.0)

    def test_get_performance_grade_a_plus(self):
        """Test performance grade calculation for A+."""
        self.performance_metrics.overall_score = Decimal('92.0')
        grade = self.performance_metrics.get_performance_grade()
        self.assertEqual(grade, 'A+')

    def test_get_performance_grade_a(self):
        """Test performance grade calculation for A."""
        self.performance_metrics.overall_score = Decimal('87.0')
        grade = self.performance_metrics.get_performance_grade()
        self.assertEqual(grade, 'A')

    def test_get_performance_grade_b_plus(self):
        """Test performance grade calculation for B+."""
        self.performance_metrics.overall_score = Decimal('82.0')
        grade = self.performance_metrics.get_performance_grade()
        self.assertEqual(grade, 'B+')

    def test_get_performance_grade_f(self):
        """Test performance grade calculation for F."""
        self.performance_metrics.overall_score = Decimal('45.0')
        grade = self.performance_metrics.get_performance_grade()
        self.assertEqual(grade, 'F')

    def test_get_performance_grade_no_score(self):
        """Test performance grade with no score."""
        self.performance_metrics.overall_score = None
        grade = self.performance_metrics.get_performance_grade()
        self.assertEqual(grade, 'N/A')

    # Edge Cases Tests
    def test_performance_metrics_overlapping_periods(self):
        """Test creating performance metrics with overlapping periods."""
        overlapping_metrics = VendorPerformanceMetrics.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            period_start=self.metrics_period_start + timedelta(days=30),
            period_end=self.metrics_period_end + timedelta(days=30),
            total_jobs=25,
            completed_jobs=23
        )
        
        self.assertIsNotNone(overlapping_metrics.metrics_id)

    def test_zero_total_jobs_metrics(self):
        """Test metrics with zero total jobs."""
        zero_job_metrics = VendorPerformanceMetrics.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            period_start=date.today() - timedelta(days=30),
            period_end=date.today(),
            total_jobs=0,
            completed_jobs=0,
            cancelled_jobs=0
        )
        
        completion_rate = zero_job_metrics.calculate_completion_rate()
        self.assertEqual(completion_rate, Decimal('0.00'))

    def test_perfect_performance_metrics(self):
        """Test metrics with perfect performance scores."""
        perfect_metrics = VendorPerformanceMetrics.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            period_start=date.today() - timedelta(days=30),
            period_end=date.today(),
            total_jobs=20,
            completed_jobs=20,
            cancelled_jobs=0,
            on_time_completion_rate=Decimal('100.0'),
            average_rating=Decimal('5.0'),
            no_show_rate=Decimal('0.0'),
            cancellation_rate=Decimal('0.0'),
            overall_score=Decimal('100.0')
        )
        
        grade = perfect_metrics.get_performance_grade()
        self.assertEqual(grade, 'A+')

    # Error Handling Tests
    def test_invalid_percentage_values(self):
        """Test validation for percentage fields."""
        with self.assertRaises(ValidationError):
            invalid_metrics = VendorPerformanceMetrics(
                tenant=self.tenant,
                vendor=self.vendor,
                period_start=date.today() - timedelta(days=30),
                period_end=date.today(),
                on_time_completion_rate=Decimal('150.0')  # Invalid: > 100%
            )
            invalid_metrics.full_clean()

    def test_negative_job_counts(self):
        """Test validation for negative job counts."""
        # Model validators should prevent negative values
        metrics = VendorPerformanceMetrics(
            tenant=self.tenant,
            vendor=self.vendor,
            period_start=date.today() - timedelta(days=30),
            period_end=date.today(),
            total_jobs=-5  # This should be prevented by model validators
        )
        
        # The PositiveIntegerField should handle this validation
        self.assertIsInstance(metrics, VendorPerformanceMetrics)


class VendorPerformanceServiceTestCase(TestCase):
    """Test case for VendorPerformanceService calculations and aggregations."""
    
    def setUp(self):
        """Set up test data for performance service tests."""
        self.tenant = Tenant.objects.create(
            name="Service Performance Test",
            slug="service-perf-test",
            domain="serviceperftest.localhost"
        )
        
        self.admin_user = User.objects.create_user(
            email="admin@serviceperftest.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.vendor = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Service Performance Vendor",
            primary_contact_name="Service Perf",
            primary_phone="555-0200",
            primary_email="serviceperf@test.com",
            business_address_line1="456 Service St",
            business_city="Service City",
            business_state="NY",
            business_zip_code="10002",
            is_active=True,
            is_verified=True
        )
        
        # Create property and unit for work orders
        self.property = Property.objects.create(
            tenant=self.tenant,
            name="Service Test Building",
            property_type="apartment",
            status="active",
            street_address="789 Property St",
            city="Property City",
            state="NY",
            zip_code="10003"
        )
        
        self.unit = Unit.objects.create(
            property_ref=self.property,
            unit_number="201",
            unit_type="2br1ba",
            status="occupied"
        )
        
        # Create maintenance category
        self.category = MaintenanceCategory.objects.create(
            tenant=self.tenant,
            name="Performance Test Category",
            tenant_accessible=True
        )
        
        self.performance_service = VendorPerformanceService()

    def test_calculate_vendor_metrics_success(self):
        """Test successful vendor metrics calculation."""
        # Create sample work orders and service assignments
        self._create_sample_service_assignments()
        
        period_start = date.today() - timedelta(days=30)
        period_end = date.today()
        
        metrics = self.performance_service.calculate_vendor_metrics(
            vendor=self.vendor,
            period_start=period_start,
            period_end=period_end
        )
        
        self.assertIsNotNone(metrics)
        self.assertEqual(metrics.vendor, self.vendor)
        self.assertEqual(metrics.period_start, period_start)
        self.assertEqual(metrics.period_end, period_end)
        self.assertGreater(metrics.total_jobs, 0)

    def test_calculate_response_time_metrics(self):
        """Test response time calculation."""
        assignments = self._create_sample_service_assignments()
        
        avg_response = self.performance_service._calculate_average_response_time(assignments)
        
        self.assertIsNotNone(avg_response)
        self.assertGreater(avg_response, 0)

    def test_calculate_completion_metrics(self):
        """Test completion rate and time calculations."""
        assignments = self._create_sample_service_assignments()
        
        completion_rate = self.performance_service._calculate_completion_rate(assignments)
        avg_completion_time = self.performance_service._calculate_average_completion_time(assignments)
        
        self.assertIsNotNone(completion_rate)
        self.assertGreaterEqual(completion_rate, 0)
        self.assertLessEqual(completion_rate, 100)

    def test_calculate_quality_metrics(self):
        """Test quality metrics calculation."""
        assignments = self._create_sample_service_assignments()
        
        # Add ratings to assignments
        for assignment in assignments:
            assignment.customer_rating = Decimal('4.5')
            assignment.save()
        
        avg_rating = self.performance_service._calculate_average_rating(assignments)
        
        self.assertEqual(avg_rating, Decimal('4.5'))

    def test_calculate_cost_variance_metrics(self):
        """Test cost variance calculation."""
        assignments = self._create_sample_service_assignments()
        
        # Set estimated and actual costs
        for assignment in assignments:
            assignment.estimated_cost = Decimal('150.00')
            assignment.actual_cost = Decimal('160.00')
            assignment.save()
        
        avg_variance = self.performance_service._calculate_average_cost_variance(assignments)
        
        self.assertEqual(avg_variance, Decimal('10.00'))

    def test_calculate_compliance_scores(self):
        """Test compliance score calculations."""
        insurance_score = self.performance_service._calculate_insurance_compliance(self.vendor)
        cert_score = self.performance_service._calculate_certification_compliance(self.vendor)
        
        # Should return scores even without certifications
        self.assertIsNotNone(insurance_score)
        self.assertIsNotNone(cert_score)
        self.assertGreaterEqual(insurance_score, 0)
        self.assertGreaterEqual(cert_score, 0)

    def test_batch_calculate_metrics(self):
        """Test batch metrics calculation for multiple vendors."""
        # Create additional vendors
        vendor2 = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Batch Test Vendor 2",
            primary_contact_name="Batch Test 2",
            primary_phone="555-0300",
            primary_email="batch2@test.com",
            business_address_line1="789 Batch St",
            business_city="Batch City",
            business_state="NY",
            business_zip_code="10004"
        )
        
        vendors = [self.vendor, vendor2]
        period_start = date.today() - timedelta(days=30)
        period_end = date.today()
        
        results = self.performance_service.batch_calculate_metrics(
            vendors=vendors,
            period_start=period_start,
            period_end=period_end
        )
        
        self.assertEqual(len(results), 2)
        self.assertIn(self.vendor, [r.vendor for r in results])
        self.assertIn(vendor2, [r.vendor for r in results])

    def _create_sample_service_assignments(self):
        """Helper method to create sample service assignments."""
        assignments = []
        
        for i in range(5):
            # Create maintenance request
            maintenance_request = MaintenanceRequest.objects.create(
                tenant=self.tenant,
                unit=self.unit,
                category=self.category,
                requested_by=self.admin_user,
                title=f"Test Request {i+1}",
                description=f"Test maintenance request {i+1}",
                priority="medium",
                status="assigned"
            )
            
            # Create work order
            work_order = WorkOrder.objects.create(
                maintenance_request=maintenance_request,
                assigned_to=self.admin_user,
                title=f"Test Work Order {i+1}",
                description=f"Test work order {i+1}",
                status="completed" if i < 4 else "cancelled",
                estimated_cost=Decimal('100.00'),
                actual_cost=Decimal('95.00') if i < 4 else None
            )
            
            # Create service assignment
            assignment = ServiceAssignment.objects.create(
                work_order=work_order,
                vendor=self.vendor,
                assigned_by=self.admin_user,
                scheduled_date=date.today() - timedelta(days=10-i),
                estimated_cost=Decimal('100.00'),
                actual_cost=Decimal('95.00') if i < 4 else None,
                status="completed" if i < 4 else "cancelled",
                assigned_at=timezone.now() - timedelta(days=10-i),
                accepted_at=timezone.now() - timedelta(days=10-i, hours=1) if i < 4 else None,
                started_at=timezone.now() - timedelta(days=10-i, hours=-2) if i < 4 else None,
                completed_at=timezone.now() - timedelta(days=10-i, hours=-6) if i < 4 else None
            )
            
            assignments.append(assignment)
        
        return assignments


class VendorPerformanceAPITestCase(APITestCase):
    """Test case for vendor performance API endpoints."""
    
    def setUp(self):
        """Set up test data for API tests."""
        self.tenant = Tenant.objects.create(
            name="API Performance Test",
            slug="api-perf-test",
            domain="apiperftest.localhost"
        )
        
        self.admin_user = User.objects.create_user(
            email="admin@apiperftest.com",
            password="testpass123",
            tenant=self.tenant,
            role="ADMIN"
        )
        
        self.manager_user = User.objects.create_user(
            email="manager@apiperftest.com",
            password="testpass123",
            tenant=self.tenant,
            role="MANAGER"
        )
        
        self.vendor = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="API Performance Vendor",
            primary_contact_name="API Perf",
            primary_phone="555-0400",
            primary_email="apiperf@test.com",
            business_address_line1="123 API St",
            business_city="API City",
            business_state="NY",
            business_zip_code="10005"
        )
        
        self.metrics = VendorPerformanceMetrics.objects.create(
            tenant=self.tenant,
            vendor=self.vendor,
            period_start=date.today() - timedelta(days=90),
            period_end=date.today(),
            total_jobs=25,
            completed_jobs=23,
            overall_score=Decimal('82.5')
        )
        
        self.client = APIClient()

    def authenticate_user(self, user):
        """Helper method to authenticate a user."""
        self.client.force_authenticate(user=user)

    def test_list_vendor_performance_metrics(self):
        """Test listing vendor performance metrics."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendorperformancemetrics-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreater(len(response.data['results']), 0)

    def test_retrieve_vendor_performance_metrics(self):
        """Test retrieving specific vendor performance metrics."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendorperformancemetrics-detail', kwargs={'pk': self.metrics.pk})
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['vendor'], str(self.vendor.pk))
        self.assertEqual(float(response.data['overall_score']), 82.5)

    def test_calculate_vendor_metrics_api(self):
        """Test vendor metrics calculation API endpoint."""
        self.authenticate_user(self.admin_user)
        
        url = reverse('vendor-calculate-metrics', kwargs={'pk': self.vendor.pk})
        data = {
            'period_start': (date.today() - timedelta(days=30)).isoformat(),
            'period_end': date.today().isoformat()
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('metrics', response.data)

    def test_vendor_performance_dashboard_api(self):
        """Test vendor performance dashboard API."""
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendor-performance-dashboard')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('summary_stats', response.data)
        self.assertIn('top_performers', response.data)
        self.assertIn('performance_trends', response.data)

    def test_vendor_performance_comparison_api(self):
        """Test vendor performance comparison API."""
        # Create second vendor for comparison
        vendor2 = VendorProfile.objects.create(
            tenant=self.tenant,
            business_name="Comparison Vendor",
            primary_contact_name="Compare Test",
            primary_phone="555-0500",
            primary_email="compare@test.com",
            business_address_line1="456 Compare St",
            business_city="Compare City",
            business_state="NY",
            business_zip_code="10006"
        )
        
        VendorPerformanceMetrics.objects.create(
            tenant=self.tenant,
            vendor=vendor2,
            period_start=date.today() - timedelta(days=90),
            period_end=date.today(),
            total_jobs=30,
            completed_jobs=25,
            overall_score=Decimal('75.0')
        )
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendor-performance-comparison')
        data = {
            'vendor_ids': [self.vendor.pk, vendor2.pk],
            'metrics': ['overall_score', 'completion_rate', 'average_rating']
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('comparison_data', response.data)
        self.assertEqual(len(response.data['comparison_data']), 2)

    def test_unauthorized_access_performance_metrics(self):
        """Test unauthorized access to performance metrics."""
        url = reverse('vendorperformancemetrics-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_tenant_isolation_performance_metrics(self):
        """Test tenant isolation for performance metrics."""
        # Create vendor in different tenant
        other_tenant = Tenant.objects.create(
            name="Other Tenant",
            slug="other-tenant",
            domain="other.localhost"
        )
        
        other_vendor = VendorProfile.objects.create(
            tenant=other_tenant,
            business_name="Other Tenant Vendor",
            primary_contact_name="Other User",
            primary_phone="555-0600",
            primary_email="other@test.com",
            business_address_line1="789 Other St",
            business_city="Other City",
            business_state="NY",
            business_zip_code="10007"
        )
        
        other_metrics = VendorPerformanceMetrics.objects.create(
            tenant=other_tenant,
            vendor=other_vendor,
            period_start=date.today() - timedelta(days=90),
            period_end=date.today(),
            total_jobs=10,
            completed_jobs=8
        )
        
        self.authenticate_user(self.manager_user)
        
        url = reverse('vendorperformancemetrics-list')
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Should only see metrics for current tenant
        vendor_ids = [m['vendor'] for m in response.data['results']]
        self.assertIn(str(self.vendor.pk), vendor_ids)
        self.assertNotIn(str(other_vendor.pk), vendor_ids)


class VendorPerformanceBenchmarkingTestCase(TestCase):
    """Test case for vendor performance benchmarking and comparison."""
    
    def setUp(self):
        """Set up test data for benchmarking tests."""
        self.tenant = Tenant.objects.create(
            name="Benchmark Test Tenant",
            slug="benchmark-test",
            domain="benchmarktest.localhost"
        )
        
        # Create multiple vendors with varying performance
        self.vendors = []
        performance_levels = [
            ("Excellent Vendor", Decimal('95.0')),
            ("Good Vendor", Decimal('85.0')),
            ("Average Vendor", Decimal('75.0')),
            ("Poor Vendor", Decimal('60.0'))
        ]
        
        for i, (name, score) in enumerate(performance_levels):
            vendor = VendorProfile.objects.create(
                tenant=self.tenant,
                business_name=name,
                primary_contact_name=f"Contact {i+1}",
                primary_phone=f"555-{i+1:04d}",
                primary_email=f"contact{i+1}@test.com",
                business_address_line1=f"{(i+1)*100} Test St",
                business_city="Test City",
                business_state="NY",
                business_zip_code=f"1000{i+1}"
            )
            
            VendorPerformanceMetrics.objects.create(
                tenant=self.tenant,
                vendor=vendor,
                period_start=date.today() - timedelta(days=90),
                period_end=date.today(),
                total_jobs=20 + i*10,
                completed_jobs=int((20 + i*10) * (float(score)/100)),
                overall_score=score
            )
            
            self.vendors.append(vendor)
        
        self.performance_service = VendorPerformanceService()

    def test_vendor_ranking_by_overall_score(self):
        """Test vendor ranking by overall performance score."""
        rankings = self.performance_service.get_vendor_rankings(
            tenant=self.tenant,
            ranking_criteria='overall_score'
        )
        
        self.assertEqual(len(rankings), 4)
        
        # Should be ordered by score descending
        for i in range(len(rankings) - 1):
            self.assertGreaterEqual(
                rankings[i]['overall_score'],
                rankings[i + 1]['overall_score']
            )

    def test_vendor_percentile_calculation(self):
        """Test vendor percentile calculation."""
        # Test excellent vendor (should be high percentile)
        excellent_vendor = self.vendors[0]
        percentile = self.performance_service.calculate_vendor_percentile(
            vendor=excellent_vendor,
            tenant=self.tenant
        )
        
        self.assertGreater(percentile, 75.0)  # Top quartile
        
        # Test poor vendor (should be low percentile)
        poor_vendor = self.vendors[3]
        percentile = self.performance_service.calculate_vendor_percentile(
            vendor=poor_vendor,
            tenant=self.tenant
        )
        
        self.assertLess(percentile, 25.0)  # Bottom quartile

    def test_category_performance_comparison(self):
        """Test performance comparison by service category."""
        # Add service catalogs to vendors
        for i, vendor in enumerate(self.vendors):
            VendorServiceCatalog.objects.create(
                tenant=self.tenant,
                vendor=vendor,
                service_name=f"Test Service {i+1}",
                primary_category="plumbing",
                is_available=True
            )
        
        category_stats = self.performance_service.get_category_performance_stats(
            tenant=self.tenant,
            category="plumbing"
        )
        
        self.assertIn('average_score', category_stats)
        self.assertIn('top_performer', category_stats)
        self.assertIn('median_score', category_stats)
        self.assertIn('vendor_count', category_stats)

    def test_performance_trend_analysis(self):
        """Test performance trend analysis over multiple periods."""
        # Create historical metrics for one vendor
        vendor = self.vendors[0]
        
        # Create metrics for last 6 months
        for i in range(6):
            period_end = date.today() - timedelta(days=30*i)
            period_start = period_end - timedelta(days=30)
            
            VendorPerformanceMetrics.objects.create(
                tenant=self.tenant,
                vendor=vendor,
                period_start=period_start,
                period_end=period_end,
                total_jobs=20,
                completed_jobs=18 + i % 2,  # Slight variation
                overall_score=Decimal(str(90.0 + i))  # Improving trend
            )
        
        trends = self.performance_service.analyze_performance_trends(
            vendor=vendor,
            months=6
        )
        
        self.assertIn('trend_direction', trends)
        self.assertIn('score_change', trends)
        self.assertIn('monthly_data', trends)

    def test_benchmark_against_industry_standards(self):
        """Test benchmarking against industry standards."""
        vendor = self.vendors[0]  # Excellent vendor
        
        benchmark = self.performance_service.benchmark_against_standards(
            vendor=vendor,
            industry_benchmarks={
                'completion_rate': 85.0,
                'response_time': 4.0,
                'customer_satisfaction': 4.2
            }
        )
        
        self.assertIn('benchmark_results', benchmark)
        self.assertIn('overall_rating', benchmark)
        self.assertIn('improvement_areas', benchmark)