"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  Terminal,
  Plus,
  Radio,
  Copy,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ShieldAlert,
  KeyRound,
  RefreshCw,
  Loader2,
  Eye,
  EyeOff,
  Trash2,
  Lock,
  Globe,
  Sliders,
  Server,
} from "lucide-react";
import {
  customersApi,
  smppAccountsApi,
  type CustomerSmppAccountRecord,
  type CustomerRecord,
  type SmppServerStatus,
  ApiClientError,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/utils";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableSortableHead } from "@/components/data-table/DataTableSortableHead";

function SmppAccountsContent() {
  const [accounts, setAccounts] = useState<CustomerSmppAccountRecord[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [serverStatus, setServerStatus] = useState<SmppServerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "createdAt",
    defaultFilters: { status: "ALL" },
  });

  // One-time credential reveal modal
  const [revealedCreds, setRevealedCreds] = useState<{
    customerName: string;
    systemId: string;
    accountCode: string;
    password: string;
    bindType: string;
    host: string;
    port: number;
    title: string;
  } | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    customerId: "",
    accountName: "",
    systemId: "",
    password: "",
    bindType: "Transceiver" as "Transceiver" | "Transmitter" | "Receiver" | "All",
    smppVersion: "3.4",
    systemType: "SMS",
    addressTon: 0,
    addressNpi: 0,
    maxSessions: 2,
    tpsLimit: 50,
    ipWhitelistEnabled: false,
    allowedIps: "",
    allowedSenderIds: "",
    allowedDestinations: "",
    mtEnabled: true,
    moEnabled: false,
    dlrEnabled: true,
    notes: "",
  });

  const [showPassword, setShowPassword] = useState(false);

  // Fetch Customers and Server Status once on mount
  useEffect(() => {
    Promise.all([
      customersApi.list({ limit: 100 }),
      smppAccountsApi.getServerStatus().catch(() => null),
    ])
      .then(([custRes, srvRes]) => {
        if (custRes.data) {
          const activeCusts = custRes.data.items || [];
          setCustomers(activeCusts);
          if (activeCusts.length > 0 && !formData.customerId) {
            setFormData((prev) => ({ ...prev, customerId: activeCusts[0].id }));
          }
        }
        if (srvRes?.data) {
          setServerStatus(srvRes.data);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch Accounts from database
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const accRes = await smppAccountsApi.list({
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

      if (accRes.data) {
        setAccounts(accRes.data.items || []);
        if (accRes.data.pagination) {
          setPagination(accRes.data.pagination);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const msg = err instanceof ApiClientError ? err.message : "Failed to load SMPP accounts";
        console.error(err);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchData();
  };

  // Auto-generate suggested System ID when customer or account name changes
  const handleCustomerChange = (customerId: string) => {
    const cust = customers.find((c) => c.id === customerId);
    const baseCode = (cust?.customerCode || cust?.displayName || "cust")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 8);
    const autoSysId = `${baseCode}_trx_01`.slice(0, 16);
    setFormData((prev) => ({
      ...prev,
      customerId,
      systemId: prev.systemId || autoSysId,
      accountName: prev.accountName || `${cust?.displayName || "Customer"} SMPP Primary`,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerId) {
      toast.error("Please select a customer company");
      return;
    }
    if (!formData.accountName.trim()) {
      toast.error("Please enter an Account Name");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await smppAccountsApi.create({
        customerId: formData.customerId,
        accountName: formData.accountName.trim(),
        systemId: formData.systemId.trim() || undefined,
        password: formData.password.trim() || undefined,
        bindType: formData.bindType,
        smppVersion: formData.smppVersion,
        systemType: formData.systemType.trim() || undefined,
        addressTon: Number(formData.addressTon),
        addressNpi: Number(formData.addressNpi),
        maxSessions: Number(formData.maxSessions),
        tpsLimit: Number(formData.tpsLimit),
        ipWhitelistEnabled: formData.ipWhitelistEnabled,
        allowedIps: formData.allowedIps
          ? formData.allowedIps.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined,
        allowedSenderIds: formData.allowedSenderIds
          ? formData.allowedSenderIds.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined,
        allowedDestinations: formData.allowedDestinations
          ? formData.allowedDestinations.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined,
        mtEnabled: formData.mtEnabled,
        moEnabled: formData.moEnabled,
        dlrEnabled: formData.dlrEnabled,
        notes: formData.notes.trim() || undefined,
      });

      if (res.data) {
        const selectedCust = customers.find((c) => c.id === formData.customerId);
        setRevealedCreds({
          customerName: selectedCust?.displayName || "Customer",
          systemId: res.data.account.systemId,
          accountCode: res.data.account.accountCode,
          password: res.data.generatedPassword,
          bindType: res.data.account.bindType,
          host: "smpp.revoxtelecom.com",
          port: 2775,
          title: "SMPP Account Provisioned Successfully",
        });

        toast.success(`SMPP Account '${res.data.account.systemId}' provisioned!`);
        setIsCreateModalOpen(false);
        // Reset form
        setFormData({
          customerId: customers[0]?.id || "",
          accountName: "",
          systemId: "",
          password: "",
          bindType: "Transceiver",
          smppVersion: "3.4",
          systemType: "SMS",
          addressTon: 0,
          addressNpi: 0,
          maxSessions: 2,
          tpsLimit: 50,
          ipWhitelistEnabled: false,
          allowedIps: "",
          allowedSenderIds: "",
          allowedDestinations: "",
          mtEnabled: true,
          moEnabled: false,
          dlrEnabled: true,
          notes: "",
        });
        fetchData();
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to provision SMPP account");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Password Rotation
  const handleRotatePassword = async (acc: CustomerSmppAccountRecord) => {
    if (
      !confirm(
        `Are you sure you want to rotate the SMPP password for System ID "${acc.systemId}" (${acc.customerName})?\n\nThe existing credentials will be immediately invalidated.`
      )
    ) {
      return;
    }

    try {
      const res = await smppAccountsApi.rotatePassword(acc.id);
      if (res.data) {
        setRevealedCreds({
          customerName: acc.customerName,
          systemId: acc.systemId,
          accountCode: acc.accountCode,
          password: res.data.generatedPassword,
          bindType: acc.bindType,
          host: acc.host,
          port: acc.port,
          title: "SMPP Password Rotated Successfully",
        });
        toast.success(`Rotated password for ${acc.systemId}!`);
        fetchData();
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to rotate SMPP password");
    }
  };

  // Toggle Status
  const handleToggleStatus = async (
    acc: CustomerSmppAccountRecord,
    status: "ACTIVE" | "INACTIVE" | "SUSPENDED"
  ) => {
    try {
      await smppAccountsApi.toggleStatus(acc.id, status);
      toast.success(`SMPP account ${acc.systemId} marked as ${status}`);
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to change account status");
    }
  };

  // Soft Delete
  const handleDelete = async (acc: CustomerSmppAccountRecord) => {
    if (!confirm(`Are you sure you want to delete SMPP account "${acc.systemId}"?`)) {
      return;
    }

    try {
      await smppAccountsApi.remove(acc.id);
      toast.success(`SMPP account ${acc.systemId} deleted`);
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to delete account");
    }
  };

  const copyConnectionSnippet = (acc: CustomerSmppAccountRecord) => {
    const text = `SMPP Host: ${acc.host}\nPort: ${acc.port}\nSystem ID: ${acc.systemId}\nBind Mode: ${acc.bindType}\nSMPP Version: ${acc.smppVersion}\nMax Sessions: ${acc.maxSessions}\nTPS: ${acc.tpsLimit}`;
    navigator.clipboard.writeText(text);
    toast.success("Copied SMPP configuration snippet to clipboard");
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Copied ${label} to clipboard`);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Wholesale Customer SMPP Account Management
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              POSTGRESQL AUDITED
            </span>
            <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded uppercase">
              STANDBY LISTENER
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Provision and manage SMPP v3.4 System IDs, credentials, bind permissions and session limits for downstream customer gateway platforms (e.g. EJOIN EIMS)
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

          <Button
            onClick={() => {
              if (customers.length > 0 && !formData.customerId) {
                handleCustomerChange(customers[0].id);
              }
              setIsCreateModalOpen(true);
            }}
            size="sm"
            className="h-8 text-xs font-mono"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>Provision SMPP System ID</span>
          </Button>
        </div>
      </div>

      {/* Honest Server & Ingress Status Banner */}
      <div className="bg-slate-900 text-slate-200 border border-slate-800 rounded-lg p-4 font-mono text-xs flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            <strong className="text-white text-sm">
              Revox Telecom SMPP Ingress Service
            </strong>
            <span className="text-[10px] bg-slate-800 text-amber-300 px-2 py-0.5 rounded border border-slate-700 uppercase font-bold">
              STANDBY / DAEMON PENDING
            </span>
          </div>
          <p className="text-slate-400 text-[11px] max-w-2xl leading-relaxed">
            Customer credentials, bind permissions, and session quotas are provisioned in PostgreSQL. Accounts are fully manageable and will become live once the SMPP TCP listener process is deployed on port 2775.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-slate-950 p-2.5 rounded border border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 block text-[10px]">HOST:</span>
            <strong className="text-blue-400">smpp.revoxtelecom.com</strong>
          </div>
          <div className="border-l border-slate-800 pl-3">
            <span className="text-slate-500 block text-[10px]">PORT:</span>
            <strong className="text-slate-300">2775</strong>
          </div>
          <div className="border-l border-slate-800 pl-3">
            <span className="text-slate-500 block text-[10px]">PROTO:</span>
            <span className="text-slate-300">SMPP v3.4</span>
          </div>
        </div>
      </div>

      {/* Search and Table Card */}
      <Card className="overflow-hidden">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search by System ID, customer or IP..."
          filters={[
            {
              key: "status",
              label: "Status",
              value: table.filters.status,
              options: [
                { label: "All Status", value: "ALL" },
                { label: "Active", value: "ACTIVE" },
                { label: "Pending", value: "PENDING" },
                { label: "Suspended", value: "SUSPENDED" },
                { label: "Inactive", value: "INACTIVE" },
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
            Loading SMPP accounts, please wait...
          </div>
        ) : accounts.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-sans space-y-3">
            <Terminal className="w-8 h-8 mx-auto text-slate-400 stroke-[1.5]" />
            <div className="text-sm font-semibold text-slate-700">No SMPP Accounts Provisioned</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Customer SMPP credentials will appear here once created. Use the button below to provision a customer SMPP System ID for their SMS gateway platform (e.g. EJOIN EIMS).
            </p>
            <Button
              onClick={() => {
                if (customers.length > 0 && !formData.customerId) {
                  handleCustomerChange(customers[0].id);
                }
                setIsCreateModalOpen(true);
              }}
              size="sm"
              className="mt-2 text-xs font-mono"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Provision SMPP System ID
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left">
              <TableHeader className="bg-slate-100 text-slate-600 font-mono text-[11px] uppercase border-b border-slate-200">
                <TableRow>
                  <DataTableSortableHead
                    label="System ID / Code"
                    field="systemId"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <TableHead className="py-2.5 px-3">Customer Company</TableHead>
                  <TableHead className="py-2.5 px-3">Host & Port</TableHead>
                  <TableHead className="py-2.5 px-3">Bind Type</TableHead>
                  <TableHead className="py-2.5 px-3">Sessions (Act/Max)</TableHead>
                  <DataTableSortableHead
                    label="TPS Limit"
                    field="tpsLimit"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <TableHead className="py-2.5 px-3">Whitelisted IPs</TableHead>
                  <DataTableSortableHead
                    label="Created / Last Conn"
                    field="createdAt"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <DataTableSortableHead
                    label="Status"
                    field="accountStatus"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <TableHead className="py-2.5 px-3 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 font-mono text-[11px]">
                {accounts.map((acc) => (
                  <TableRow key={acc.id} className="hover:bg-slate-50/80 transition">
                    {/* System ID */}
                    <TableCell className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-blue-600 block">{acc.systemId}</span>
                        <Button
                          onClick={() => copyToClipboard(acc.systemId, "System ID")}
                          variant="ghost"
                          size="icon-xs"
                          className="h-5 w-5 text-slate-400 hover:text-slate-600"
                          title="Copy System ID"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                      <span className="text-[10px] text-slate-400 block">{acc.accountCode}</span>
                    </TableCell>

                    {/* Customer */}
                    <TableCell className="py-2.5 px-3 font-sans">
                      <Link
                        href={`/customers/${acc.customerId}`}
                        className="font-semibold text-slate-800 hover:text-blue-600 hover:underline block"
                      >
                        {acc.customerName}
                      </Link>
                      {acc.companyName && (
                        <span className="text-[10px] text-slate-400 block font-mono">
                          {acc.companyName}
                        </span>
                      )}
                    </TableCell>

                    {/* Host & Port */}
                    <TableCell className="py-2.5 px-3 text-slate-700">
                      <span>{acc.host}:{acc.port}</span>
                      <span className="text-[10px] text-slate-400 block">v{acc.smppVersion}</span>
                    </TableCell>

                    {/* Bind Type */}
                    <TableCell className="py-2.5 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                        {acc.bindType}
                      </span>
                    </TableCell>

                    {/* Sessions */}
                    <TableCell className="py-2.5 px-3">
                      <span className="text-slate-600">
                        0 / {acc.maxSessions}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-sans">
                        standby
                      </span>
                    </TableCell>

                    {/* TPS Limit */}
                    <TableCell className="py-2.5 px-3 font-bold text-slate-900">
                      {acc.tpsLimit} TPS
                    </TableCell>

                    {/* Whitelisted IPs */}
                    <TableCell
                      className="py-2.5 px-3 text-slate-600 max-w-[150px] truncate"
                      title={acc.allowedIps.length > 0 ? acc.allowedIps.join(", ") : "All IPs allowed"}
                    >
                      {acc.allowedIps.length > 0 ? acc.allowedIps.join(", ") : "All (Unrestricted)"}
                    </TableCell>

                    {/* Last Connected / Created */}
                    <TableCell className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(acc.createdAt)}
                    </TableCell>

                    {/* Status */}
                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={acc.accountStatus} />
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          onClick={() => copyConnectionSnippet(acc)}
                          variant="ghost"
                          size="icon-xs"
                          className="h-7 w-7 text-slate-500 hover:text-blue-600"
                          title="Copy Full Connection Snippet"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>

                        <Button
                          onClick={() => handleRotatePassword(acc)}
                          variant="ghost"
                          size="icon-xs"
                          className="h-7 w-7 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                          title="Rotate Password"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </Button>

                        {acc.accountStatus === "ACTIVE" ? (
                          <Button
                            onClick={() => handleToggleStatus(acc, "SUSPENDED")}
                            variant="ghost"
                            size="icon-xs"
                            className="h-7 w-7 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                            title="Suspend Account"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                          </Button>
                        ) : (
                          <Button
                            onClick={() => handleToggleStatus(acc, "ACTIVE")}
                            variant="ghost"
                            size="icon-xs"
                            className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                            title="Activate Account"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </Button>
                        )}

                        <Button
                          onClick={() => handleDelete(acc)}
                          variant="ghost"
                          size="icon-xs"
                          className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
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

      {/* Provision SMPP Account Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Provision Customer SMPP Account"
        subtitle="Generates SMPP v3.4 System ID and secure credentials for client SMS gateway platforms (e.g. EJOIN EIMS)"
        maxWidth="xl"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          {/* Customer Selection & Account Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Select Customer Company *
              </label>
              <Select
                value={formData.customerId}
                onValueChange={handleCustomerChange}
              >
                <SelectTrigger className="w-full font-mono text-xs bg-white">
                  <SelectValue placeholder="Select Customer..." />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.displayName} ({c.customerCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Account Name / Label *
              </label>
              <Input
                type="text"
                placeholder="e.g. Aryan EIMS Transceiver"
                value={formData.accountName}
                onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
                className="w-full text-xs"
                required
              />
            </div>
          </div>

          {/* System ID & Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-700 font-bold">
                  System ID (SMPP Login) *
                </label>
                <span className="text-[10px] font-mono text-slate-400">
                  Max 16 chars (SMPP 3.4)
                </span>
              </div>
              <Input
                type="text"
                placeholder="e.g. aryan_trx_01"
                maxLength={16}
                value={formData.systemId}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    systemId: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                  })
                }
                className="w-full font-mono text-xs bg-white"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-700 font-bold">
                  SMPP Password (Auto or Custom)
                </label>
                <span className="text-[10px] text-slate-400">
                  Leave blank to auto-generate
                </span>
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Auto-generated secure password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full font-mono text-xs bg-white pr-8"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Bind Mode & Protocol Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Permitted Bind Mode
              </label>
              <Select
                value={formData.bindType}
                onValueChange={(v) =>
                  setFormData({
                    ...formData,
                    bindType: v as typeof formData.bindType,
                  })
                }
              >
                <SelectTrigger className="w-full font-mono text-xs bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Transceiver">Transceiver (TRX - Send & Recv)</SelectItem>
                  <SelectItem value="Transmitter">Transmitter (TX - Send Only)</SelectItem>
                  <SelectItem value="Receiver">Receiver (RX - Recv Only)</SelectItem>
                  <SelectItem value="All">All Bind Modes Allowed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                SMPP Version
              </label>
              <Input
                type="text"
                value="3.4"
                disabled
                className="w-full font-mono text-xs bg-slate-100 text-slate-500"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                System Type (Optional)
              </label>
              <Input
                type="text"
                placeholder="e.g. SMS"
                maxLength={13}
                value={formData.systemType}
                onChange={(e) => setFormData({ ...formData, systemType: e.target.value })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>
          </div>

          {/* TON, NPI & Limits */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Address TON
              </label>
              <Input
                type="number"
                min={0}
                max={6}
                value={formData.addressTon}
                onChange={(e) => setFormData({ ...formData, addressTon: Number(e.target.value) })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Address NPI
              </label>
              <Input
                type="number"
                min={0}
                max={14}
                value={formData.addressNpi}
                onChange={(e) => setFormData({ ...formData, addressNpi: Number(e.target.value) })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Max Sessions
              </label>
              <Input
                type="number"
                min={1}
                max={50}
                value={formData.maxSessions}
                onChange={(e) => setFormData({ ...formData, maxSessions: Number(e.target.value) })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                TPS Limit
              </label>
              <Input
                type="number"
                min={1}
                max={2000}
                value={formData.tpsLimit}
                onChange={(e) => setFormData({ ...formData, tpsLimit: Number(e.target.value) })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>
          </div>

          {/* Security & IP Whitelisting */}
          <div className="space-y-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-slate-800 font-bold block">
                  Whitelisted Remote IPs
                </label>
                <span className="text-[10px] text-slate-500">
                  Restrict incoming SMPP bind attempts to specific customer gateway IPs
                </span>
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.ipWhitelistEnabled}
                  onChange={(e) =>
                    setFormData({ ...formData, ipWhitelistEnabled: e.target.checked })
                  }
                  className="rounded text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                />
                <span className="text-xs font-semibold text-slate-700">Enforce IP Whitelist</span>
              </label>
            </div>

            <Input
              type="text"
              placeholder="e.g. 103.45.67.89, 103.45.67.90 (Comma-separated)"
              value={formData.allowedIps}
              onChange={(e) => setFormData({ ...formData, allowedIps: e.target.value })}
              className="w-full font-mono text-xs bg-white"
            />
          </div>

          {/* Allowed Senders & Destinations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Allowed Sender IDs (Optional)
              </label>
              <Input
                type="text"
                placeholder="e.g. ARYAN, REVOX, OTP (Comma-separated)"
                value={formData.allowedSenderIds}
                onChange={(e) => setFormData({ ...formData, allowedSenderIds: e.target.value })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Allowed Destination Prefixes
              </label>
              <Input
                type="text"
                placeholder="e.g. 880*, 977* (Comma-separated)"
                value={formData.allowedDestinations}
                onChange={(e) => setFormData({ ...formData, allowedDestinations: e.target.value })}
                className="w-full font-mono text-xs bg-white"
              />
            </div>
          </div>

          {/* Permissions Checkboxes */}
          <div className="flex flex-wrap items-center gap-5 pt-1 text-slate-700">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.mtEnabled}
                onChange={(e) => setFormData({ ...formData, mtEnabled: e.target.checked })}
                className="rounded text-blue-600 h-3.5 w-3.5"
              />
              <span className="font-semibold text-xs">Enable MT (Outbound Dispatch)</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.dlrEnabled}
                onChange={(e) => setFormData({ ...formData, dlrEnabled: e.target.checked })}
                className="rounded text-blue-600 h-3.5 w-3.5"
              />
              <span className="font-semibold text-xs">Enable DLR (deliver_sm PDU Receipts)</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.moEnabled}
                onChange={(e) => setFormData({ ...formData, moEnabled: e.target.checked })}
                className="rounded text-blue-600 h-3.5 w-3.5"
              />
              <span className="font-semibold text-xs">Enable MO (Inbound SMS)</span>
            </label>
          </div>

          {/* Submit Buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              variant="outline"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Provisioning...
                </>
              ) : (
                "Provision Account"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-Time Credential Display Modal */}
      {revealedCreds && (
        <Modal
          isOpen={true}
          onClose={() => setRevealedCreds(null)}
          title={revealedCreds.title}
          subtitle={`SMPP v3.4 connection credentials for ${revealedCreds.customerName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs font-mono">
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-[11px] leading-relaxed">
              <strong className="block font-bold mb-0.5">SECURITY NOTICE: ONE-TIME DISPLAY</strong>
              The SMPP password is encrypted with bcrypt and cannot be recovered later. Please copy and securely deliver these credentials to the customer for their EJOIN EIMS / SMS Gateway platform.
            </div>

            <div className="bg-slate-900 text-slate-100 p-4 rounded-lg space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Host (Server):</span>
                <span className="font-bold text-blue-400 select-all">{revealedCreds.host}</span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Port:</span>
                <span className="font-bold text-emerald-400 select-all">{revealedCreds.port}</span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">System ID (Login):</span>
                <span className="font-bold text-white select-all">{revealedCreds.systemId}</span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">SMPP Password:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-amber-300 select-all font-mono text-sm bg-slate-800 px-2 py-0.5 rounded">
                    {revealedCreds.password}
                  </span>
                  <Button
                    onClick={() => copyToClipboard(revealedCreds.password, "Password")}
                    variant="ghost"
                    size="icon-xs"
                    className="h-6 w-6 text-slate-400 hover:text-white"
                    title="Copy Password"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-400">Bind Mode:</span>
                <span className="font-semibold text-slate-200">{revealedCreds.bindType}</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <Button
                onClick={() => {
                  const fullSnippet = `SMPP Host: ${revealedCreds.host}\nPort: ${revealedCreds.port}\nSystem ID: ${revealedCreds.systemId}\nPassword: ${revealedCreds.password}\nBind Mode: ${revealedCreds.bindType}\nProtocol: SMPP v3.4`;
                  navigator.clipboard.writeText(fullSnippet);
                  toast.success("Copied full connection credentials to clipboard");
                }}
                variant="outline"
                size="sm"
                className="text-xs font-mono"
              >
                <Copy className="w-3.5 h-3.5 mr-1" />
                Copy Full Credentials
              </Button>

              <Button
                onClick={() => setRevealedCreds(null)}
                size="sm"
                className="text-xs font-mono"
              >
                I Have Saved Credentials
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function SmppAccountsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading SMPP accounts...</div>}>
      <SmppAccountsContent />
    </Suspense>
  );
}
