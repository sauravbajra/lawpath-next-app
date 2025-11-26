import { logger } from './logger';
import { AUSTRALIA_POST_CONFIG } from '../config';

export interface AustraliaPostLocality {
  category: string;
  id: number;
  latitude: number;
  location: string;
  longitude: number;
  postcode: string;
  state: string;
}

export interface AustraliaPostResponse {
  localities: {
    locality: AustraliaPostLocality[];
  };
}

export interface SearchPostcodeParams {
  q: string;
  state?: string;
}

interface CacheEntry {
  data: AustraliaPostResponse;
  timestamp: number;
}

class AustraliaPostService {
  private baseUrl: string;
  private bearerToken: string;
  private cache: Map<string, CacheEntry>;
  private cacheTTL: number; // in milliseconds
  private requestTimeout: number; // in milliseconds
  private cleanupInterval: NodeJS.Timeout | null;

  constructor() {
    if (!AUSTRALIA_POST_CONFIG.apiUrl) {
      throw new Error('AUSTRALIA_POST_API_URL is not defined in environment variables');
    }

    if (!AUSTRALIA_POST_CONFIG.apiToken) {
      throw new Error('AUSTRALIA_POST_API_TOKEN is not defined in environment variables');
    }

    this.baseUrl = AUSTRALIA_POST_CONFIG.apiUrl;
    this.bearerToken = AUSTRALIA_POST_CONFIG.apiToken;
    this.cache = new Map();
    this.cacheTTL = AUSTRALIA_POST_CONFIG.cacheTTL;
    this.requestTimeout = AUSTRALIA_POST_CONFIG.timeout;

    // Cleanup expired cache entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupCache();
    }, 5 * 60 * 1000);

    // Allow Node.js to exit even if this interval is active
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  private getCacheKey(params: SearchPostcodeParams): string {
    const state = params.state || '';
    return `${params.q}:${state}`.toLowerCase();
  }

  private cleanupCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.cacheTTL) {
        this.cache.delete(key);
      }
    }
  }

  private getFromCache(params: SearchPostcodeParams): AustraliaPostResponse | null {
    const key = this.getCacheKey(params);
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now - entry.timestamp > this.cacheTTL) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  private setCache(params: SearchPostcodeParams, data: AustraliaPostResponse): void {
    const key = this.getCacheKey(params);
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.cache.clear();
  }

  async searchPostcode(params: SearchPostcodeParams, traceId?: string, correlationId?: string): Promise<AustraliaPostResponse> {
    const cachedResult = this.getFromCache(params);
    if (cachedResult) {
      logger.info('Australia Post API cache hit', {
        params,
        cacheKey: this.getCacheKey(params),
      }, 'AustraliaPostService', traceId, correlationId);
      return cachedResult;
    }

    const startTime = Date.now();
    const url = new URL(this.baseUrl);
    url.searchParams.append('q', params.q);

    if (params.state) {
      url.searchParams.append('state', params.state);
    }

    try {
      logger.info('Calling Australia Post API', {
        url: url.toString(),
        params,
      }, 'AustraliaPostService', traceId, correlationId);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.requestTimeout);

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.bearerToken}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const duration = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();

        await logger.error('Australia Post API request failed', {
          statusCode: response.status,
          statusText: response.statusText,
          error: errorText,
          url: url.toString(),
          duration,
        }, 'AustraliaPostService', traceId, correlationId);

        await logger.logApiCall({
          timestamp: new Date().toISOString(),
          method: 'GET',
          path: url.pathname,
          statusCode: response.status,
          duration,
          externalApi: 'australia-post',
          traceId,
          correlationId,
          error: errorText,
        });

        throw new Error(`Australia Post API error: ${response.status} ${response.statusText}`);
      }

      const data: AustraliaPostResponse = await response.json();

      this.setCache(params, data);

      await logger.logApiCall({
        timestamp: new Date().toISOString(),
        method: 'GET',
        path: url.pathname,
        statusCode: response.status,
        duration,
        externalApi: 'australia-post',
        traceId,
        correlationId,
        metadata: {
          resultsCount: data.localities?.locality?.length || 0,
          cached: false,
        },
      });

      logger.info('Australia Post API request successful', {
        resultsCount: data.localities?.locality?.length || 0,
        duration,
      }, 'AustraliaPostService', traceId, correlationId);

      return data;
    } catch (error: any) {
      const duration = Date.now() - startTime;

      const isTimeout = error.name === 'AbortError';
      const errorMessage = isTimeout
        ? `Request timeout after ${this.requestTimeout}ms`
        : error.message;

      await logger.error('Australia Post API request error', {
        error: errorMessage,
        isTimeout,
        duration,
      }, 'AustraliaPostService', traceId, correlationId);

      await logger.logApiCall({
        timestamp: new Date().toISOString(),
        method: 'GET',
        path: url.pathname,
        duration,
        externalApi: 'australia-post',
        traceId,
        correlationId,
        error: errorMessage,
      });

      if (isTimeout) {
        throw new Error(`Australia Post API timeout: Request exceeded ${this.requestTimeout}ms`);
      }

      throw error;
    }
  }
}

export const australiaPostService = new AustraliaPostService();
