"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { History, RefreshCw, Loader2 } from "lucide-react";
import {
  customersApi,
  type GatewayMessageRecord,
  ApiClientError,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateTime } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { toast } from "sonner";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";

function DlrLogsContent() {
  const [dlrRecords, setDlrRecords] = useState<GatewayMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "createdAt",
  });

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await customersApi.listAllMessages({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        search: table.queryParams.search || undefined,
        startDate: table.queryParams.startDate || undefined,
        endDate: table.queryParams.endDate || undefined,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        signal: table.getAbortSignal(),
      });

      if (res.data) {
        setDlrRecords(res.data.items || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const msg = err instanceof ApiClientError ? err.message : "Failed to load DLR logs";
        console.error(err);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchLogs();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Upstream DLR Ingress & Callback Dispatch Logs
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              AUDITED LOGS
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Detailed raw delivery receipts received from upstream carriers and dispatched to customer webhooks
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing || loading}
            className="h-8 text-xs font-mono"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button asChild variant="outline" size="sm" className="h-8 text-xs font-mono">
            <Link href="/dlr">
              DLR Center
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Table Card */}
      <Card className="overflow-hidden">
        {/* Search Bar */}
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search by MsgID, destination, customer..."
          startDate={table.startDate}
          endDate={table.endDate}
          onStartDateChange={table.setStartDate}
          onEndDateChange={table.setEndDate}
          hasActiveFilters={table.hasActiveFilters}
          onResetFilters={table.resetFilters}
        />

        {loading ? (
          <div className="p-12 text-center text-slate-500 font-sans">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
            Loading delivery receipt logs, please wait...
          </div>
        ) : dlrRecords.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-sans space-y-3">
            <History className="w-8 h-8 mx-auto text-slate-400 stroke-[1.5]" />
            <div className="text-sm font-semibold text-slate-700">No delivery logs recorded</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Upstream delivery receipts will appear in this log when received from upstream carrier endpoints.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3">Received Time</TableHead>
                  <TableHead className="py-2.5 px-3">Internal Msg ID</TableHead>
                  <TableHead className="py-2.5 px-3">Supplier Msg ID</TableHead>
                  <TableHead className="py-2.5 px-3">Destination</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Customer</TableHead>
                  <TableHead className="py-2.5 px-3">Supplier String</TableHead>
                  <TableHead className="py-2.5 px-3">Normalized Result</TableHead>
                  <TableHead className="py-2.5 px-3">Customer Callback Method</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {dlrRecords.map((d) => (
                  <TableRow key={d.id} className="hover:bg-slate-50/80 transition-colors">
                    <TableCell className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(d.dlrReceivedTime)}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-bold text-blue-600 font-mono">
                      <Link href={`/customers/${d.customerId}`} className="hover:underline">
                        {d.internalMessageId}
                      </Link>
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-semibold text-slate-800 font-mono">
                      {d.supplierMessageId}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-bold text-slate-900 font-mono">
                      {d.destination}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-sans font-semibold text-slate-800">
                      {d.customerName}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-600 font-mono">
                      {d.supplierStatus}
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={d.normalizedStatus} />
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-emerald-700 font-bold">
                      {d.customerNotificationType}
                    </TableCell>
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

export default function DlrLogsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading DLR logs...</div>}>
      <DlrLogsContent />
    </Suspense>
  );
}
