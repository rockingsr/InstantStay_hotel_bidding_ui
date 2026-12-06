import { vi } from 'vitest';
import { configure } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// Cap rendering time to catch accidental async renders
configure({ testIdAttribute: 'data-testid', throwSuggestions: true });

// Mock Capacitor for tests
global.Capacitor = {
  isNativePlatform: () => false,
  getPlatform: () => 'web' as const,
} as any;

// Mock service worker registration
Object.defineProperty(navigator, 'standalone', { value: false, writable: true, configurable: true });

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});
