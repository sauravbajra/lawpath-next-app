// Client-side correlation ID management for tracking user sessions

const CORRELATION_ID_KEY = 'correlationId';

export class CorrelationManager {
  /**
   * Get or create a correlation ID for the current session
   */
  static getOrCreate(): string {
    if (typeof window === 'undefined') {
      return ''; // Server-side, return empty
    }

    let correlationId = localStorage.getItem(CORRELATION_ID_KEY);

    if (!correlationId) {
      correlationId = crypto.randomUUID();
      localStorage.setItem(CORRELATION_ID_KEY, correlationId);
    }

    return correlationId;
  }

  /**
   * Create a new correlation ID (useful for new login sessions)
   */
  static renew(): string {
    if (typeof window === 'undefined') {
      return '';
    }

    const correlationId = crypto.randomUUID();
    localStorage.setItem(CORRELATION_ID_KEY, correlationId);
    return correlationId;
  }

  /**
   * Clear the correlation ID (useful for logout)
   */
  static clear(): void {
    if (typeof window === 'undefined') {
      return;
    }

    localStorage.removeItem(CORRELATION_ID_KEY);
  }

  /**
   * Get the current correlation ID without creating one
   */
  static get(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }

    return localStorage.getItem(CORRELATION_ID_KEY);
  }
}
