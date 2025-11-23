import { elasticClient, INDICES } from './elasticsearch';

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: string;
  metadata?: Record<string, any>;
  userId?: string;
  requestId?: string;
  traceId?: string;
  correlationId?: string;
}

export interface AuthLogEntry {
  timestamp: string;
  event: 'login' | 'register' | 'logout' | 'token_refresh' | 'failed_login' | 'failed_register';
  userId?: string;
  email?: string;
  success: boolean;
  metadata?: Record<string, any>;
  ip?: string;
  userAgent?: string;
  traceId?: string;
  correlationId?: string;
}

export interface ApiCallLog {
  timestamp: string;
  method: string;
  path: string;
  statusCode?: number;
  userId?: string;
  duration?: number;
  externalApi?: string;
  requestId?: string;
  error?: string;
  metadata?: Record<string, any>;
  traceId?: string;
  correlationId?: string;
}

export interface ErrorLog {
  timestamp: string;
  message: string;
  stack?: string;
  code?: string;
  userId?: string;
  requestId?: string;
  context?: string;
  metadata?: Record<string, any>;
  traceId?: string;
  correlationId?: string;
}

class Logger {
  private async indexDocument(index: string, document: any) {
    // Skip Elasticsearch indexing if disabled
    if (process.env.DISABLE_ELASTICSEARCH_LOGGING === 'true') {
      return;
    }

    try {
      await elasticClient.index({
        index,
        document: {
          ...document,
          '@timestamp': new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to index document to Elasticsearch:', error);
    }
  }

  async log(entry: LogEntry) {
    const logDocument = {
      timestamp: entry.timestamp || new Date().toISOString(),
      level: entry.level,
      message: entry.message,
      context: entry.context,
      metadata: entry.metadata,
      userId: entry.userId,
      requestId: entry.requestId,
      traceId: entry.traceId,
      correlationId: entry.correlationId,
    };

    await this.indexDocument(INDICES.LOGS, logDocument);

    if (process.env.NODE_ENV === 'development') {
      console.log(`[${entry.level.toUpperCase()}] [trace:${entry.traceId || 'no-trace'}] [corr:${entry.correlationId || 'no-corr'}] ${entry.message}`, entry.metadata || '');
    }
  }

  async info(message: string, metadata?: Record<string, any>, context?: string, traceId?: string, correlationId?: string) {
    await this.log({
      timestamp: new Date().toISOString(),
      level: 'info',
      message,
      context,
      metadata,
      traceId,
      correlationId,
    });
  }

  async warn(message: string, metadata?: Record<string, any>, context?: string, traceId?: string, correlationId?: string) {
    await this.log({
      timestamp: new Date().toISOString(),
      level: 'warn',
      message,
      context,
      metadata,
      traceId,
      correlationId,
    });
  }

  async error(message: string, error?: Error | any, context?: string, traceId?: string, correlationId?: string) {
    const errorLog: ErrorLog = {
      timestamp: new Date().toISOString(),
      message,
      stack: error?.stack,
      code: error?.code,
      context,
      metadata: error,
      traceId,
      correlationId,
    };

    await this.indexDocument(INDICES.ERRORS, errorLog);

    if (process.env.NODE_ENV === 'development') {
      console.error(`[ERROR] [trace:${traceId || 'no-trace'}] [corr:${correlationId || 'no-corr'}] ${message}`, error);
    }
  }

  async debug(message: string, metadata?: Record<string, any>, context?: string, traceId?: string, correlationId?: string) {
    if (process.env.NODE_ENV === 'development') {
      await this.log({
        timestamp: new Date().toISOString(),
        level: 'debug',
        message,
        context,
        metadata,
        traceId,
        correlationId,
      });
    }
  }

  async logAuthEvent(entry: AuthLogEntry) {
    const authDocument = {
      timestamp: entry.timestamp || new Date().toISOString(),
      event: entry.event,
      userId: entry.userId,
      email: entry.email,
      success: entry.success,
      metadata: entry.metadata,
      ip: entry.ip,
      userAgent: entry.userAgent,
      traceId: entry.traceId,
      correlationId: entry.correlationId,
    };

    await this.indexDocument(INDICES.AUTH, authDocument);

    if (process.env.NODE_ENV === 'development') {
      console.log(`[AUTH] [trace:${entry.traceId || 'no-trace'}] [corr:${entry.correlationId || 'no-corr'}] ${entry.event} - ${entry.success ? 'SUCCESS' : 'FAILED'}`, entry.email || entry.userId);
    }
  }

  async logApiCall(entry: ApiCallLog) {
    const apiCallDocument = {
      timestamp: entry.timestamp || new Date().toISOString(),
      method: entry.method,
      path: entry.path,
      statusCode: entry.statusCode,
      userId: entry.userId,
      duration: entry.duration,
      externalApi: entry.externalApi,
      requestId: entry.requestId,
      error: entry.error,
      metadata: entry.metadata,
      traceId: entry.traceId,
      correlationId: entry.correlationId,
    };

    await this.indexDocument(INDICES.API_CALLS, apiCallDocument);

    if (process.env.NODE_ENV === 'development') {
      console.log(`[API] [trace:${entry.traceId || 'no-trace'}] [corr:${entry.correlationId || 'no-corr'}] ${entry.method} ${entry.path} - ${entry.statusCode || 'pending'} (${entry.duration}ms)`);
    }
  }
}

export const logger = new Logger();
