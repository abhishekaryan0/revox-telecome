"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { History, RefreshCw } from "lucide-react";
import { monitoringApi, AuditLogRecord } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";

function AuditLogsContent() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const table = useServerTable({
    defaultLimit: 25,
  });

  const fetchLogs = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await monitoringApi.getAuditLogs({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        search: table.queryParams.search,
        startDate: table.queryParams.startDate,
        endDate: table.queryParams.endDate,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        signal: table.getAbortSignal(),
      });
      if (res.success && res.data) {
        const items = Array.isArray(res.data) ? res.data : res.data.items || [];
        setLogs(items);
        if (!Array.isArray(res.data) && res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Failed to load audit logs:", err);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filtered = logs;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Super Admin Audit & Change Log
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              IMMUTABLE AUDIT TRAIL
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Permanent administrative trail: Customer provisioning, route modification, wallet top-ups, and security alterations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => fetchLogs(true)}
            variant="outline"
            size="sm"
            disabled={loading || refreshing}
            className="h-8 gap-1.5 text-xs text-slate-600 font-mono"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden border border-slate-200 shadow-xs">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search audit trail, user, action, IP..."
          startDate={table.startDate}
          endDate={table.endDate}
          onStartDateChange={table.setStartDate}
          onEndDateChange={table.setEndDate}
          hasActiveFilters={table.hasActiveFilters}
          onResetFilters={table.resetFilters}
        />

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-500 space-y-3 font-mono">
            <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
            <p className="text-xs font-medium">Loading administrative audit trail, please wait...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <History className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-800 font-sans">No Administrative Audit Records Found</h3>
            <p className="text-xs text-slate-500 font-mono max-w-sm mx-auto">
              {table.hasActiveFilters
                ? "No audit records match your search criteria."
                : "Administrative actions performed in the Super Admin console will be logged here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3">Timestamp</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Admin User</TableHead>
                  <TableHead className="py-2.5 px-3">Action Type</TableHead>
                  <TableHead className="py-2.5 px-3">Target Resource</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Details</TableHead>
                  <TableHead className="py-2.5 px-3">Admin IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {filtered.map((log) => (
                  <TableRow key={log.id} className="hover:bg-slate-50 transition-colors">
                    <TableCell className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-sans font-semibold text-slate-800">
                      {log.adminUser}
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold border border-blue-200 text-[10px]">
                        {log.action}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-bold text-slate-800">
                      {log.resourceType}: {log.resourceId}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-sans text-slate-600 truncate max-w-[320px]" title={log.details}>
                      {log.details}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-500">{log.ipAddress}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <DataTablePagination
          pagination={pagination}
          onPageChange={table.setPage}
          onLimitChange={table.setLimit}
          loading={loading}
        />
      </Card>
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading audit logs...</div>}>
      <AuditLogsContent />
    </Suspense>
  );
}
