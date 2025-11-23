'use server';

import { cookies } from 'next/headers';
import { AuthUtils } from '@/lib/auth';
import { elasticClient } from '@/lib/elasticsearch';

const INDEX_PREFIX = process.env.ELASTICSEARCH_INDEX_PREFIX || 'lawpath';

export interface LogsParams {
  type?: string;
  size?: number;
  from?: number;
  search?: string;
  traceId?: string;
  correlationId?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level?: string;
  message?: string;
  userId?: string;
  email?: string;
  path?: string;
  method?: string;
  statusCode?: number;
  duration?: number;
  error?: string;
  stack?: string;
  traceId?: string;
  correlationId?: string;
  [key: string]: any;
}

export interface LogsResponse {
  logs: LogEntry[];
  total: number;
  error?: string;
}

export async function fetchLogs(params: LogsParams = {}): Promise<LogsResponse> {
  try {
    // Verify authentication from cookie
    const cookieStore = await cookies();
    const token = cookieStore.get('auth-token')?.value;

    if (!token) {
      return { logs: [], total: 0, error: 'Unauthorized' };
    }

    const decoded = AuthUtils.verifyToken(token);
    if (!decoded) {
      return { logs: [], total: 0, error: 'Invalid token' };
    }

    // Check if user is super admin
    if (decoded.role !== 'SUPER_ADMIN') {
      return { logs: [], total: 0, error: 'Forbidden: Super admin access required' };
    }

    // Get parameters with defaults
    const {
      type = 'logs',
      size = 50,
      from = 0,
      search = '',
      traceId = '',
      correlationId = '',
    } = params;

    // Build index name
    const index = `${INDEX_PREFIX}-${type}`;

    // Build query
    const query: any = {
      bool: {
        must: [],
      },
    };

    // Add trace ID filter if provided (exact match)
    if (traceId) {
      query.bool.must.push({
        term: {
          'traceId.keyword': traceId,
        },
      });
    }

    // Add correlation ID filter if provided (exact match)
    if (correlationId) {
      query.bool.must.push({
        term: {
          'correlationId.keyword': correlationId,
        },
      });
    }

    // Add search filter if provided (using wildcard for keyword fields)
    if (search) {
      query.bool.must.push({
        query_string: {
          query: `*${search}*`,
          fields: ['message', 'level', 'userId', 'email', 'path', 'method', 'error', 'event'],
          default_operator: 'AND',
        },
      });
    }

    // If no search or filters, match all
    if (query.bool.must.length === 0) {
      query.bool.must.push({ match_all: {} });
    }

    // Query Elasticsearch
    const result = await elasticClient.search({
      index,
      query,
      sort: [{ timestamp: { order: 'desc' } }],
      size,
      from,
    });

    const hits = result.hits.hits.map((hit: any) => ({
      id: hit._id,
      ...hit._source,
    }));

    const total = typeof result.hits.total === 'object'
      ? result.hits.total.value
      : (result.hits.total || 0);

    return {
      logs: hits,
      total: total as number,
    };
  } catch (error: any) {
    console.error('Error querying logs:', error);
    return {
      logs: [],
      total: 0,
      error: `Failed to fetch logs: ${error.message}`,
    };
  }
}
