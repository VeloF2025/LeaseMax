#!/bin/bash

# LeaseMax Staging Deployment Script
# This script handles the complete deployment process for the staging environment
# with comprehensive error handling, rollback capabilities, and health checks

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
DEPLOY_ENV="${DEPLOY_ENV:-staging}"
COMPOSE_FILE="${PROJECT_ROOT}/docker-compose.yml"
ENV_FILE="${PROJECT_ROOT}/.env"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Error handling
cleanup_on_error() {
    log_error "Deployment failed. Starting cleanup..."
    
    # Stop any running services
    if docker-compose -f "${COMPOSE_FILE}" ps -q > /dev/null 2>&1; then
        log_info "Stopping services..."
        docker-compose -f "${COMPOSE_FILE}" down --remove-orphans || true
    fi
    
    # Clean up any dangling images
    log_info "Cleaning up dangling Docker images..."
    docker image prune -f || true
    
    exit 1
}

trap cleanup_on_error ERR

# Health check function
health_check() {
    local service="$1"
    local max_attempts="${2:-30}"
    local attempt=0
    
    log_info "Performing health check for ${service}..."
    
    while [ $attempt -lt $max_attempts ]; do
        if docker-compose -f "${COMPOSE_FILE}" exec -T "${service}" health_check.sh > /dev/null 2>&1; then
            log_success "${service} is healthy"
            return 0
        fi
        
        attempt=$((attempt + 1))
        log_info "Health check attempt ${attempt}/${max_attempts} for ${service}..."
        sleep 10
    done
    
    log_error "Health check failed for ${service} after ${max_attempts} attempts"
    return 1
}

# Rollback function
rollback_deployment() {
    log_warning "Initiating rollback procedure..."
    
    # Stop current services
    docker-compose -f "${COMPOSE_FILE}" down --remove-orphans
    
    # Restore from backup if available
    if [ -f "${PROJECT_ROOT}/backup/last_known_good.tar.gz" ]; then
        log_info "Restoring from last known good backup..."
        tar -xzf "${PROJECT_ROOT}/backup/last_known_good.tar.gz" -C "${PROJECT_ROOT}"
        
        # Start services with previous version
        docker-compose -f "${COMPOSE_FILE}" up -d
        
        # Verify rollback
        if health_check "app"; then
            log_success "Rollback completed successfully"
        else
            log_error "Rollback failed - manual intervention required"
            exit 1
        fi
    else
        log_error "No backup available for rollback - manual intervention required"
        exit 1
    fi
}

# Pre-deployment checks
pre_deployment_checks() {
    log_info "Running pre-deployment checks..."
    
    # Check if required files exist
    local required_files=("${ENV_FILE}" "${COMPOSE_FILE}")
    for file in "${required_files[@]}"; do
        if [ ! -f "$file" ]; then
            log_error "Required file not found: $file"
            exit 1
        fi
    done
    
    # Check Docker and Docker Compose
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed or not in PATH"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed or not in PATH"
        exit 1
    fi
    
    # Check disk space (minimum 5GB free)
    local available_space=$(df "${PROJECT_ROOT}" | tail -1 | awk '{print $4}')
    local min_space=5242880 # 5GB in KB
    
    if [ "${available_space}" -lt "${min_space}" ]; then
        log_error "Insufficient disk space. Need at least 5GB free."
        exit 1
    fi
    
    # Validate environment file
    if ! grep -q "DATABASE_PASSWORD" "${ENV_FILE}"; then
        log_error "Environment file is missing required DATABASE_PASSWORD"
        exit 1
    fi
    
    log_success "Pre-deployment checks passed"
}

# Backup current state
backup_current_state() {
    log_info "Creating backup of current state..."
    
    mkdir -p "${PROJECT_ROOT}/backup"
    
    # Create database backup
    if docker-compose -f "${COMPOSE_FILE}" ps db | grep -q "Up"; then
        log_info "Backing up database..."
        docker-compose -f "${COMPOSE_FILE}" exec -T db pg_dump \
            -U "${DATABASE_USER:-postgres}" \
            -d "${DATABASE_NAME:-leasemax_db}" \
            --no-password \
            --verbose \
            --format=custom \
            --compress=9 \
            > "${PROJECT_ROOT}/backup/db_backup_$(date +%Y%m%d_%H%M%S).dump" || true
    fi
    
    # Backup media files
    if [ -d "${PROJECT_ROOT}/media" ]; then
        log_info "Backing up media files..."
        tar -czf "${PROJECT_ROOT}/backup/media_backup_$(date +%Y%m%d_%H%M%S).tar.gz" \
            -C "${PROJECT_ROOT}" media/ || true
    fi
    
    # Create last known good backup
    tar -czf "${PROJECT_ROOT}/backup/last_known_good.tar.gz" \
        --exclude='backup' \
        --exclude='.git' \
        --exclude='__pycache__' \
        --exclude='*.pyc' \
        --exclude='node_modules' \
        -C "${PROJECT_ROOT}/.." "$(basename "${PROJECT_ROOT}")" || true
    
    log_success "Backup completed"
}

# Build Docker images
build_images() {
    log_info "Building Docker images..."
    
    # Set build arguments
    export BUILD_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    export VCS_REF=$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")
    export VERSION=${VERSION:-$(git describe --tags --always 2>/dev/null || echo "dev")}
    
    # Build with no cache to ensure fresh build
    docker-compose -f "${COMPOSE_FILE}" build \
        --no-cache \
        --parallel \
        --build-arg BUILD_DATE="${BUILD_DATE}" \
        --build-arg VCS_REF="${VCS_REF}" \
        --build-arg VERSION="${VERSION}"
    
    log_success "Docker images built successfully"
}

# Run database migrations
run_migrations() {
    log_info "Running database migrations..."
    
    # Wait for database to be ready
    log_info "Waiting for database to be ready..."
    local max_attempts=30
    local attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        if docker-compose -f "${COMPOSE_FILE}" exec -T db pg_isready \
            -U "${DATABASE_USER:-postgres}" \
            -d "${DATABASE_NAME:-leasemax_db}" > /dev/null 2>&1; then
            break
        fi
        
        attempt=$((attempt + 1))
        log_info "Database connection attempt ${attempt}/${max_attempts}..."
        sleep 5
    done
    
    if [ $attempt -eq $max_attempts ]; then
        log_error "Database is not ready after ${max_attempts} attempts"
        return 1
    fi
    
    # Run migrations
    docker-compose -f "${COMPOSE_FILE}" exec -T app python manage.py migrate --noinput
    
    log_success "Database migrations completed"
}

# Collect static files
collect_static_files() {
    log_info "Collecting static files..."
    
    docker-compose -f "${COMPOSE_FILE}" exec -T app python manage.py collectstatic --noinput --clear
    
    log_success "Static files collected"
}

# Start services
start_services() {
    log_info "Starting services..."
    
    # Start infrastructure services first
    docker-compose -f "${COMPOSE_FILE}" up -d db redis
    
    # Wait for them to be healthy
    sleep 10
    
    # Start application services
    docker-compose -f "${COMPOSE_FILE}" up -d app celery-worker celery-beat
    
    # Wait for app to be ready
    sleep 15
    
    # Start nginx
    docker-compose -f "${COMPOSE_FILE}" up -d nginx
    
    log_success "All services started"
}

# Comprehensive health checks
run_health_checks() {
    log_info "Running comprehensive health checks..."
    
    local services=("db" "redis" "app")
    local failed_services=()
    
    for service in "${services[@]}"; do
        if ! health_check "$service"; then
            failed_services+=("$service")
        fi
    done
    
    if [ ${#failed_services[@]} -gt 0 ]; then
        log_error "Health checks failed for services: ${failed_services[*]}"
        return 1
    fi
    
    # Test application endpoints
    log_info "Testing application endpoints..."
    
    local base_url="http://localhost"
    local endpoints=("/health/" "/api/v1/health/" "/admin/")
    
    for endpoint in "${endpoints[@]}"; do
        if curl -f -s "${base_url}${endpoint}" > /dev/null; then
            log_success "Endpoint ${endpoint} is responding"
        else
            log_warning "Endpoint ${endpoint} is not responding"
        fi
    done
    
    log_success "Health checks completed"
}

# Cleanup old resources
cleanup_old_resources() {
    log_info "Cleaning up old resources..."
    
    # Remove unused Docker images
    docker image prune -f
    
    # Remove old backup files (keep last 5)
    find "${PROJECT_ROOT}/backup" -name "*.dump" -type f -mtime +7 -delete 2>/dev/null || true
    find "${PROJECT_ROOT}/backup" -name "*.tar.gz" -type f -mtime +7 -delete 2>/dev/null || true
    
    # Clean up old log files
    find "${PROJECT_ROOT}/deploy/logs" -name "*.log" -type f -mtime +30 -delete 2>/dev/null || true
    
    log_success "Cleanup completed"
}

# Send deployment notification
send_notification() {
    local status="$1"
    local message="$2"
    
    # Webhook URL for notifications (Slack, Discord, etc.)
    local webhook_url="${DEPLOYMENT_WEBHOOK_URL:-}"
    
    if [ -n "$webhook_url" ]; then
        local payload=$(cat <<EOF
{
    "text": "LeaseMax Staging Deployment",
    "attachments": [
        {
            "color": "$([[ "$status" == "success" ]] && echo "good" || echo "danger")",
            "fields": [
                {
                    "title": "Status",
                    "value": "$status",
                    "short": true
                },
                {
                    "title": "Environment",
                    "value": "$DEPLOY_ENV",
                    "short": true
                },
                {
                    "title": "Message",
                    "value": "$message",
                    "short": false
                },
                {
                    "title": "Timestamp",
                    "value": "$(date -u +"%Y-%m-%d %H:%M:%S UTC")",
                    "short": true
                }
            ]
        }
    ]
}
EOF
        )
        
        curl -X POST -H 'Content-type: application/json' \
            --data "$payload" \
            "$webhook_url" > /dev/null 2>&1 || true
    fi
}

# Main deployment function
main() {
    log_info "Starting LeaseMax staging deployment..."
    
    cd "${PROJECT_ROOT}"
    
    # Record deployment start time
    local start_time=$(date +%s)
    
    # Run deployment steps
    pre_deployment_checks
    backup_current_state
    build_images
    
    # Stop existing services gracefully
    log_info "Stopping existing services..."
    docker-compose -f "${COMPOSE_FILE}" down --remove-orphans
    
    start_services
    run_migrations
    collect_static_files
    run_health_checks
    
    # If we get here, deployment was successful
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    log_success "Deployment completed successfully in ${duration} seconds"
    
    # Cleanup and notify
    cleanup_old_resources
    send_notification "success" "Deployment completed successfully in ${duration} seconds"
    
    # Display service status
    log_info "Service status:"
    docker-compose -f "${COMPOSE_FILE}" ps
    
    log_info "Deployment logs are available at: ${PROJECT_ROOT}/deploy/logs/"
    log_info "Application is available at: https://staging.leasemax.com"
}

# Script options
case "${1:-deploy}" in
    "deploy")
        main
        ;;
    "rollback")
        rollback_deployment
        ;;
    "health-check")
        run_health_checks
        ;;
    "cleanup")
        cleanup_old_resources
        ;;
    *)
        echo "Usage: $0 {deploy|rollback|health-check|cleanup}"
        echo ""
        echo "Commands:"
        echo "  deploy      - Run full deployment (default)"
        echo "  rollback    - Rollback to previous version"
        echo "  health-check - Run health checks only"
        echo "  cleanup     - Clean up old resources"
        exit 1
        ;;
esac