'use client';

interface PostHogWindow {
  posthog?: {
    captureException?: (error: unknown, additionalProperties?: Record<string, unknown>) => void;
    capture?: (eventName: string, properties?: Record<string, unknown>) => void;
  };
}

export function captureClientException(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (typeof window === 'undefined') return;
  const ph = (window as unknown as PostHogWindow).posthog;
  const enriched: Record<string, unknown> = {
    pathname: window.location.pathname,
    ...context,
  };
  if (typeof ph?.captureException === 'function') {
    ph.captureException(error, enriched);
    return;
  }
  const message = error instanceof Error ? error.message : String(error);
  ph?.capture?.('$exception', {
    $exception_message: message,
    $exception_type: error instanceof Error ? error.name : 'Error',
    ...enriched,
  });
}
