# Multi-stage build for optimized production image
ARG PYTHON_VERSION=3.12
ARG BUILD_DATE
ARG VCS_REF
ARG VERSION

# Build stage
FROM python:${PYTHON_VERSION}-slim as builder

# Build arguments
ARG BUILD_DATE
ARG VCS_REF
ARG VERSION

# Labels for better maintainability
LABEL maintainer="LeaseMax Development Team" \
      org.opencontainers.image.created=$BUILD_DATE \
      org.opencontainers.image.url="https://github.com/leasemax/leasemax" \
      org.opencontainers.image.source="https://github.com/leasemax/leasemax" \
      org.opencontainers.image.version=$VERSION \
      org.opencontainers.image.revision=$VCS_REF \
      org.opencontainers.image.vendor="LeaseMax" \
      org.opencontainers.image.title="LeaseMax Application" \
      org.opencontainers.image.description="Multi-tenant real estate management system"

# Install system dependencies for building Python packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    libssl-dev \
    libffi-dev \
    libjpeg-dev \
    libpng-dev \
    zlib1g-dev \
    libgdal-dev \
    gdal-bin \
    libproj-dev \
    libgeos-dev \
    pkg-config \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_DEFAULT_TIMEOUT=100

# Create virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install Python dependencies
COPY requirements-prod.txt /tmp/requirements-prod.txt
RUN pip install --upgrade pip setuptools wheel && \
    pip install --no-cache-dir -r /tmp/requirements-prod.txt

# Production stage
FROM python:${PYTHON_VERSION}-slim as production

# Build arguments
ARG BUILD_DATE
ARG VCS_REF
ARG VERSION

# Labels
LABEL maintainer="LeaseMax Development Team" \
      org.opencontainers.image.created=$BUILD_DATE \
      org.opencontainers.image.version=$VERSION \
      org.opencontainers.image.revision=$VCS_REF

# Install runtime dependencies only
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    libjpeg62-turbo \
    libpng16-16 \
    libgdal32 \
    libproj25 \
    libgeos-c1v5 \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get autoremove -y \
    && apt-get clean

# Create non-root user for security
RUN groupadd -r leasemax && useradd --no-log-init -r -g leasemax leasemax

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH" \
    DJANGO_SETTINGS_MODULE=leasemax.settings.production \
    PYTHONPATH=/app

# Copy virtual environment from builder stage
COPY --from=builder /opt/venv /opt/venv

# Create application directory structure
RUN mkdir -p /app/staticfiles /app/media /app/logs && \
    chown -R leasemax:leasemax /app

# Set working directory
WORKDIR /app

# Copy application code
COPY --chown=leasemax:leasemax . /app/

# Create .dockerignore exclusions are properly handled
RUN if [ -f /app/.env ]; then rm /app/.env; fi && \
    if [ -d /app/.git ]; then rm -rf /app/.git; fi && \
    if [ -d /app/.pytest_cache ]; then rm -rf /app/.pytest_cache; fi && \
    if [ -d /app/node_modules ]; then rm -rf /app/node_modules; fi

# Make scripts executable
RUN find /app -name "*.sh" -type f -exec chmod +x {} \;

# Create health check script
RUN echo '#!/bin/bash\npython manage.py check --deploy --fail-level WARNING' > /app/health_check.sh && \
    chmod +x /app/health_check.sh

# Switch to non-root user
USER leasemax

# Collect static files (will be overridden by volume in production)
RUN python manage.py collectstatic --noinput --clear || true

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python manage.py check --deploy --fail-level WARNING || exit 1

# Default command
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "4", "--worker-class", "gevent", "--worker-connections", "1000", "--max-requests", "1000", "--max-requests-jitter", "100", "--timeout", "30", "--keep-alive", "5", "--preload", "leasemax.wsgi:application"]

# Development stage (for local development with hot reload)
FROM production as development

# Switch back to root to install development dependencies
USER root

# Install development dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    vim \
    && rm -rf /var/lib/apt/lists/*

# Install development Python packages
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# Switch back to app user
USER leasemax

# Override settings for development
ENV DJANGO_SETTINGS_MODULE=leasemax.settings.development

# Development command
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]