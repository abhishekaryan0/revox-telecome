"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  Globe,
  Plus,
  Server,
  Zap,
  Activity,
  ArrowRightLeft,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCw,
  Loader2,
  Trash2,
  Edit2,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { CountrySelect } from "@/components/reference/standardized-selects";
import { StatCard } from "@/components/ui/stat-card";
import { Modal } from "@/components/ui/modal";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { suppliersApi, type SupplierRecord, type SupplierStats, ApiClientError } from "@/lib/api-client";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableSortableHead } from "@/components/data-table/DataTableSortableHead";

const DAILY_LIMIT_PRESETS: Array<{ label: string; min: number; max: number }> = [
  { label: "Unlimited", min: 0, max: 0 },
  { label: "50 – 100", min: 50, max: 100 },
  { label: "100 – 130", min: 100, max: 130 },
  { label: "100 – 250", min: 100, max: 250 },
  { label: "250 – 500", min: 250, max: 500 },
  { label: "500 – 1,000", min: 500, max: 1000 },
];

function DailyLimitRangeCard({
  minVal,
  maxVal,
  onChange,
}: {
  minVal: number;
  maxVal: number;
  onChange: (minVal: number, maxVal: number) => void;
}) {
  const safeMin = Math.max(0, Number(minVal) || 0);
  const safeMax = Math.max(0, Number(maxVal) || 0);

  const badgeText =
    safeMax <= 0
      ? "Unlimited"
      : safeMin > 0 && safeMin < safeMax
      ? `${formatNumber(safeMin)} – ${formatNumber(safeMax)} / day`
      : `${formatNumber(safeMax)} / day`;

  return (
    <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5 font-mono">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-slate-800 font-sans block">
            Daily SMS Limit Range
          </span>
          <span className="text-[10px] text-slate-500 font-sans">
            Set 0 for unlimited, or a daily cap / range (deterministically varied per day).
          </span>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
            safeMax <= 0
              ? "bg-slate-200 text-slate-700"
              : "bg-indigo-100 text-indigo-800 border border-indigo-200"
          }`}
        >
          {badgeText}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] text-slate-600 font-semibold mb-1">
            Min SMS / day
          </label>
          <Input
            type="number"
            min={0}
            value={safeMin}
            onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0), safeMax)}
            className="w-full h-8 text-xs bg-white"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-600 font-semibold mb-1">
            Max SMS / day
          </label>
          <Input
            type="number"
            min={0}
            value={safeMax}
            onChange={(e) => onChange(safeMin, Math.max(0, Number(e.target.value) || 0))}
            className="w-full h-8 text-xs bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {DAILY_LIMIT_PRESETS.map((preset) => {
          const active = safeMin === preset.min && safeMax === preset.max;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.min, preset.max)}
              className={`px-2 py-1 rounded text-[10px] border transition-colors ${
                active
                  ? "bg-slate-900 text-white border-slate-900 font-bold"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SuppliersContent() {
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [stats, setStats] = useState<SupplierStats>({
    totalSuppliers: 0,
    activeSuppliers: 0,
    totalBalance: 0,
    totalDailyTraffic: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "createdAt",
    defaultFilters: { protocol: "ALL", status: "ALL" },
  });
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRecord | null>(null);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create Form State
  const [formData, setFormData] = useState({
    name: "",
    country: "Nepal",
    protocol: "HTTP" as "HTTP" | "SMPP",
    endpoint: "https://api.nepalsms.net/v2/sms/bulk",
    apiBaseUrl: "https://api.nepalsms.net/v2",
    dlrCallbackUrl: "https://api.revoxtelecom.com/v1/supplier/dlr",
    authType: "API_KEY" as "API_KEY" | "BEARER" | "BASIC" | "SMPP_CREDENTIALS" | "QUERY_PARAM" | "CUSTOM",
    username: "revoxtelecom_gw",
    password: "",
    apiKey: "",
    defaultSenderId: "REVOX",
    costPerSms: 0.0092,
    currency: "USD",
    balance: 10000,
    tpsLimit: 200,
    dailyMessageLimitMin: 0,
    dailyMessageLimit: 0,
    timeoutMs: 3500,
    retryCount: 3,
    status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "SUSPENDED" | "MAINTENANCE",
  });

  // Edit Form State
  const [editFormData, setEditFormData] = useState({
    name: "",
    country: "",
    protocol: "HTTP" as "HTTP" | "SMPP",
    endpoint: "",
    apiBaseUrl: "",
    dlrCallbackUrl: "",
    authType: "API_KEY" as "API_KEY" | "BEARER" | "BASIC" | "SMPP_CREDENTIALS" | "QUERY_PARAM" | "CUSTOM",
    username: "",
    password: "",
    apiKey: "",
    defaultSenderId: "REVOX",
    costPerSms: 0.01,
    currency: "USD",
    balance: 0,
    tpsLimit: 100,
    dailyMessageLimitMin: 0,
    dailyMessageLimit: 0,
    timeoutMs: 3500,
    retryCount: 3,
    status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "SUSPENDED" | "MAINTENANCE",
  });

  const fetchSuppliers = useCallback(async () => {
    try {
      const res = await suppliersApi.list({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        search: table.queryParams.search || undefined,
        protocol: table.queryParams.filters.protocol !== "ALL" ? table.queryParams.filters.protocol : undefined,
        status: table.queryParams.filters.status !== "ALL" ? table.queryParams.filters.status : undefined,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        startDate: table.queryParams.startDate || undefined,
        endDate: table.queryParams.endDate || undefined,
        signal: table.getAbortSignal(),
      });

      if (res.success && res.data) {
        setSuppliers(res.data.items);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const message = err instanceof ApiClientError ? err.message : "Failed to load suppliers from backend";
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchSuppliers();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Please enter a supplier name");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await suppliersApi.create({
        name: formData.name.trim(),
        country: formData.country.trim(),
        protocol: formData.protocol,
        endpoint: formData.endpoint.trim(),
        apiBaseUrl: formData.apiBaseUrl.trim() || undefined,
        dlrCallbackUrl: formData.dlrCallbackUrl.trim() || undefined,
        authType: formData.authType,
        username: formData.username.trim() || undefined,
        password: formData.password.trim() || undefined,
        apiKey: formData.apiKey.trim() || undefined,
        defaultSenderId: formData.defaultSenderId.trim() || "REVOX",
        costPerSms: Number(formData.costPerSms) || 0.01,
        currency: formData.currency,
        balance: Number(formData.balance) || 0,
        tpsLimit: Number(formData.tpsLimit) || 100,
        dailyMessageLimitMin:
          Number(formData.dailyMessageLimitMin) > 0 ? Number(formData.dailyMessageLimitMin) : null,
        dailyMessageLimit:
          Number(formData.dailyMessageLimit) > 0 ? Number(formData.dailyMessageLimit) : null,
        timeoutMs: Number(formData.timeoutMs) || 3500,
        retryCount: Number(formData.retryCount) || 3,
        status: formData.status,
      });

      if (res.success) {
        toast.success(`Upstream Carrier '${res.data.name}' created!`, {
          description: `Assigned code: ${res.data.code}`,
        });
        setIsAddModalOpen(false);
        setFormData({
          name: "",
          country: "Nepal",
          protocol: "HTTP",
          endpoint: "https://api.nepalsms.net/v2/sms/bulk",
          apiBaseUrl: "https://api.nepalsms.net/v2",
          dlrCallbackUrl: "https://api.revoxtelecom.com/v1/supplier/dlr",
          authType: "API_KEY",
          username: "revoxtelecom_gw",
          password: "",
          apiKey: "",
          defaultSenderId: "REVOX",
          costPerSms: 0.0092,
          currency: "USD",
          balance: 10000,
          tpsLimit: 200,
          dailyMessageLimitMin: 0,
          dailyMessageLimit: 0,
          timeoutMs: 3500,
          retryCount: 3,
          status: "ACTIVE",
        });
        fetchSuppliers();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create supplier");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (sup: SupplierRecord) => {
    setEditingSupplier(sup);
    setEditFormData({
      name: sup.name,
      country: sup.country,
      protocol: sup.protocol,
      endpoint: sup.endpoint || "",
      apiBaseUrl: sup.apiBaseUrl || "",
      dlrCallbackUrl: sup.dlrCallbackUrl || "",
      authType: sup.authType,
      username: sup.username || "",
      password: "",
      apiKey: "",
      defaultSenderId: sup.defaultSenderId || "REVOX",
      costPerSms: 0.0092,
      currency: sup.defaultCurrency || "USD",
      balance: sup.balance,
      tpsLimit: sup.tpsLimit,
      dailyMessageLimitMin: sup.dailyMessageLimitMin ?? 0,
      dailyMessageLimit: sup.dailyMessageLimit ?? 0,
      timeoutMs: sup.timeoutMs,
      retryCount: sup.retryCount,
      status: sup.status,
    });
    setIsEditModalOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupplier) return;

    setIsSubmitting(true);
    try {
      const payload: any = {
        name: editFormData.name.trim(),
        country: editFormData.country.trim(),
        protocol: editFormData.protocol,
        endpoint: editFormData.endpoint.trim() || undefined,
        apiBaseUrl: editFormData.apiBaseUrl.trim() || undefined,
        dlrCallbackUrl: editFormData.dlrCallbackUrl.trim() || undefined,
        authType: editFormData.authType,
        username: editFormData.username.trim() || undefined,
        defaultSenderId: editFormData.defaultSenderId.trim() || undefined,
        currency: editFormData.currency,
        balance: Number(editFormData.balance) || undefined,
        tpsLimit: Number(editFormData.tpsLimit) || undefined,
        dailyMessageLimitMin:
          Number(editFormData.dailyMessageLimitMin) > 0
            ? Number(editFormData.dailyMessageLimitMin)
            : null,
        dailyMessageLimit:
          Number(editFormData.dailyMessageLimit) > 0
            ? Number(editFormData.dailyMessageLimit)
            : null,
        timeoutMs: Number(editFormData.timeoutMs) || undefined,
        retryCount: Number(editFormData.retryCount) || undefined,
        status: editFormData.status,
      };

      if (editFormData.password.trim()) {
        payload.password = editFormData.password.trim();
      }
      if (editFormData.apiKey.trim()) {
        payload.apiKey = editFormData.apiKey.trim();
      }

      const res = await suppliersApi.update(editingSupplier.id, payload);
      if (res.success) {
        toast.success(`Supplier '${res.data.name}' updated successfully!`);
        setIsEditModalOpen(false);
        setEditingSupplier(null);
        fetchSuppliers();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update supplier");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (sup: SupplierRecord) => {
    if (!confirm(`Are you sure you want to permanently delete supplier ${sup.name} (${sup.code})?`)) {
      return;
    }

    try {
      await suppliersApi.remove(sup.id);
      toast.success("Supplier deleted", {
        description: `${sup.name} was removed from the switching database.`,
      });
      fetchSuppliers();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete supplier");
    }
  };

  const handlePing = async (id: string, name: string) => {
    setPingingId(id);
    try {
      const res = await suppliersApi.testConnection(id);
      if (res.data?.success) {
        toast.success(`Heartbeat ping to ${name} successful!`, {
          description: `Upstream response: ${res.data.status} in ${res.data.latencyMs}ms latency`,
        });
      } else {
        toast.warning(`Ping to ${name}: ${res.data?.status || "Degraded"}`, {
          description: res.data?.message || "Upstream returned non-200 or connection error",
        });
      }
      fetchSuppliers();
    } catch (err: any) {
      toast.error(`Heartbeat to ${name} failed`, {
        description: err?.message || "Connection timed out",
      });
    } finally {
      setPingingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Upstream Supplier & Gateway Carriers
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              {stats.totalSuppliers} Upstream Links
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Database-connected upstream carrier switching routes &bull; EJOIN EIMS, Nepal Direct, and Tier-1 interconnects
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-8 text-xs font-mono"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => setIsAddModalOpen(true)}
            size="sm"
            className="h-8 text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>Add Upstream Supplier</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <StatCard
          title="Active Interconnects"
          value={`${stats.activeSuppliers} / ${stats.totalSuppliers}`}
          subtitle="Connected Carrier Nodes"
          icon={Globe}
          highlightColor="emerald"
        />
        <StatCard
          title="Total Upstream Balance"
          value={formatCurrency(stats.totalBalance)}
          subtitle="Prepaid Carrier Deposits"
          icon={DollarSign}
          highlightColor="blue"
        />
        <StatCard
          title="Daily Dispatched SMS"
          value={formatNumber(stats.totalDailyTraffic)}
          subtitle="Upstream Termination"
          icon={Activity}
          highlightColor="amber"
        />
        <StatCard
          title="Avg Upstream Success"
          value="99.2%"
          subtitle="DLR DELIVRD Ack Rate"
          icon={CheckCircle2}
          highlightColor="purple"
        />
      </div>

      {/* Suppliers Table */}
      <Card className="overflow-hidden">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search supplier, country, code..."
          filters={[
            {
              key: "protocol",
              label: "Protocol",
              value: table.filters.protocol,
              options: [
                { label: "All Protocols", value: "ALL" },
                { label: "HTTP API Providers", value: "HTTP" },
                { label: "SMPP Server Links", value: "SMPP" },
              ],
              onChange: (v) => table.setFilter("protocol", v),
            },
            {
              key: "status",
              label: "Status",
              value: table.filters.status,
              options: [
                { label: "All Statuses", value: "ALL" },
                { label: "Active", value: "ACTIVE" },
                { label: "Inactive", value: "INACTIVE" },
                { label: "Suspended", value: "SUSPENDED" },
                { label: "Maintenance", value: "MAINTENANCE" },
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
        <div className="overflow-x-auto">
          <Table className="w-full text-xs text-left font-mono text-[11px]">
            <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
              <TableRow>
                <DataTableSortableHead
                  label="Supplier Name & ID"
                  field="name"
                  sortBy={table.sortBy}
                  sortOrder={table.sortOrder}
                  onSort={table.toggleSort}
                  className="py-2.5 px-3 font-sans"
                />
                <TableHead className="py-2.5 px-3">Country</TableHead>
                <TableHead className="py-2.5 px-3">Protocol</TableHead>
                <TableHead className="py-2.5 px-3">Endpoint</TableHead>
                <TableHead className="py-2.5 px-3">Link Status</TableHead>
                <TableHead className="py-2.5 px-3">Latency</TableHead>
                <TableHead className="py-2.5 px-3">Live TPS</TableHead>
                <TableHead className="py-2.5 px-3">Daily SMS</TableHead>
                <TableHead className="py-2.5 px-3">Delivery Rate</TableHead>
                <TableHead className="py-2.5 px-3">Prepaid Balance</TableHead>
                <TableHead className="py-2.5 px-3 text-right font-sans">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={11} className="py-8 text-center text-slate-500 font-sans">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    Loading upstream carrier registry, please wait...
                  </TableCell>
                </TableRow>
              ) : suppliers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="py-8 text-center text-slate-500 font-sans">
                    No upstream suppliers found matching your filter.
                  </TableCell>
                </TableRow>
              ) : (
                suppliers.map((sup) => (
                  <TableRow key={sup.id} className="hover:bg-slate-50/80 transition">
                    <TableCell className="py-2.5 px-3 font-sans">
                      <Link
                        href={`/suppliers/${sup.id}`}
                        className="font-bold text-blue-600 hover:underline block"
                      >
                        {sup.name}
                      </Link>
                      <span className="text-[10px] text-slate-400 font-mono">{sup.code}</span>
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-700">{sup.country}</TableCell>
                    <TableCell className="py-2.5 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          sup.protocol === "HTTP"
                            ? "bg-cyan-100 text-cyan-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {sup.protocol}
                      </span>
                    </TableCell>
                    <TableCell
                      className="py-2.5 px-3 text-slate-600 max-w-[170px] truncate"
                      title={sup.endpoint || sup.apiBaseUrl || "Not configured"}
                    >
                      {sup.endpoint || sup.apiBaseUrl || "Not configured"}
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={sup.connectionStatus} />
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-800 font-bold">{sup.latencyMs}ms</TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-900 font-bold">{sup.currentTps} TPS</TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-700">
                      <div>{formatNumber(sup.dailyTraffic)}</div>
                      {sup.dailyMessageLimit && sup.dailyMessageLimit > 0 ? (
                        <div className="text-[10px] font-mono text-indigo-700">
                          Cap:{" "}
                          {sup.dailyMessageLimitMin &&
                          sup.dailyMessageLimitMin > 0 &&
                          sup.dailyMessageLimitMin < sup.dailyMessageLimit
                            ? `${formatNumber(sup.dailyMessageLimitMin)}–${formatNumber(sup.dailyMessageLimit)}`
                            : formatNumber(sup.dailyMessageLimit)}
                          /day
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-emerald-600 font-bold">
                      {sup.deliverySuccessRate.toFixed(1)}%
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-bold text-slate-900">
                      {formatCurrency(sup.balance, sup.defaultCurrency)}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-right font-sans">
                      <div className="flex items-center justify-end gap-1 font-sans">
                        <Button
                          onClick={() => handlePing(sup.id, sup.name)}
                          disabled={pingingId === sup.id}
                          variant="secondary"
                          size="xs"
                          className="h-7 px-2 text-[10px]"
                          title="Heartbeat Ping Upstream"
                        >
                          <RotateCw
                            className={`w-3 h-3 mr-1 ${pingingId === sup.id ? "animate-spin" : ""}`}
                          />
                          <span>Ping</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => openEditModal(sup)}
                          className="h-7 px-2 text-[10px] text-slate-600 hover:text-slate-900"
                          title="Edit Supplier"
                        >
                          <Edit2 className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleDelete(sup)}
                          className="h-7 px-2 text-[10px] text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                          title="Delete Supplier"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <DataTablePagination
          pagination={pagination}
          onPageChange={table.setPage}
          onLimitChange={table.setLimit}
          loading={isLoading}
        />
      </Card>

      {/* Add Supplier Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Configure Upstream SMS Supplier"
        subtitle="Establish connection to carrier, aggregators, or EJOIN EIMS gateway"
        maxWidth="xl"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs font-sans p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Supplier Name *</label>
              <Input
                type="text"
                placeholder="e.g. EJOIN EIMS Gateway"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full"
                required
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Country / Region</label>
              <CountrySelect
                includeInternational
                value={formData.country}
                onChange={(val) => setFormData({ ...formData, country: val })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Protocol</label>
              <Select
                value={formData.protocol}
                onValueChange={(v) => setFormData({ ...formData, protocol: v as any })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HTTP">HTTP REST API</SelectItem>
                  <SelectItem value="SMPP">SMPP Server Client</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Auth Type</label>
              <Select
                value={formData.authType}
                onValueChange={(v) => setFormData({ ...formData, authType: v as any })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="API_KEY">API Key Header</SelectItem>
                  <SelectItem value="QUERY_PARAM">Query Param (EJOIN)</SelectItem>
                  <SelectItem value="BEARER">Bearer JWT</SelectItem>
                  <SelectItem value="BASIC">Basic Auth</SelectItem>
                  <SelectItem value="SMPP_CREDENTIALS">SMPP Bind Auth</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Initial Balance ($)</label>
              <Input
                type="number"
                step="0.01"
                value={formData.balance}
                onChange={(e) => setFormData({ ...formData, balance: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>

          <div className="font-mono">
            <label className="block text-slate-600 font-semibold mb-1">API Base URL / Host *</label>
            <Input
              type="text"
              placeholder="http://127.0.0.1:20003 or https://api.nepalsms.net/v2"
              value={formData.apiBaseUrl}
              onChange={(e) => setFormData({ ...formData, apiBaseUrl: e.target.value })}
              className="w-full"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Auth Username / Account</label>
              <Input
                type="text"
                placeholder="e.g. chenkc or revoxtelecom_gw"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Auth Password / Secret</label>
              <Input
                type="password"
                placeholder="••••••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">TPS Limit</label>
              <Input
                type="number"
                value={formData.tpsLimit}
                onChange={(e) => setFormData({ ...formData, tpsLimit: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Timeout (ms)</label>
              <Input
                type="number"
                value={formData.timeoutMs}
                onChange={(e) => setFormData({ ...formData, timeoutMs: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Default Sender ID</label>
              <Input
                type="text"
                value={formData.defaultSenderId}
                onChange={(e) => setFormData({ ...formData, defaultSenderId: e.target.value })}
                className="w-full"
              />
            </div>
          </div>

          <DailyLimitRangeCard
            minVal={formData.dailyMessageLimitMin}
            maxVal={formData.dailyMessageLimit}
            onChange={(minVal, maxVal) =>
              setFormData({ ...formData, dailyMessageLimitMin: minVal, dailyMessageLimit: maxVal })
            }
          />

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              variant="outline"
              size="sm"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> Saving...
                </>
              ) : (
                "Save Supplier Link"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Supplier Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Upstream Carrier"
        subtitle={`Update configuration and parameters for ${editingSupplier?.name || ""}`}
        maxWidth="xl"
      >
        <form onSubmit={handleUpdate} className="space-y-4 text-xs font-sans p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Supplier Name *</label>
              <Input
                type="text"
                required
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Country / Region</label>
              <CountrySelect
                includeInternational
                value={editFormData.country}
                onChange={(val) => setEditFormData({ ...editFormData, country: val })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Protocol</label>
              <Select
                value={editFormData.protocol}
                onValueChange={(v) => setEditFormData({ ...editFormData, protocol: v as any })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HTTP">HTTP REST API</SelectItem>
                  <SelectItem value="SMPP">SMPP Server Client</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Auth Type</label>
              <Select
                value={editFormData.authType}
                onValueChange={(v) => setEditFormData({ ...editFormData, authType: v as any })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="API_KEY">API Key Header</SelectItem>
                  <SelectItem value="QUERY_PARAM">Query Param (EJOIN)</SelectItem>
                  <SelectItem value="BEARER">Bearer JWT</SelectItem>
                  <SelectItem value="BASIC">Basic Auth</SelectItem>
                  <SelectItem value="SMPP_CREDENTIALS">SMPP Bind Auth</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Prepaid Balance ($)</label>
              <Input
                type="number"
                step="0.01"
                value={editFormData.balance}
                onChange={(e) => setEditFormData({ ...editFormData, balance: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>

          <div className="font-mono">
            <label className="block text-slate-600 font-semibold mb-1">API Base URL / Host</label>
            <Input
              type="text"
              value={editFormData.apiBaseUrl}
              onChange={(e) => setEditFormData({ ...editFormData, apiBaseUrl: e.target.value })}
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Auth Username</label>
              <Input
                type="text"
                value={editFormData.username}
                onChange={(e) => setEditFormData({ ...editFormData, username: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Reset Password / Key (Optional)</label>
              <Input
                type="password"
                placeholder="Leave blank to keep existing"
                value={editFormData.password}
                onChange={(e) => setEditFormData({ ...editFormData, password: e.target.value })}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">TPS Limit</label>
              <Input
                type="number"
                value={editFormData.tpsLimit}
                onChange={(e) => setEditFormData({ ...editFormData, tpsLimit: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Account Status</label>
              <Select
                value={editFormData.status}
                onValueChange={(v) => setEditFormData({ ...editFormData, status: v as any })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                  <SelectItem value="SUSPENDED">SUSPENDED</SelectItem>
                  <SelectItem value="MAINTENANCE">MAINTENANCE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Default Sender ID</label>
              <Input
                type="text"
                value={editFormData.defaultSenderId}
                onChange={(e) => setEditFormData({ ...editFormData, defaultSenderId: e.target.value })}
                className="w-full"
              />
            </div>
          </div>

          <DailyLimitRangeCard
            minVal={editFormData.dailyMessageLimitMin}
            maxVal={editFormData.dailyMessageLimit}
            onChange={(minVal, maxVal) =>
              setEditFormData({
                ...editFormData,
                dailyMessageLimitMin: minVal,
                dailyMessageLimit: maxVal,
              })
            }
          />

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              variant="outline"
              size="sm"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function SuppliersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading suppliers...</div>}>
      <SuppliersContent />
    </Suspense>
  );
}
