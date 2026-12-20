"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { Bell, RefreshCw } from "lucide-react";
import { monitoringApi, SystemEventRecord } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";

function SystemEventsContent() {
  const [events, setEvents] = useState<SystemEventRecord[]>([]);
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
    defaultFilters: { severity: "ALL", category: "ALL" },
  });

  const fetchEvents = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await monitoringApi.getSystemEvents({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        search: table.queryParams.search,
        severity: table.queryParams.filters.severity,
        category: table.queryParams.filters.category,
        startDate: table.queryParams.startDate,
        endDate: table.queryParams.endDate,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        signal: table.getAbortSignal(),
      });
      if (res.success && res.data) {
        const items = Array.isArray(res.data) ? res.data : res.data.items || [];
        setEvents(items);
        if (!Array.isArray(res.data) && res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Failed to load system events:", err);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const filtered = events;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              NOC Operational System Events
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              REAL-TIME EVENT STREAM
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Telecom events: SMPP bind/unbind, supplier heartbeat timeouts, automated route switching, and balance rate-limiting
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => fetchEvents(true)}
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
          searchPlaceholder="Search events, actor, details..."
          filters={[
            {
              key: "category",
              label: "Category",
              value: table.filters.category,
              options: [
                { label: "All Categories", value: "ALL" },
                { label: "SMPP", value: "SMPP" },
                { label: "HTTP", value: "HTTP" },
                { label: "Routing", value: "Routing" },
                { label: "Supplier", value: "Supplier" },
                { label: "Security", value: "Security" },
                { label: "Billing", value: "Billing" },
              ],
              onChange: (v) => table.setFilter("category", v),
            },
            {
              key: "severity",
              label: "Severity",
              value: table.filters.severity,
              options: [
                { label: "All Severities", value: "ALL" },
                { label: "Info", value: "Info" },
                { label: "Warning", value: "Warning" },
                { label: "Error", value: "Error" },
                { label: "Critical", value: "Critical" },
              ],
              onChange: (v) => table.setFilter("severity", v),
            },
          ]}
          startDate={table.startDate}
          endDate={table.endDate}
          onStartDateChange={table.setStartDate}
          onEndDateChange={table.setEndDate}
          hasActiveFilters={table.hasActiveFilters}
          onResetFilters={table.resetFilters}
        />
      </Card>

      {loading ? (
        <Card className="py-20 flex flex-col items-center justify-center text-slate-500 space-y-3 font-mono border border-slate-200">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
          <p className="text-xs font-medium">Loading operational events, please wait...</p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-16 text-center space-y-2 border border-slate-200">
          <Bell className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-800 font-sans">No System Events Recorded</h3>
          <p className="text-xs text-slate-500 font-mono max-w-sm mx-auto">
            {table.hasActiveFilters
              ? "No system events match your selected search or filter criteria."
              : "System and operational events will stream here automatically."}
          </p>
        </Card>
      ) : (
        <div className="space-y-3 font-mono text-xs">
          {filtered.map((evt) => (
            <div
              key={evt.id}
              className={`bg-white border rounded-lg p-4 shadow-xs space-y-1.5 transition-colors ${
                evt.severity === "Warning"
                  ? "border-l-4 border-l-amber-500"
                  : evt.severity === "Error" || evt.severity === "Critical"
                  ? "border-l-4 border-l-rose-500"
                  : "border-l-4 border-l-blue-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      evt.severity === "Warning"
                        ? "bg-amber-100 text-amber-800"
                        : evt.severity === "Error" || evt.severity === "Critical"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {evt.category}
                  </span>
                  <strong className="text-slate-900 font-sans text-xs">{evt.title}</strong>
                  {evt.actor && (
                    <span className="text-[10px] text-slate-400 font-normal">by {evt.actor}</span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                  {formatDateTime(evt.timestamp)}
                </span>
              </div>
              <p className="text-slate-600 text-xs font-sans leading-relaxed">{evt.description}</p>
            </div>
          ))}
        </div>
      )}
      <Card className="overflow-hidden border border-slate-200 shadow-xs">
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

export default function SystemEventsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading system events...</div>}>
      <SystemEventsContent />
    </Suspense>
  );
}
