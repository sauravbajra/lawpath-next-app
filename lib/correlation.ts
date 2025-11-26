// Client-side correlation ID management for tracking user sessions

const CORRELATION_ID_KEY = 'correlationId';

export class CorrelationManager {
  /**
   * Checks if code is running in client-side environment
   * @returns true if window is defined (client-side), false otherwise (server-side)
   */
  private static isClient(): boolean {
    return typeof window !== 'undefined';
  }

  static getOrCreate(): string {
    if (!this.isClient()) {
      return '';
    }

    let correlationId = localStorage.getItem(CORRELATION_ID_KEY);

    if (!correlationId) {
      correlationId = crypto.randomUUID();
      localStorage.setItem(CORRELATION_ID_KEY, correlationId);
    }

    return correlationId;
  }

  static renew(): string {
    if (!this.isClient()) {
      return '';
    }

    const correlationId = crypto.randomUUID();
    localStorage.setItem(CORRELATION_ID_KEY, correlationId);
    return correlationId;
  }

  static clear(): void {
    if (!this.isClient()) {
      return;
    }

    localStorage.removeItem(CORRELATION_ID_KEY);
  }

  static get(): string | null {
    if (!this.isClient()) {
      return null;
    }

    return localStorage.getItem(CORRELATION_ID_KEY);
  }
}
