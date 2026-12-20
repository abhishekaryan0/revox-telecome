"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  KeyRound,
  Copy,
  Check,
  AlertTriangle,
  RotateCw,
  Server,
  Zap,
  DollarSign,
  ShieldAlert,
} from "lucide-react";
import {
  customersApi,
  type CustomerRecord,
  type CreateCustomerPayload,
  type CreateApiCredentialResult,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { CountrySelect, CurrencySelect } from "@/components/reference/standardized-selects";
import { Modal } from "@/components/ui/modal";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableSortableHead } from "@/components/data-table/DataTableSortableHead";

function CustomersContent() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalCustomers: 0,
    activeCustomers: 0,
    totalBalance: 0,
    totalTpsCapacity: 0,
  });

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "createdAt",
    defaultFilters: { connectionType: "ALL", status: "ALL" },
  });

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Key creation reveal modal
  const [revealedCred, setRevealedCred] = useState<{
    customerName: string;
    apiKeyId: string;
    apiSecret: string;
  } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Form State
  const [formData, setFormData] = useState<CreateCustomerPayload>({
    displayName: "",
    companyName: "",
    customerCode: "",
    country: "International",
    contactPerson: "",
    email: "",
    phone: "",
    billingCurrency: "USD",
    connectionType: "HTTP",
    maximumTPS: 50,
    creditLimit: 0,
    initialBalance: 0,
    accountStatus: "ACTIVE",
    notes: "",
  });

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await customersApi.list({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        search: table.queryParams.search || undefined,
        connectionType: table.queryParams.filters.connectionType,
        status: table.queryParams.filters.status,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        startDate: table.queryParams.startDate || undefined,
        endDate: table.queryParams.endDate || undefined,
        signal: table.getAbortSignal(),
      });

      if (res.data) {
        setCustomers(res.data.items || []);
        if (res.data.pagination) setPagination(res.data.pagination);
        if (res.data.stats) setStats(res.data.stats);
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Failed to fetch customers:", err);
        toast.error("Failed to load customers from backend API");
      }
    } finally {
      setLoading(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.displayName) {
      toast.error("Please enter a customer name");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await customersApi.create(formData);
      toast.success(`Customer ${res.data?.displayName} provisioned successfully!`, {
        description: `Customer Code: ${res.data?.customerCode}`,
      });
      setIsAddModalOpen(false);
      setFormData({
        displayName: "",
        companyName: "",
        customerCode: "",
        country: "International",
        contactPerson: "",
        email: "",
        phone: "",
        billingCurrency: "USD",
        connectionType: "HTTP",
        maximumTPS: 50,
        creditLimit: 0,
        initialBalance: 0,
        accountStatus: "ACTIVE",
        notes: "",
      });
      fetchCustomers();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create customer");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (cust: CustomerRecord) => {
    const nextStatus = cust.accountStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      await customersApi.toggleStatus(cust.id, nextStatus as any);
      toast.info(`Account status updated to ${nextStatus}`);
      setCustomers((prev) =>
        prev.map((c) => (c.id === cust.id ? { ...c, accountStatus: nextStatus as any } : c))
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to update account status");
    }
  };

  const handleGenerateKey = async (cust: CustomerRecord) => {
    try {
      const res = await customersApi.createApiCredential(cust.id, {
        name: "Web Console Provisioned Key",
        environment: "live",
      });

      if (res.data) {
        setRevealedCred({
          customerName: cust.displayName,
          apiKeyId: res.data.credential.apiKeyId,
          apiSecret: res.data.apiSecret,
        });
        toast.success(`API key generated for ${cust.displayName}`);
        fetchCustomers();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate API credentials");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSecret(true);
    toast.success("API Secret copied to clipboard!");
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Wholesale Customer Management
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              {stats.totalCustomers} Provisioned Accounts
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Manage SMS gateway customers, EJOIN EIMS clients, aggregators, and wholesale API tenants
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={fetchCustomers} disabled={loading} variant="outline" size="sm">
            <RotateCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={() => setIsAddModalOpen(true)} size="sm">
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>Provision Customer</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <StatCard
          title="Total Customers"
          value={stats.totalCustomers.toString()}
          subtitle="Provisioned Tenants"
          icon={Users}
          highlightColor="blue"
        />
        <StatCard
          title="Active Accounts"
          value={`${stats.activeCustomers} / ${stats.totalCustomers}`}
          subtitle="Terminating SMS"
          icon={Server}
          highlightColor="emerald"
        />
        <StatCard
          title="Total Deposits"
          value={formatCurrency(stats.totalBalance, "USD")}
          subtitle="Customer Prepaid Funds"
          icon={DollarSign}
          highlightColor="emerald"
        />
        <StatCard
          title="Total TPS Capacity"
          value={`${stats.totalTpsCapacity} TPS`}
          subtitle="Provisioned Concurrency"
          icon={Zap}
          highlightColor="purple"
        />
      </div>

      {/* Filter and Search Bar */}
      {/* Customers Data Table */}
      <Card className="overflow-hidden">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search by customer name, code, company, email..."
          filters={[
            {
              key: "connectionType",
              label: "Protocol",
              value: table.filters.connectionType,
              options: [
                { label: "All Protocols", value: "ALL" },
                { label: "HTTP API Only", value: "HTTP" },
                { label: "SMPP Server Only", value: "SMPP" },
                { label: "Both (HTTP & SMPP)", value: "BOTH" },
              ],
              onChange: (v) => table.setFilter("connectionType", v),
            },
            {
              key: "status",
              label: "Status",
              value: table.filters.status,
              options: [
                { label: "All Statuses", value: "ALL" },
                { label: "Active", value: "ACTIVE" },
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
        <div className="overflow-x-auto">
          <Table className="w-full text-xs text-left">
            <TableHeader className="bg-slate-100 text-slate-600 font-mono text-[11px] uppercase border-b border-slate-200">
              <TableRow>
                <DataTableSortableHead
                  label="Customer Code"
                  field="customerCode"
                  sortBy={table.sortBy}
                  sortOrder={table.sortOrder}
                  onSort={table.toggleSort}
                  className="py-2.5 px-3"
                />
                <DataTableSortableHead
                  label="Customer / Company"
                  field="displayName"
                  sortBy={table.sortBy}
                  sortOrder={table.sortOrder}
                  onSort={table.toggleSort}
                  className="py-2.5 px-3 font-sans"
                />
                <TableHead className="py-2.5 px-3">Country</TableHead>
                <TableHead className="py-2.5 px-3">Protocol</TableHead>
                <DataTableSortableHead
                  label="Max TPS"
                  field="maximumTPS"
                  sortBy={table.sortBy}
                  sortOrder={table.sortOrder}
                  onSort={table.toggleSort}
                  className="py-2.5 px-3"
                />
                <TableHead className="py-2.5 px-3">Wallet Balance</TableHead>
                <TableHead className="py-2.5 px-3">Credit Limit</TableHead>
                <TableHead className="py-2.5 px-3">API Keys</TableHead>
                <DataTableSortableHead
                  label="Status"
                  field="accountStatus"
                  sortBy={table.sortBy}
                  sortOrder={table.sortOrder}
                  onSort={table.toggleSort}
                  className="py-2.5 px-3"
                />
                <TableHead className="py-2.5 px-3 text-right font-sans">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 font-mono text-[11px]">
              {loading && customers.length === 0 ? (
                [1, 2, 3].map((i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={10} className="py-4 text-center">
                      <div className="h-4 bg-slate-100 animate-pulse rounded w-3/4 mx-auto" />
                    </TableCell>
                  </TableRow>
                ))
              ) : customers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-12 text-slate-400 font-mono">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    No wholesale customers match the query.
                  </TableCell>
                </TableRow>
              ) : (
                customers.map((cust) => (
                  <TableRow key={cust.id} className="hover:bg-slate-50/80 transition">
                    <TableCell className="py-2.5 px-3 font-bold text-blue-600">
                      <Link href={`/customers/${cust.id}`} className="hover:underline">
                        {cust.customerCode}
                      </Link>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-sans">
                      <Link
                        href={`/customers/${cust.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600 block"
                      >
                        {cust.displayName}
                      </Link>
                      <span className="block text-[10px] text-slate-400 font-mono">
                        {cust.companyName || cust.displayName}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-slate-700">{cust.country}</TableCell>

                    <TableCell className="py-2.5 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          cust.connectionType === "BOTH"
                            ? "bg-purple-100 text-purple-800"
                            : cust.connectionType === "SMPP"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-cyan-100 text-cyan-800"
                        }`}
                      >
                        {cust.connectionType}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3">
                      <strong className="text-slate-900">{cust.maximumTPS}</strong>
                      <span className="text-slate-400 text-[10px]"> TPS</span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3 font-bold text-slate-900">
                      {formatCurrency(cust.walletBalance, cust.billingCurrency)}
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-slate-600">
                      {formatCurrency(cust.creditLimit, cust.billingCurrency)}
                    </TableCell>

                    <TableCell className="py-2.5 px-3">
                      <span className="text-slate-700 font-semibold">
                        {cust.apiCredentials?.length || 0} Key{cust.apiCredentials?.length === 1 ? "" : "s"}
                      </span>
                    </TableCell>

                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={cust.accountStatus} />
                    </TableCell>

                    <TableCell className="py-2.5 px-3 text-right font-sans">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          onClick={() => handleGenerateKey(cust)}
                          variant="outline"
                          size="xs"
                          title="Generate API Key & Secret"
                          className="text-[10px]"
                        >
                          <KeyRound className="w-3 h-3 mr-1" />
                          <span>+Key</span>
                        </Button>
                        <Button asChild variant="ghost-primary" size="xs">
                          <Link href={`/customers/${cust.id}`}>Manage</Link>
                        </Button>
                        <Button
                          onClick={() => handleToggleStatus(cust)}
                          variant="ghost"
                          size="xs"
                          className={cust.accountStatus === "ACTIVE" ? "text-rose-600" : "text-emerald-600"}
                          title="Toggle Account Status"
                        >
                          {cust.accountStatus === "ACTIVE" ? "Suspend" : "Activate"}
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
          loading={loading}
        />
      </Card>

      {/* One-Time API Key Reveal Modal */}
      {revealedCred && (
        <Modal
          isOpen={true}
          onClose={() => setRevealedCred(null)}
          title="New HTTP API Credential Generated"
          subtitle={`Provisioned for wholesale customer: ${revealedCred.customerName}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs font-mono">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-amber-900 text-[11px] flex gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>IMPORTANT – ONE-TIME DISPLAY:</strong> The API Secret below is hashed in the database and cannot be retrieved again. Copy and deliver it securely to the customer.
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-500 text-[11px] block">API Key ID (Public Identifier):</label>
              <div className="p-2 bg-slate-100 rounded border border-slate-200 text-slate-800 select-all">
                {revealedCred.apiKeyId}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-500 text-[11px] block">API Secret (Bearer Token):</label>
              <div className="p-2 bg-slate-900 text-emerald-400 rounded border border-slate-800 flex items-center justify-between select-all">
                <span className="truncate pr-2">{revealedCred.apiSecret}</span>
                <Button
                  onClick={() => copyToClipboard(revealedCred.apiSecret)}
                  variant="dark"
                  size="xs"
                  className="bg-slate-800 hover:bg-slate-700 text-white shrink-0"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  {copiedSecret ? "Copied" : "Copy Secret"}
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-500 text-[11px] block">Usage Example (HTTP Header):</label>
              <div className="p-2 bg-slate-50 rounded border border-slate-200 text-slate-700 text-[10px]">
                <code>Authorization: Bearer {revealedCred.apiSecret}</code>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button onClick={() => setRevealedCred(null)} variant="dark" size="sm">
                Done & Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Customer Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Provision Wholesale Gateway Customer"
        subtitle="Registers an upstream/downstream telecom account for HTTP API or SMPP termination"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Customer / Brand Name *</label>
              <Input
                type="text"
                placeholder="e.g. Aryan / EIMS Wholesale Node"
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                className="w-full"
                required
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Customer Code (Auto if empty)</label>
              <Input
                type="text"
                placeholder="e.g. CUST-ARYAN-01"
                value={formData.customerCode}
                onChange={(e) => setFormData({ ...formData, customerCode: e.target.value.toUpperCase() })}
                className="w-full uppercase font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Company / Legal Name</label>
              <Input
                type="text"
                placeholder="e.g. Aryan Telecom Solutions"
                value={formData.companyName || ""}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Country</label>
              <CountrySelect
                includeInternational
                value={formData.country || ""}
                onChange={(val) => setFormData({ ...formData, country: val })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Contact Person</label>
              <Input
                type="text"
                placeholder="e.g. Aryan Sharma"
                value={formData.contactPerson || ""}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">NOC / Billing Email</label>
              <Input
                type="email"
                placeholder="aryan@operator.com"
                value={formData.email || ""}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Phone / WhatsApp</label>
              <Input
                type="text"
                placeholder="+977-9800000000"
                value={formData.phone || ""}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Connection Protocol</label>
              <Select
                value={formData.connectionType}
                onValueChange={(v: any) => setFormData({ ...formData, connectionType: v })}
              >
                <SelectTrigger className="w-full h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HTTP">HTTP REST API</SelectItem>
                  <SelectItem value="SMPP">SMPP Server</SelectItem>
                  <SelectItem value="BOTH">Both (HTTP & SMPP)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Billing Currency</label>
              <CurrencySelect
                value={formData.billingCurrency || "USD"}
                onValueChange={(v) => setFormData({ ...formData, billingCurrency: v })}
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Provisioned Max TPS</label>
              <Input
                type="number"
                min={1}
                max={2000}
                value={formData.maximumTPS}
                onChange={(e) => setFormData({ ...formData, maximumTPS: Number(e.target.value) })}
                className="w-full font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Initial Credit Limit ($)</label>
              <Input
                type="number"
                min={0}
                value={formData.creditLimit}
                onChange={(e) => setFormData({ ...formData, creditLimit: Number(e.target.value) })}
                className="w-full font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Initial Prepaid Deposit ($)</label>
              <Input
                type="number"
                min={0}
                value={formData.initialBalance}
                onChange={(e) => setFormData({ ...formData, initialBalance: Number(e.target.value) })}
                className="w-full font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">Administrative Notes</label>
            <Input
              type="text"
              placeholder="e.g. Provisioned for EJOIN gateway termination."
              value={formData.notes || ""}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="dark" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <RotateCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Provisioning...
                </>
              ) : (
                "Provision Customer"
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}
