import { waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Helper to wait for async operations to complete
export const waitForAsync = () => waitFor(() => {}, { timeout: 1000 });

// Helper to create user event instance
export const createUser = () => userEvent.setup();

// Helper to fill form fields
export const fillForm = async (user: ReturnType<typeof userEvent.setup>, fields: Record<string, string>) => {
  for (const [testId, value] of Object.entries(fields)) {
    const field = document.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement;
    if (field) {
      await user.clear(field);
      await user.type(field, value);
    }
  }
};

// Helper to wait for loading to finish
export const waitForLoadingToFinish = async (container?: HTMLElement) => {
  const loadingElement = container?.querySelector('[data-testid="loading-spinner"]') || 
                        document.querySelector('[data-testid="loading-spinner"]');
  
  if (loadingElement) {
    await waitFor(() => {
      expect(loadingElement).not.toBeInTheDocument();
    }, { timeout: 5000 });
  }
};

// Helper to simulate API delays
export const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper to mock console methods
export const mockConsole = () => {
  const originalConsole = { ...console };
  
  beforeEach(() => {
    console.error = vi.fn();
    console.warn = vi.fn();
    console.log = vi.fn();
  });
  
  afterEach(() => {
    Object.assign(console, originalConsole);
  });
};

// Helper to create mock intersection observer entries
export const createMockIntersectionObserverEntry = (isIntersecting: boolean) => ({
  isIntersecting,
  intersectionRatio: isIntersecting ? 1 : 0,
  boundingClientRect: {} as DOMRectReadOnly,
  intersectionRect: {} as DOMRectReadOnly,
  rootBounds: {} as DOMRectReadOnly,
  target: {} as Element,
  time: Date.now(),
});

// Helper to mock window.location
export const mockLocation = (href: string) => {
  delete (window as any).location;
  window.location = new URL(href) as any;
};

// Helper to assert form validation errors
export const expectValidationError = async (testId: string, expectedError: string) => {
  await waitFor(() => {
    const errorElement = document.querySelector(`[data-testid="${testId}-error"]`);
    expect(errorElement).toBeInTheDocument();
    expect(errorElement).toHaveTextContent(expectedError);
  });
};

// Helper to assert success messages
export const expectSuccessMessage = async (message: string) => {
  await waitFor(() => {
    const successElement = document.querySelector('[role="alert"]');
    expect(successElement).toBeInTheDocument();
    expect(successElement).toHaveTextContent(message);
  });
};

// Helper to simulate file drop
export const simulateFileDrop = async (user: ReturnType<typeof userEvent.setup>, dropzone: HTMLElement, files: File[]) => {
  const dataTransfer = new DataTransfer();
  files.forEach(file => dataTransfer.items.add(file));
  
  await user.trigger(dropzone, 'dragenter', { dataTransfer });
  await user.trigger(dropzone, 'dragover', { dataTransfer });
  await user.trigger(dropzone, 'drop', { dataTransfer });
};

// Helper to test accessibility
export const testAccessibility = (element: HTMLElement) => {
  // Check for ARIA attributes
  expect(element).toHaveAttribute('role');
  
  // Check for keyboard navigation
  expect(element.tabIndex).toBeGreaterThanOrEqual(0);
  
  // Check for proper labeling
  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
    expect(element).toHaveAccessibleName();
  }
};