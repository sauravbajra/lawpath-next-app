'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isSuperAdmin } from '@/app/actions/auth';
import { fetchLogs, type LogEntry } from '@/app/actions/logs';

type LogType = 'logs' | 'auth' | 'api-calls' | 'errors';

export default function LogsPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logType, setLogType] = useState<LogType>('logs');
  const [search, setSearch] = useState('');
  const [traceIdFilter, setTraceIdFilter] = useState('');
  const [correlationIdFilter, setCorrelationIdFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Check if user is super admin
  useEffect(() => {
    const checkAuthorization = async () => {
      const authorized = await isSuperAdmin();
      if (!authorized) {
        router.push('/');
        return;
      }
      setIsAuthorized(true);
      setCheckingAuth(false);
    };

    checkAuthorization();
  }, [router]);

  useEffect(() => {
    if (isAuthorized) {
      fetchLogsData();
    }
  }, [logType, traceIdFilter, correlationIdFilter, isAuthorized, currentPage, pageSize]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [logType, traceIdFilter, correlationIdFilter, search]);

  const fetchLogsData = async () => {
    setLoading(true);
    setError(null);

    try {
      const from = (currentPage - 1) * pageSize;
      const result = await fetchLogs({
        type: logType,
        size: pageSize,
        from,
        ...(search && { search }),
        ...(traceIdFilter && { traceId: traceIdFilter }),
        ...(correlationIdFilter && { correlationId: correlationIdFilter }),
      });

      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      setLogs(result.logs);
      setTotal(result.total);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogsData();
  };

  const handleTraceIdClick = (traceId: string) => {
    setTraceIdFilter(traceId);
  };

  const clearTraceIdFilter = () => {
    setTraceIdFilter('');
  };

  const handleCorrelationIdClick = (correlationId: string) => {
    setCorrelationIdFilter(correlationId);
  };

  const clearCorrelationIdFilter = () => {
    setCorrelationIdFilter('');
  };

  const getLogLevelVariant = (level?: string): 'destructive' | 'warning' | 'secondary' | 'outline' => {
    switch (level?.toLowerCase()) {
      case 'error':
        return 'destructive';
      case 'warn':
        return 'warning';
      case 'info':
        return 'secondary';
      case 'debug':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Application Logs</h1>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Filters</CardTitle>
            <CardDescription>Filter and search through application logs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Log Type Selector */}
            <Tabs value={logType} onValueChange={(value) => setLogType(value as LogType)}>
              <TabsList>
                <TabsTrigger value="logs">Logs</TabsTrigger>
                <TabsTrigger value="auth">Auth</TabsTrigger>
                <TabsTrigger value="api-calls">API Calls</TabsTrigger>
                <TabsTrigger value="errors">Errors</TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Trace ID Filter */}
            {traceIdFilter && (
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-sm">
                  Trace ID: <span className="font-mono ml-1">{traceIdFilter.substring(0, 12)}...</span>
                </Badge>
                <Button variant="ghost" size="sm" onClick={clearTraceIdFilter}>
                  Clear
                </Button>
              </div>
            )}

            {/* Correlation ID Filter */}
            {correlationIdFilter && (
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-sm">
                  Correlation ID: <span className="font-mono ml-1">{correlationIdFilter.substring(0, 12)}...</span>
                </Badge>
                <Button variant="ghost" size="sm" onClick={clearCorrelationIdFilter}>
                  Clear
                </Button>
              </div>
            )}

            {/* Search */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search logs..."
                className="flex-1"
              />
              <Button type="submit">
                Search
              </Button>
              <Button type="button" variant="outline" onClick={fetchLogsData}>
                Refresh
              </Button>
            </form>

            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Total: <span className="font-semibold">{total}</span> logs
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Items per page:</span>
                <Select
                  value={pageSize.toString()}
                  onValueChange={(value) => {
                    setPageSize(Number(value));
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Error Message */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Loading State */}
        {loading && (
          <Card>
            <CardContent className="py-12">
              <div className="text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <p className="mt-4 text-muted-foreground">Loading logs...</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Logs Display */}
        {!loading && logs.length === 0 && (
          <Card>
            <CardContent className="py-12">
              <p className="text-center text-muted-foreground">No logs found</p>
            </CardContent>
          </Card>
        )}

        {!loading && logs.length > 0 && (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                    {logType === 'logs' && <TableHead>Level</TableHead>}
                    {logType === 'auth' && (
                      <>
                        <TableHead>Event</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                      </>
                    )}
                    {logType === 'api-calls' && (
                      <>
                        <TableHead>Method</TableHead>
                        <TableHead>Path</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Duration</TableHead>
                      </>
                    )}
                    {logType === 'errors' && <TableHead>Error</TableHead>}
                    {logType === 'logs' && <TableHead>Message</TableHead>}
                    <TableHead>Trace ID</TableHead>
                    <TableHead>Correlation ID</TableHead>
                    <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs">
                        {formatTimestamp(log.timestamp)}
                      </TableCell>

                      {/* Logs type specific columns */}
                      {logType === 'logs' && (
                        <>
                          <TableCell>
                            {log.level && (
                              <Badge variant={getLogLevelVariant(log.level)}>
                                {log.level.toUpperCase()}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="max-w-md">
                            {log.message || '-'}
                          </TableCell>
                        </>
                      )}

                      {/* Auth type specific columns */}
                      {logType === 'auth' && (
                        <>
                          <TableCell>{log.event || '-'}</TableCell>
                          <TableCell>{log.email || '-'}</TableCell>
                          <TableCell>
                            {log.success !== undefined && (
                              <Badge variant={log.success ? 'success' : 'destructive'}>
                                {log.success ? 'Success' : 'Failed'}
                              </Badge>
                            )}
                          </TableCell>
                        </>
                      )}

                      {/* API Calls type specific columns */}
                      {logType === 'api-calls' && (
                        <>
                          <TableCell className="font-mono font-semibold">
                            {log.method || '-'}
                          </TableCell>
                          <TableCell className="max-w-xs truncate">
                            {log.path || '-'}
                          </TableCell>
                          <TableCell>
                            {log.statusCode && (
                              <Badge variant={log.statusCode >= 400 ? 'destructive' : 'success'}>
                                {log.statusCode}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {log.duration ? `${log.duration}ms` : '-'}
                          </TableCell>
                        </>
                      )}

                      {/* Errors type specific columns */}
                      {logType === 'errors' && (
                        <TableCell className="text-destructive font-medium max-w-md">
                          {log.message || log.error || '-'}
                        </TableCell>
                      )}

                      {/* Trace ID column */}
                      <TableCell>
                        {log.traceId ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleTraceIdClick(log.traceId!)}
                            className="font-mono text-xs h-7"
                            title={`Filter by trace ID: ${log.traceId}`}
                          >
                            {log.traceId.substring(0, 8)}...
                          </Button>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>

                      {/* Correlation ID column */}
                      <TableCell>
                        {log.correlationId ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCorrelationIdClick(log.correlationId!)}
                            className="font-mono text-xs h-7"
                            title={`Filter by correlation ID: ${log.correlationId}`}
                          >
                            {log.correlationId.substring(0, 8)}...
                          </Button>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>

                      {/* Details column */}
                      <TableCell>
                        <details className="cursor-pointer">
                          <summary className="text-primary hover:underline">
                            View
                          </summary>
                          <div className="mt-2 p-3 bg-muted rounded text-xs max-w-2xl">
                            {logType === 'errors' && log.stack && (
                              <div className="mb-3">
                                <strong className="block mb-1">Stack Trace:</strong>
                                <pre className="overflow-x-auto text-muted-foreground whitespace-pre-wrap">
                                  {log.stack}
                                </pre>
                              </div>
                            )}
                            <strong className="block mb-1">Full Details:</strong>
                            <pre className="overflow-x-auto text-muted-foreground">
                              {JSON.stringify(
                                Object.fromEntries(
                                  Object.entries(log).filter(([key]) => key !== 'id')
                                ),
                                null,
                                2
                              )}
                            </pre>
                          </div>
                        </details>
                      </TableCell>
                    </TableRow>
                  ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between px-6 py-4 border-t">
                <div className="text-sm text-muted-foreground">
                  Showing {logs.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to {Math.min(currentPage * pageSize, total)} of {total} results
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1 || loading}
                  >
                    First
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1 || loading}
                  >
                    Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-medium">
                      Page {currentPage} of {Math.max(1, Math.ceil(total / pageSize))}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(Math.ceil(total / pageSize), prev + 1))}
                    disabled={currentPage >= Math.ceil(total / pageSize) || loading}
                  >
                    Next
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.ceil(total / pageSize))}
                    disabled={currentPage >= Math.ceil(total / pageSize) || loading}
                  >
                    Last
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
