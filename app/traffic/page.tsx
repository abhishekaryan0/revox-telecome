"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  Layers,
  Download,
  RotateCw,
  ExternalLink,
  Calendar,
  ChevronDown,
  TrendingUp,
  Clock,
  ShieldCheck,
  DollarSign,
  AlertTriangle,
} from "lucide-react";
import {
  trafficApi,
  suppliersApi,
  customersApi,
  TrafficSummaryRecord,
  TrafficMessageRecord,
  TrafficDetailRecord,
  SupplierRecord,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { MessageDetailDrawer } from "@/components/switching/message-detail-drawer";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";

function TrafficContent() {
  const [messages, setMessages] = useState<TrafficMessageRecord[]>([]);
  const [summary, setSummary] = useState<TrafficSummaryRecord | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; companyName?: string; customerCode?: string }>>([]);
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });

  const table = useServerTable({
    defaultLimit: 25,
    defaultFilters: { customerId: "ALL", supplierId: "ALL", status: "ALL" },
  });

  // Load summary and filter options
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, supRes, custRes] = await Promise.allSettled([
        trafficApi.getSummary("24h"),
        suppliersApi.list(),
        customersApi.list(),
      ]);

      if (sumRes.status === "fulfilled" && sumRes.value.success) {
        setSummary(sumRes.value.data);
      }
      if (supRes.status === "fulfilled" && supRes.value.success) {
        const sups = (supRes.value.data as any)?.items || (supRes.value.data as any) || [];
        setSuppliers(sups);
      }
      if (custRes.status === "fulfilled" && custRes.value.success) {
        const cList = (custRes.value.data as any)?.items || custRes.value.data || [];
        setCustomers(cList);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load traffic metadata");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load Paginated Messages
  const fetchMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      const res = await trafficApi.getMessages({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        status: table.queryParams.filters.status !== "ALL" ? table.queryParams.filters.status : undefined,
        customerId: table.queryParams.filters.customerId !== "ALL" ? table.queryParams.filters.customerId : undefined,
        supplierId: table.queryParams.filters.supplierId !== "ALL" ? table.queryParams.filters.supplierId : undefined,
        search: table.queryParams.search || undefined,
      });

      if (res.success && res.data) {
        setMessages(res.data.items || []);
        if (res.data.meta) {
          setPagination({
            page: table.queryParams.page,
            limit: table.queryParams.limit,
            total: res.data.meta.total || 0,
            totalPages: res.data.meta.totalPages || 1,
          });
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to fetch traffic messages");
    } finally {
      setLoadingMessages(false);
    }
  }, [table.queryParams]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Export CSV
  const exportCsv = () => {
    if (messages.length === 0) {
      toast.error("No traffic logs to export");
      return;
    }

    const headers = [
      "Message ID",
      "Timestamp",
      "Customer",
      "Sender ID",
      "Destination",
      "Country",
      "Operator",
      "Route Rule",
      "Supplier",
      "Attempts",
      "Status",
      "Latency (ms)",
      "Cost ($)",
      "Price ($)",
    ];

    const rows = messages.map((m) => [
      m.messageId,
      m.timestamp,
      `"${m.customerName}"`,
      `"${m.senderId}"`,
      `"${m.destination}"`,
      `"${m.country}"`,
      `"${m.operator}"`,
      `"${m.routeRuleName}"`,
      `"${m.supplierName}"`,
      m.attemptsCount,
      m.status,
      m.latencyMs,
      Number(m.cost || 0).toFixed(4),
      Number(m.price || 0).toFixed(4),
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `revox_sms_traffic_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Exported traffic logs to CSV file");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              SMS Traffic Management & Switching Logs
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              {pagination.total} Total Records
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Deep packet inspection, message lifecycle auditing, supplier response times, and billing records
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={fetchMessages} variant="outline" size="sm" disabled={loadingMessages}>
            <RotateCw className={`w-3.5 h-3.5 ${loadingMessages ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>

          <Button onClick={exportCsv} variant="outline" size="sm">
            <Download className="w-3.5 h-3.5" />
            <span>Export CDR CSV</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs">
          <Card className="p-3 bg-white border-l-4 border-l-blue-600">
            <span className="text-[10px] text-slate-400 uppercase block">24h Traffic Volume</span>
            <strong className="text-base font-sans font-bold text-slate-900">{formatNumber(summary.totalMessages)}</strong>
            <span className="text-[10px] text-slate-500 block mt-0.5">{summary.activeTps} TPS Active</span>
          </Card>

          <Card className="p-3 bg-white border-l-4 border-l-emerald-600">
            <span className="text-[10px] text-slate-400 uppercase block">Delivery Rate (ASR)</span>
            <strong className="text-base font-sans font-bold text-emerald-700">{summary.deliveryRate}%</strong>
            <span className="text-[10px] text-slate-500 block mt-0.5">{formatNumber(summary.deliveredMessages)} delivered</span>
          </Card>

          <Card className="p-3 bg-white border-l-4 border-l-amber-500">
            <span className="text-[10px] text-slate-400 uppercase block">Failover Rate</span>
            <strong className="text-base font-sans font-bold text-amber-700">{summary.failoverRate}%</strong>
            <span className="text-[10px] text-slate-500 block mt-0.5">Dynamic Standby Rerouted</span>
          </Card>

          <Card className="p-3 bg-white border-l-4 border-l-purple-600">
            <span className="text-[10px] text-slate-400 uppercase block">Avg Upstream Latency</span>
            <strong className="text-base font-sans font-bold text-purple-700">{summary.avgLatencyMs} ms</strong>
            <span className="text-[10px] text-slate-500 block mt-0.5">Roundtrip Carrier Ack</span>
          </Card>

          <Card className="p-3 bg-white border-l-4 border-l-emerald-600">
            <span className="text-[10px] text-slate-400 uppercase block">24h Gross Margin</span>
            <strong className="text-base font-sans font-bold text-emerald-700">${Number(summary.grossProfit || 0).toFixed(2)}</strong>
            <span className="text-[10px] text-slate-500 block mt-0.5">${Number(summary.totalRevenue || 0).toFixed(2)} rev</span>
          </Card>
        </div>
      )}

      {/* Traffic Table */}
      <Card className="overflow-hidden">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search MsgID, Destination, Sender..."
          filters={[
            {
              key: "customerId",
              label: "Customer",
              value: table.filters.customerId,
              options: [
                { label: "All Customers", value: "ALL" },
                ...customers.map((c) => ({
                  label: c.companyName || c.customerCode || c.id,
                  value: c.id,
                })),
              ],
              onChange: (v) => table.setFilter("customerId", v),
            },
            {
              key: "supplierId",
              label: "Supplier",
              value: table.filters.supplierId,
              options: [
                { label: "All Suppliers", value: "ALL" },
                ...suppliers.map((s) => ({
                  label: `${s.name} (${s.protocol})`,
                  value: s.id,
                })),
              ],
              onChange: (v) => table.setFilter("supplierId", v),
            },
            {
              key: "status",
              label: "Status",
              value: table.filters.status,
              options: [
                { label: "All Statuses", value: "ALL" },
                { label: "DELIVERED", value: "DELIVERED" },
                { label: "SUBMITTED", value: "SUBMITTED" },
                { label: "FAILED", value: "FAILED" },
                { label: "QUEUED", value: "QUEUED" },
              ],
              onChange: (v) => table.setFilter("status", v),
            },
          ]}
          hasActiveFilters={table.hasActiveFilters}
          onResetFilters={table.resetFilters}
        />
        {loadingMessages ? (
          <div className="p-12 text-center font-mono text-xs text-slate-500 space-y-3">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600 mx-auto" />
            <p>Loading wholesale SMS traffic logs, please wait...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="p-12 text-center font-mono text-xs text-slate-500 space-y-2">
            <Layers className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-700">No Traffic Messages Found</p>
            <p className="text-[11px] text-slate-400">
              No message logs match your search criteria. Submit messages through HTTP API or SMPP to monitor live logs.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3">Message ID & Time</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Customer</TableHead>
                  <TableHead className="py-2.5 px-3">Sender ID</TableHead>
                  <TableHead className="py-2.5 px-3">Destination (MSISDN)</TableHead>
                  <TableHead className="py-2.5 px-3">Country / Operator</TableHead>
                  <TableHead className="py-2.5 px-3">Selected Route</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Carrier</TableHead>
                  <TableHead className="py-2.5 px-3">Attempts</TableHead>
                  <TableHead className="py-2.5 px-3">Latency</TableHead>
                  <TableHead className="py-2.5 px-3">Rate Deck</TableHead>
                  <TableHead className="py-2.5 px-3">Status</TableHead>
                  <TableHead className="py-2.5 px-3 text-right font-sans">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {messages.map((m) => (
                  <TableRow key={m.id} className="hover:bg-slate-50 transition-colors">
                    <TableCell className="py-2.5 px-3">
                      <span className="font-bold text-blue-600 block">{m.messageId}</span>
                      <span className="text-[10px] text-slate-400">{m.timestamp ? m.timestamp.slice(11, 19) : ""}</span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-sans font-semibold text-slate-800">
                      {m.customerName}
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-bold text-slate-900">
                      {m.senderId}
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-bold text-slate-800">
                      {m.destination}
                    </TableCell>

                    <TableCell className="py-2.5 px-3">
                      <span className="font-semibold text-slate-900 block">{m.country}</span>
                      <span className="text-[10px] text-slate-400">{m.operator}</span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-slate-700">
                      {m.routeRuleName}
                      {m.routeGroupName && (
                        <span className="block text-[10px] text-purple-600 font-mono">({m.routeGroupName})</span>
                      )}
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-sans font-medium text-slate-900">
                      {m.supplierName}
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          m.attemptsCount > 1 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {m.attemptsCount} {m.attemptsCount > 1 ? "(Failover)" : ""}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-slate-700">
                      {m.latencyMs} ms
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-[10px]">
                      <span className="text-slate-500">Sell: ${Number(m.price || 0).toFixed(4)}</span>
                      <span className="block text-emerald-700 font-bold">Cost: ${Number(m.cost || 0).toFixed(4)}</span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={m.status} />
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-right font-sans">
                      <Button
                        onClick={async () => {
                          try {
                            const res = await trafficApi.getMessageDetails(m.id);
                            if (res.success && res.data) {
                              setSelectedMessage(res.data);
                            } else {
                              setSelectedMessage(m);
                            }
                          } catch {
                            setSelectedMessage(m);
                          }
                        }}
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination Footer */}
        <DataTablePagination
          pagination={pagination}
          onPageChange={table.setPage}
          onLimitChange={table.setLimit}
          loading={loadingMessages}
        />
      </Card>

      {/* Message Detail Inspection Drawer */}
      <MessageDetailDrawer
        message={selectedMessage}
        onClose={() => setSelectedMessage(null)}
      />
    </div>
  );
}

export default function TrafficPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading traffic...</div>}>
      <TrafficContent />
    </Suspense>
  );
}
