#!/usr/bin/env python
"""
LeaseMax Integration Test Runner
Comprehensive test execution script with detailed reporting and coverage analysis.
"""

import os
import sys
import subprocess
import time
from datetime import datetime
import argparse
import django
from django.conf import settings
from django.test.utils import get_runner


def setup_django():
    """Setup Django environment for testing."""
    # Add current directory to Python path
    sys.path.insert(0, os.getcwd())
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'leasemax.leasemax.settings.testing')
    django.setup()


def run_integration_tests(test_suite=None, verbose=True, coverage=True):
    """Run integration tests with optional coverage reporting."""
    
    print("=" * 80)
    print("LeaseMax Integration Test Suite")
    print("=" * 80)
    print(f"Started at: {datetime.now().isoformat()}")
    print()
    
    # Setup test environment
    setup_django()
    
    # Determine which tests to run
    if test_suite:
        test_patterns = [f"tests.integration.{test_suite}"]
    else:
        test_patterns = [
            "tests.integration.test_api_integration",
            "tests.integration.test_workflow_integration", 
            "tests.integration.test_mobile_integration"
        ]
    
    # Build pytest command
    cmd = ["python", "-m", "pytest"]
    
    # Add test patterns
    cmd.extend(test_patterns)
    
    # Add pytest options
    cmd.extend([
        "-v" if verbose else "-q",
        "--tb=short",
        "--strict-markers",
        "--disable-warnings",
        "-p", "no:cacheprovider",
        "--maxfail=5"  # Stop after 5 failures
    ])
    
    # Add coverage reporting
    if coverage:
        cmd.extend([
            "--cov=apps",
            "--cov-report=html:tests/coverage/integration",
            "--cov-report=term-missing",
            "--cov-fail-under=80"
        ])
    
    # Add integration test markers
    cmd.extend(["-m", "integration"])
    
    print(f"Running command: {' '.join(cmd)}")
    print()
    
    # Execute tests
    start_time = time.time()
    result = subprocess.run(cmd, capture_output=False)
    end_time = time.time()
    
    # Print summary
    print()
    print("=" * 80)
    print("Test Execution Summary")
    print("=" * 80)
    print(f"Duration: {end_time - start_time:.2f} seconds")
    print(f"Exit Code: {result.returncode}")
    
    if result.returncode == 0:
        print("✅ All integration tests passed!")
    else:
        print("❌ Some integration tests failed.")
    
    if coverage:
        print("\n📊 Coverage report generated at: tests/coverage/integration/index.html")
    
    return result.returncode


def run_load_tests(users=50, spawn_rate=5, duration="5m", host="http://localhost:8000"):
    """Run load tests using Locust."""
    
    print("=" * 80)
    print("LeaseMax Load Test Suite")
    print("=" * 80)
    print(f"Started at: {datetime.now().isoformat()}")
    print(f"Target: {host}")
    print(f"Users: {users}")
    print(f"Spawn Rate: {spawn_rate}/second")
    print(f"Duration: {duration}")
    print()
    
    # Check if Locust is installed
    try:
        subprocess.run(["locust", "--version"], capture_output=True, check=True)
    except subprocess.CalledProcessError:
        print("❌ Locust is not installed. Install with: pip install locust")
        return 1
    
    # Build locust command
    cmd = [
        "locust",
        "-f", "tests/load/locustfile.py",
        "--users", str(users),
        "--spawn-rate", str(spawn_rate),
        "--run-time", duration,
        "--host", host,
        "--html", f"tests/load/results/load_test_report_{int(time.time())}.html",
        "--csv", f"tests/load/results/load_test_data_{int(time.time())}",
        "--headless"  # Run without web UI
    ]
    
    print(f"Running command: {' '.join(cmd)}")
    print()
    
    # Create results directory
    os.makedirs("tests/load/results", exist_ok=True)
    
    # Execute load tests
    start_time = time.time()
    result = subprocess.run(cmd, capture_output=False)
    end_time = time.time()
    
    # Print summary
    print()
    print("=" * 80)
    print("Load Test Summary")
    print("=" * 80)
    print(f"Duration: {end_time - start_time:.2f} seconds")
    print(f"Exit Code: {result.returncode}")
    
    if result.returncode == 0:
        print("✅ Load test completed successfully!")
    else:
        print("❌ Load test encountered issues.")
    
    print("\n📊 Load test results saved in: tests/load/results/")
    
    return result.returncode


def run_security_tests():
    """Run security-focused integration tests."""
    
    print("=" * 80)
    print("LeaseMax Security Test Suite")
    print("=" * 80)
    print(f"Started at: {datetime.now().isoformat()}")
    print()
    
    setup_django()
    
    # Run security-specific tests
    cmd = [
        "python", "-m", "pytest",
        "tests.integration.test_api_integration::SecurityIntegrationTestCase",
        "-v",
        "--tb=short",
        "--maxfail=3"
    ]
    
    print(f"Running command: {' '.join(cmd)}")
    print()
    
    start_time = time.time()
    result = subprocess.run(cmd, capture_output=False)
    end_time = time.time()
    
    print()
    print("=" * 80)
    print("Security Test Summary")
    print("=" * 80)
    print(f"Duration: {end_time - start_time:.2f} seconds")
    print(f"Exit Code: {result.returncode}")
    
    if result.returncode == 0:
        print("✅ All security tests passed!")
    else:
        print("❌ Some security tests failed.")
    
    return result.returncode


def run_mobile_tests():
    """Run mobile-specific integration tests."""
    
    print("=" * 80)
    print("LeaseMax Mobile API Test Suite")
    print("=" * 80)
    print(f"Started at: {datetime.now().isoformat()}")
    print()
    
    setup_django()
    
    cmd = [
        "python", "-m", "pytest",
        "tests.integration.test_mobile_integration",
        "-v",
        "--tb=short",
        "--cov=apps.fieldservice",
        "--cov-report=html:tests/coverage/mobile",
        "--cov-report=term-missing"
    ]
    
    print(f"Running command: {' '.join(cmd)}")
    print()
    
    start_time = time.time()
    result = subprocess.run(cmd, capture_output=False)
    end_time = time.time()
    
    print()
    print("=" * 80)
    print("Mobile Test Summary")
    print("=" * 80)
    print(f"Duration: {end_time - start_time:.2f} seconds")
    print(f"Exit Code: {result.returncode}")
    
    if result.returncode == 0:
        print("✅ All mobile tests passed!")
        print("📱 Mobile API integration verified!")
    else:
        print("❌ Some mobile tests failed.")
    
    print("\n📊 Mobile coverage report: tests/coverage/mobile/index.html")
    
    return result.returncode


def run_workflow_tests():
    """Run workflow integration tests."""
    
    print("=" * 80)
    print("LeaseMax Workflow Integration Test Suite")
    print("=" * 80)
    print(f"Started at: {datetime.now().isoformat()}")
    print()
    
    setup_django()
    
    cmd = [
        "python", "-m", "pytest",
        "tests.integration.test_workflow_integration",
        "-v",
        "--tb=long",  # More detailed tracebacks for workflow tests
        "--maxfail=10"  # Allow more failures since workflows are complex
    ]
    
    print(f"Running command: {' '.join(cmd)}")
    print()
    
    start_time = time.time()
    result = subprocess.run(cmd, capture_output=False)
    end_time = time.time()
    
    print()
    print("=" * 80)
    print("Workflow Test Summary")  
    print("=" * 80)
    print(f"Duration: {end_time - start_time:.2f} seconds")
    print(f"Exit Code: {result.returncode}")
    
    if result.returncode == 0:
        print("✅ All workflow tests passed!")
        print("🔄 End-to-end workflows verified!")
    else:
        print("❌ Some workflow tests failed.")
    
    return result.returncode


def create_test_reports():
    """Generate comprehensive test reports."""
    
    print("=" * 80)
    print("Generating Test Reports")
    print("=" * 80)
    
    # Create reports directory
    os.makedirs("tests/reports", exist_ok=True)
    
    # Generate combined coverage report
    cmd = [
        "python", "-m", "pytest",
        "tests/integration/",
        "--cov=apps",
        "--cov-report=html:tests/reports/coverage",
        "--cov-report=xml:tests/reports/coverage.xml",
        "--cov-report=json:tests/reports/coverage.json",
        "--junit-xml=tests/reports/junit.xml",
        "--quiet"
    ]
    
    print("Generating coverage reports...")
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    if result.returncode == 0:
        print("✅ Test reports generated successfully!")
        print("📊 HTML Coverage Report: tests/reports/coverage/index.html")
        print("📄 XML Coverage Report: tests/reports/coverage.xml")
        print("📄 JUnit XML Report: tests/reports/junit.xml")
    else:
        print("❌ Failed to generate test reports.")
        print(result.stderr)
    
    return result.returncode


def main():
    """Main test runner function."""
    parser = argparse.ArgumentParser(description="LeaseMax Integration Test Runner")
    
    parser.add_argument(
        "test_type",
        choices=["integration", "workflow", "mobile", "security", "load", "reports", "all"],
        help="Type of tests to run"
    )
    
    parser.add_argument("--verbose", "-v", action="store_true", help="Verbose output")
    parser.add_argument("--no-coverage", action="store_true", help="Skip coverage reporting")
    parser.add_argument("--suite", "-s", help="Specific test suite to run")
    
    # Load test specific options
    parser.add_argument("--users", "-u", type=int, default=50, help="Number of concurrent users for load test")
    parser.add_argument("--spawn-rate", "-r", type=int, default=5, help="Users spawned per second")
    parser.add_argument("--duration", "-d", default="5m", help="Load test duration")
    parser.add_argument("--host", default="http://localhost:8000", help="Target host for load testing")
    
    args = parser.parse_args()
    
    # Create necessary directories
    os.makedirs("tests/coverage", exist_ok=True)
    os.makedirs("tests/reports", exist_ok=True)
    
    exit_code = 0
    
    if args.test_type == "integration":
        exit_code = run_integration_tests(
            test_suite=args.suite,
            verbose=args.verbose,
            coverage=not args.no_coverage
        )
    
    elif args.test_type == "workflow":
        exit_code = run_workflow_tests()
    
    elif args.test_type == "mobile":
        exit_code = run_mobile_tests()
    
    elif args.test_type == "security":
        exit_code = run_security_tests()
    
    elif args.test_type == "load":
        exit_code = run_load_tests(
            users=args.users,
            spawn_rate=args.spawn_rate,
            duration=args.duration,
            host=args.host
        )
    
    elif args.test_type == "reports":
        exit_code = create_test_reports()
    
    elif args.test_type == "all":
        print("Running complete LeaseMax test suite...")
        print()
        
        # Run all test types
        results = []
        
        results.append(("Integration Tests", run_integration_tests(coverage=not args.no_coverage)))
        results.append(("Workflow Tests", run_workflow_tests()))
        results.append(("Mobile Tests", run_mobile_tests()))
        results.append(("Security Tests", run_security_tests()))
        results.append(("Test Reports", create_test_reports()))
        
        # Print final summary
        print()
        print("=" * 80)
        print("COMPLETE TEST SUITE SUMMARY")
        print("=" * 80)
        
        all_passed = True
        for test_name, result_code in results:
            status = "✅ PASSED" if result_code == 0 else "❌ FAILED"
            print(f"{test_name}: {status}")
            if result_code != 0:
                all_passed = False
        
        print()
        if all_passed:
            print("🎉 ALL TESTS PASSED! LeaseMax is ready for deployment.")
            exit_code = 0
        else:
            print("⚠️  Some tests failed. Review the results above.")
            exit_code = 1
    
    sys.exit(exit_code)


if __name__ == "__main__":
    main()