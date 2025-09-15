// Web Vitals monitoring and performance tracking
import { getCLS, getFID, getFCP, getLCP, getTTFB, Metric } from 'web-vitals';

export interface PerformanceMetrics {
  cls?: number;
  fid?: number;
  fcp?: number;
  lcp?: number;
  ttfb?: number;
}

export interface PerformanceConfig {
  enableConsoleReporting?: boolean;
  enableAnalyticsReporting?: boolean;
  apiEndpoint?: string;
  sampleRate?: number; // 0-1, percentage of sessions to monitor
}

class WebVitalsTracker {
  private metrics: PerformanceMetrics = {};
  private config: PerformanceConfig;
  
  constructor(config: PerformanceConfig = {}) {
    this.config = {
      enableConsoleReporting: process.env.NODE_ENV === 'development',
      enableAnalyticsReporting: true,
      sampleRate: 1.0, // Monitor 100% in dev, adjust for production
      ...config
    };
  }

  private shouldTrack(): boolean {
    return Math.random() <= (this.config.sampleRate || 1.0);
  }

  private sendToAnalytics = (metric: Metric) => {
    if (!this.shouldTrack()) return;

    // Store metric
    this.metrics[metric.name.toLowerCase() as keyof PerformanceMetrics] = metric.value;

    // Console reporting for development
    if (this.config.enableConsoleReporting) {
      const rating = this.getRating(metric.name, metric.value);
      console.group(`🔍 Web Vitals - ${metric.name}`);
      console.log(`Value: ${metric.value.toFixed(2)}ms`);
      console.log(`Rating: ${rating}`);
      console.log(`ID: ${metric.id}`);
      console.log(`Delta: ${metric.delta}`);
      console.groupEnd();
    }

    // Send to analytics endpoint
    if (this.config.enableAnalyticsReporting && this.config.apiEndpoint) {
      this.reportToAPI(metric);
    }

    // Send to Google Analytics if available
    if (typeof gtag !== 'undefined') {
      gtag('event', metric.name, {
        event_category: 'Web Vitals',
        value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
        event_label: metric.id,
        non_interaction: true,
      });
    }
  };

  private async reportToAPI(metric: Metric) {
    try {
      await fetch(this.config.apiEndpoint!, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: metric.name,
          value: metric.value,
          rating: this.getRating(metric.name, metric.value),
          id: metric.id,
          delta: metric.delta,
          timestamp: Date.now(),
          url: window.location.href,
          userAgent: navigator.userAgent,
          connectionType: (navigator as any).connection?.effectiveType || 'unknown',
        }),
      });
    } catch (error) {
      console.error('Failed to send Web Vitals to API:', error);
    }
  }

  private getRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
    const thresholds = {
      FCP: { good: 1800, poor: 3000 },
      LCP: { good: 2500, poor: 4000 },
      FID: { good: 100, poor: 300 },
      CLS: { good: 0.1, poor: 0.25 },
      TTFB: { good: 800, poor: 1800 },
    };

    const threshold = thresholds[name as keyof typeof thresholds];
    if (!threshold) return 'good';

    if (value <= threshold.good) return 'good';
    if (value <= threshold.poor) return 'needs-improvement';
    return 'poor';
  }

  public startTracking() {
    // Track Core Web Vitals
    getCLS(this.sendToAnalytics);
    getFID(this.sendToAnalytics);
    getFCP(this.sendToAnalytics);
    getLCP(this.sendToAnalytics);
    getTTFB(this.sendToAnalytics);
  }

  public getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  public trackCustomMetric(name: string, value: number, unit: string = 'ms') {
    if (!this.shouldTrack()) return;

    const customMetric = {
      name,
      value,
      unit,
      timestamp: Date.now(),
      url: window.location.href,
    };

    if (this.config.enableConsoleReporting) {
      console.log(`📊 Custom Metric - ${name}: ${value}${unit}`);
    }

    if (this.config.enableAnalyticsReporting && this.config.apiEndpoint) {
      fetch(this.config.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customMetric),
      }).catch(error => console.error('Failed to send custom metric:', error));
    }
  }

  public measureNavigation() {
    if (!performance.navigation) return;

    const navigationTiming = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    
    if (navigationTiming) {
      const metrics = {
        'DNS Lookup': navigationTiming.domainLookupEnd - navigationTiming.domainLookupStart,
        'TCP Connection': navigationTiming.connectEnd - navigationTiming.connectStart,
        'Request Time': navigationTiming.responseStart - navigationTiming.requestStart,
        'Response Time': navigationTiming.responseEnd - navigationTiming.responseStart,
        'DOM Processing': navigationTiming.domComplete - navigationTiming.domLoading,
        'Load Complete': navigationTiming.loadEventEnd - navigationTiming.loadEventStart,
      };

      Object.entries(metrics).forEach(([name, value]) => {
        if (value > 0) {
          this.trackCustomMetric(name, value);
        }
      });
    }
  }

  public measureResourcePerformance() {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    
    const resourceMetrics = resources.reduce((acc, resource) => {
      const type = this.getResourceType(resource.name);
      if (!acc[type]) acc[type] = { count: 0, totalDuration: 0, totalSize: 0 };
      
      acc[type].count++;
      acc[type].totalDuration += resource.duration;
      acc[type].totalSize += resource.transferSize || 0;
      
      return acc;
    }, {} as Record<string, { count: number; totalDuration: number; totalSize: number }>);

    Object.entries(resourceMetrics).forEach(([type, metrics]) => {
      this.trackCustomMetric(`${type} Count`, metrics.count, 'items');
      this.trackCustomMetric(`${type} Avg Duration`, metrics.totalDuration / metrics.count, 'ms');
      this.trackCustomMetric(`${type} Total Size`, metrics.totalSize, 'bytes');
    });
  }

  private getResourceType(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(extension || '')) return 'Images';
    if (['css'].includes(extension || '')) return 'Stylesheets';
    if (['js'].includes(extension || '')) return 'Scripts';
    if (['woff', 'woff2', 'ttf', 'otf'].includes(extension || '')) return 'Fonts';
    return 'Other';
  }
}

// Create singleton instance
export const webVitalsTracker = new WebVitalsTracker({
  enableConsoleReporting: process.env.NODE_ENV === 'development',
  sampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0, // 10% sampling in production
});

// Convenience function to start tracking
export const initializeWebVitals = (config?: PerformanceConfig) => {
  const tracker = new WebVitalsTracker(config);
  
  // Start tracking immediately
  tracker.startTracking();
  
  // Measure navigation timing when page loads
  if (document.readyState === 'complete') {
    tracker.measureNavigation();
    tracker.measureResourcePerformance();
  } else {
    window.addEventListener('load', () => {
      // Small delay to ensure all resources are captured
      setTimeout(() => {
        tracker.measureNavigation();
        tracker.measureResourcePerformance();
      }, 100);
    });
  }
  
  return tracker;
};

// React component for performance monitoring
export { default as PerformanceMonitor } from './PerformanceMonitor';

export default webVitalsTracker;