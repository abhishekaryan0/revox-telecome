"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  Layers,
  Loader2,
  ExternalLink,
} from "lucide-react";
import {
  customersApi,
  type GatewayMessageRecord,
  ApiClientError,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { formatNumber, formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

function DlrContent() {
  const [dlrRecords, setDlrRecords] = useState<GatewayMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [stats, setStats] = useState({
    totalSubmitted: 0,
    delivered: 0,
    failed: 0,
    pending: 0,
    expired: 0,
    unknown: 0,
  });
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "createdAt",
    defaultFilters: { status: "ALL" },
  });

  const fetchDlrRecords = useCallback(async () => {
    try {
      setLoading(true);
      const res = await customersApi.listAllMessages({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        status: table.queryParams.filters.status === "ALL" ? undefined : table.queryParams.filters.status,
        search: table.queryParams.search || undefined,
        startDate: table.queryParams.startDate || undefined,
        endDate: table.queryParams.endDate || undefined,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        signal: table.getAbortSignal(),
      });

      if (res.data) {
        setDlrRecords(res.data.items || []);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const msg = err instanceof ApiClientError ? err.message : "Failed to load DLR records";
        console.error(err);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchDlrRecords();
  }, [fetchDlrRecords]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchDlrRecords();
  };

  const deliveryRate =
    stats.totalSubmitted > 0
      ? ((stats.delivered / stats.totalSubmitted) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Delivery Report (DLR) Management Center
            </h1>
            <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded uppercase">
              POSTGRESQL AUDITED
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Normalized DLR processing: Upstream supplier response mapping and customer notification return (SMPP deliver_sm & HTTP webhook)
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
            <Link href="/dlr-callbacks">
              Callback Queues
            </Link>
          </Button>
        </div>
      </div>

      {/* DLR KPI Statistics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          title="Total Submitted"
          value={formatNumber(stats.totalSubmitted)}
          subtitle="Processed in Gateway"
          icon={Layers}
          highlightColor="blue"
        />
        <StatCard
          title="DELIVRD (Delivered)"
          value={formatNumber(stats.delivered)}
          subtitle={`${deliveryRate}% Success Rate`}
          icon={CheckCircle2}
          highlightColor="emerald"
        />
        <StatCard
          title="UNDELIV (Failed)"
          value={formatNumber(stats.failed)}
          subtitle="Carrier Rejected / Barred"
          icon={AlertTriangle}
          highlightColor="rose"
        />
        <StatCard
          title="PENDING (Buffered)"
          value={formatNumber(stats.pending)}
          subtitle="Awaiting Upstream DLR"
          icon={Clock}
          highlightColor="amber"
        />
        <StatCard
          title="EXPIRED (Timeout)"
          value={formatNumber(stats.expired)}
          subtitle="Validity Period Elapsed"
          icon={Clock}
          highlightColor="purple"
        />
        <StatCard
          title="UNKNOWN Status"
          value={stats.unknown}
          subtitle="Zero unmapped DLRs"
          icon={FileText}
          highlightColor="blue"
        />
      </div>

      {/* Search and Table Card */}
      <Card className="overflow-hidden">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search by MsgID, supplier ID, MSISDN..."
          filters={[
            {
              key: "status",
              label: "Normalized Status",
              value: table.filters.status,
              options: [
                { label: "All Statuses", value: "ALL" },
                { label: "DELIVRD", value: "DELIVRD" },
                { label: "UNDELIV", value: "UNDELIV" },
                { label: "PENDING", value: "PENDING" },
              ],
              onChange: (v) => table.setFilter("status", v),
            },
          ]}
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
            Loading DLR logs, please wait...
          </div>
        ) : dlrRecords.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-sans space-y-3">
            <FileText className="w-8 h-8 mx-auto text-slate-400 stroke-[1.5]" />
            <div className="text-sm font-semibold text-slate-700">No delivery reports found</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Delivery receipts automatically appear here as SMS messages are submitted through customer HTTP API credentials and acknowledged by upstream carriers.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3">Internal Message ID</TableHead>
                  <TableHead className="py-2.5 px-3">Supplier Msg ID</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Customer</TableHead>
                  <TableHead className="py-2.5 px-3">Upstream Supplier</TableHead>
                  <TableHead className="py-2.5 px-3">Destination</TableHead>
                  <TableHead className="py-2.5 px-3">Supplier Raw DLR</TableHead>
                  <TableHead className="py-2.5 px-3">Normalized DLR</TableHead>
                  <TableHead className="py-2.5 px-3">Customer Notification</TableHead>
                  <TableHead className="py-2.5 px-3">DLR Received Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {dlrRecords.map((d) => (
                  <TableRow key={d.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Internal Message ID */}
                    <TableCell className="py-2.5 px-3 font-bold text-blue-600 font-mono">
                      <Link
                        href={`/customers/${d.customerId}`}
                        className="hover:underline flex items-center gap-1"
                        title={d.internalMessageId}
                      >
                        {d.internalMessageId}
                      </Link>
                    </TableCell>

                    {/* Supplier Msg ID */}
                    <TableCell className="py-2.5 px-3 font-bold text-slate-800 font-mono">
                      {d.supplierMessageId}
                    </TableCell>

                    {/* Customer */}
                    <TableCell className="py-2.5 px-3 font-sans font-semibold text-slate-800">
                      <Link href={`/customers/${d.customerId}`} className="hover:underline">
                        {d.customerName}
                      </Link>
                    </TableCell>

                    {/* Upstream Supplier */}
                    <TableCell className="py-2.5 px-3 text-slate-700">
                      {d.supplierName}
                    </TableCell>

                    {/* Destination */}
                    <TableCell className="py-2.5 px-3 font-bold text-slate-900 font-mono">
                      {d.destination}
                    </TableCell>

                    {/* Supplier Raw DLR */}
                    <TableCell className="py-2.5 px-3 text-slate-600 font-semibold font-mono">
                      {d.supplierStatus}
                    </TableCell>

                    {/* Normalized DLR */}
                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={d.normalizedStatus} />
                    </TableCell>

                    {/* Customer Notification */}
                    <TableCell className="py-2.5 px-3">
                      <span className="text-emerald-700 font-bold block">
                        {d.customerNotificationStatus}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-sans">
                        {d.customerNotificationType}
                      </span>
                    </TableCell>

                    {/* DLR Received Time */}
                    <TableCell className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(d.dlrReceivedTime)}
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

export default function DlrPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading DLR center...</div>}>
      <DlrContent />
    </Suspense>
  );
}
