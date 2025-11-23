import { logger } from './logger';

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

class AustraliaPostService {
  private baseUrl: string;
  private bearerToken: string;

  constructor() {
    const baseUrl = process.env.AUSTRALIA_POST_API_URL;
    const token = process.env.AUSTRALIA_POST_API_TOKEN;

    if (!baseUrl) {
      throw new Error('AUSTRALIA_POST_API_URL is not defined in environment variables');
    }

    if (!token) {
      throw new Error('AUSTRALIA_POST_API_TOKEN is not defined in environment variables');
    }

    this.baseUrl = baseUrl;
    this.bearerToken = token;
  }

  async searchPostcode(params: SearchPostcodeParams, traceId?: string, correlationId?: string): Promise<AustraliaPostResponse> {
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

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.bearerToken}`,
          'Content-Type': 'application/json',
        },
      });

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
        },
      });

      logger.info('Australia Post API request successful', {
        resultsCount: data.localities?.locality?.length || 0,
        duration,
      }, 'AustraliaPostService', traceId, correlationId);

      return data;
    } catch (error: any) {
      const duration = Date.now() - startTime;

      await logger.error('Australia Post API request error', error, 'AustraliaPostService', traceId, correlationId);

      await logger.logApiCall({
        timestamp: new Date().toISOString(),
        method: 'GET',
        path: url.pathname,
        duration,
        externalApi: 'australia-post',
        traceId,
        correlationId,
        error: error.message,
      });

      throw error;
    }
  }
}

export const australiaPostService = new AustraliaPostService();
