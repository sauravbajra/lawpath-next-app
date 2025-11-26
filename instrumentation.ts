import { validateConfig } from './lib/config';

/**
 * Next.js instrumentation hook
 * Runs once when the server starts (both dev and production)
 * https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  // Validate configuration on startup
  validateConfig();

  console.log('✓ Configuration validated successfully');
}
