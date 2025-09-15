import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@/test/utils/render';
import { MetricCard } from './MetricCard';

// Mock icons to avoid rendering issues
vi.mock('@mui/icons-material', () => ({
  TrendingUp: () => <div data-testid="trending-up-icon" />,
  TrendingDown: () => <div data-testid="trending-down-icon" />,
  Dashboard: () => <div data-testid="dashboard-icon" />,
}));

describe('MetricCard Component', () => {
  const defaultProps = {
    title: 'Total Properties',
    value: '25',
    change: 12.5,
    color: 'primary' as const,
  };

  describe('Basic Rendering', () => {
    it('should render metric card with basic information', () => {
      render(<MetricCard {...defaultProps} />);

      expect(screen.getByText('Total Properties')).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument();
    });

    it('should display change percentage when provided', () => {
      render(<MetricCard {...defaultProps} change={12.5} />);

      expect(screen.getByText(/12.5%/)).toBeInTheDocument();
    });

    it('should handle string values correctly', () => {
      render(<MetricCard {...defaultProps} value="$125,000" />);

      expect(screen.getByText('$125,000')).toBeInTheDocument();
    });

    it('should handle numeric values correctly', () => {
      render(<MetricCard {...defaultProps} value={125000} />);

      expect(screen.getByText('125000')).toBeInTheDocument();
    });
  });

  describe('Change Indicators', () => {
    it('should show positive change with green color', () => {
      render(<MetricCard {...defaultProps} change={15.2} />);

      const changeElement = screen.getByText(/15.2%/);
      expect(changeElement).toBeInTheDocument();
      expect(changeElement.closest('div')).toHaveClass(/success/);
    });

    it('should show negative change with red color', () => {
      render(<MetricCard {...defaultProps} change={-8.3} />);

      const changeElement = screen.getByText(/-8.3%/);
      expect(changeElement).toBeInTheDocument();
      expect(changeElement.closest('div')).toHaveClass(/error/);
    });

    it('should show zero change with neutral color', () => {
      render(<MetricCard {...defaultProps} change={0} />);

      const changeElement = screen.getByText(/0%/);
      expect(changeElement).toBeInTheDocument();
      expect(changeElement.closest('div')).toHaveClass(/text-secondary/);
    });

    it('should show trending icons based on change direction', () => {
      const { rerender } = render(<MetricCard {...defaultProps} change={10} />);
      expect(screen.getByTestId('trending-up-icon')).toBeInTheDocument();

      rerender(<MetricCard {...defaultProps} change={-10} />);
      expect(screen.getByTestId('trending-down-icon')).toBeInTheDocument();
    });
  });

  describe('Color Variants', () => {
    it('should apply primary color variant', () => {
      render(<MetricCard {...defaultProps} color="primary" />);
      
      const card = screen.getByRole('article') || screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/primary/);
    });

    it('should apply success color variant', () => {
      render(<MetricCard {...defaultProps} color="success" />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/success/);
    });

    it('should apply error color variant', () => {
      render(<MetricCard {...defaultProps} color="error" />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/error/);
    });

    it('should apply info color variant', () => {
      render(<MetricCard {...defaultProps} color="info" />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/info/);
    });
  });

  describe('Loading State', () => {
    it('should show skeleton loader when loading', () => {
      render(<MetricCard {...defaultProps} loading={true} />);

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
      expect(screen.queryByText('Total Properties')).not.toBeInTheDocument();
    });

    it('should show content when not loading', () => {
      render(<MetricCard {...defaultProps} loading={false} />);

      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      expect(screen.getByText('Total Properties')).toBeInTheDocument();
    });
  });

  describe('Icons', () => {
    it('should render custom icon when provided', () => {
      const CustomIcon = () => <div data-testid="custom-icon" />;
      render(<MetricCard {...defaultProps} icon={<CustomIcon />} />);

      expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
    });

    it('should not render icon when none provided', () => {
      render(<MetricCard {...defaultProps} />);

      expect(screen.queryByTestId('dashboard-icon')).not.toBeInTheDocument();
      expect(screen.queryByTestId('custom-icon')).not.toBeInTheDocument();
    });
  });

  describe('Size Variants', () => {
    it('should render small size variant', () => {
      render(<MetricCard {...defaultProps} size="small" />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/small/);
    });

    it('should render medium size variant by default', () => {
      render(<MetricCard {...defaultProps} />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).not.toHaveClass(/small/);
      expect(card).not.toHaveClass(/large/);
    });

    it('should render large size variant', () => {
      render(<MetricCard {...defaultProps} size="large" />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/large/);
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<MetricCard {...defaultProps} />);

      const card = screen.getByRole('article') || screen.getByText('Total Properties').closest('[role]');
      expect(card).toHaveAttribute('role', 'article');
    });

    it('should have semantic structure', () => {
      render(<MetricCard {...defaultProps} />);

      // Title should be a heading
      expect(screen.getByRole('heading', { name: 'Total Properties' })).toBeInTheDocument();
    });

    it('should provide screen reader friendly content', () => {
      render(<MetricCard {...defaultProps} change={12.5} />);

      // Should have aria-label for change indicator
      const changeElement = screen.getByText(/12.5%/);
      expect(changeElement).toHaveAttribute('aria-label', expect.stringContaining('increase'));
    });
  });

  describe('Animation', () => {
    it('should animate when animate prop is true', () => {
      render(<MetricCard {...defaultProps} animate={true} />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).toHaveClass(/animate/);
    });

    it('should not animate by default', () => {
      render(<MetricCard {...defaultProps} />);
      
      const card = screen.getByText('Total Properties').closest('div');
      expect(card).not.toHaveClass(/animate/);
    });
  });

  describe('Target Indicators', () => {
    it('should show target progress when target is provided', () => {
      render(<MetricCard {...defaultProps} value="92" target={95} />);

      // Should show progress toward target
      expect(screen.getByText(/92/)).toBeInTheDocument();
      expect(screen.getByText(/95/)).toBeInTheDocument();
    });

    it('should calculate target percentage correctly', () => {
      render(<MetricCard {...defaultProps} value={90} target={100} />);

      // Should show 90% progress
      const progressElement = screen.getByRole('progressbar');
      expect(progressElement).toHaveAttribute('aria-valuenow', '90');
      expect(progressElement).toHaveAttribute('aria-valuemax', '100');
    });
  });

  describe('Prefix and Suffix', () => {
    it('should display prefix before value', () => {
      render(<MetricCard {...defaultProps} value="125,000" prefix="$" />);

      expect(screen.getByText('$125,000')).toBeInTheDocument();
    });

    it('should display suffix after value', () => {
      render(<MetricCard {...defaultProps} value="92.5" suffix="%" />);

      expect(screen.getByText('92.5%')).toBeInTheDocument();
    });

    it('should display both prefix and suffix', () => {
      render(<MetricCard {...defaultProps} value="1,250" prefix="$" suffix="/mo" />);

      expect(screen.getByText('$1,250/mo')).toBeInTheDocument();
    });
  });

  describe('Click Handling', () => {
    it('should handle click events when clickable', () => {
      const mockOnClick = vi.fn();
      render(<MetricCard {...defaultProps} onClick={mockOnClick} />);

      const card = screen.getByRole('button');
      fireEvent.click(card);

      expect(mockOnClick).toHaveBeenCalledTimes(1);
    });

    it('should not be clickable when no onClick provided', () => {
      render(<MetricCard {...defaultProps} />);

      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('should show pointer cursor when clickable', () => {
      const mockOnClick = vi.fn();
      render(<MetricCard {...defaultProps} onClick={mockOnClick} />);

      const card = screen.getByRole('button');
      expect(card).toHaveStyle('cursor: pointer');
    });
  });

  describe('Edge Cases', () => {
    it('should handle very large numbers', () => {
      render(<MetricCard {...defaultProps} value={9999999999} />);

      expect(screen.getByText('9999999999')).toBeInTheDocument();
    });

    it('should handle very small numbers', () => {
      render(<MetricCard {...defaultProps} value={0.001} />);

      expect(screen.getByText('0.001')).toBeInTheDocument();
    });

    it('should handle negative values', () => {
      render(<MetricCard {...defaultProps} value={-100} />);

      expect(screen.getByText('-100')).toBeInTheDocument();
    });

    it('should handle undefined change gracefully', () => {
      render(<MetricCard {...defaultProps} change={undefined} />);

      expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    });

    it('should handle empty string values', () => {
      render(<MetricCard {...defaultProps} value="" />);

      expect(screen.getByText('Total Properties')).toBeInTheDocument();
    });

    it('should handle null values', () => {
      render(<MetricCard {...defaultProps} value={null} />);

      expect(screen.getByText('Total Properties')).toBeInTheDocument();
    });
  });
});