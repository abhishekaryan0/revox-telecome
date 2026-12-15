"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Sliders,
  Loader2,
  RotateCcw,
  Plus,
  Trash2,
  Users,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import {
  dlrRetryApi,
  operatorMasterApi,
  type CustomerRetrySummaryRow,
  type OperatorMasterCountry,
  ApiClientError,
} from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { Checkbox } from "@/components/ui/checkbox";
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
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/utils";
import { toast } from "sonner";

export default function CustomerRetryManagementPage() {
  const [rows, setRows] = useState<CustomerRetrySummaryRow[]>([]);
  const [summary, setSummary] = useState({
    totalCustomers: 0,
    enrolledCount: 0,
    disabledCount: 0,
    totalRetryVolume: 0,
    totalAdditionalCost: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState<"ENABLE" | "DISABLE" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Configure Policy Modal
  const [configCustomer, setConfigCustomer] = useState<any | null>(null);
  const [countries, setCountries] = useState<OperatorMasterCountry[]>([]);
  const [policyForm, setPolicyForm] = useState({
    policyName: "",
    targetDlrPercentage: 75,
    minimumDlrPercentage: 70,
    warningThreshold: 72,
    criticalThreshold: 65,
    maxAttempts: 3,
    maxAlternativeSuppliers: 2,
    retryDelaySeconds: 30,
    backoffStrategy: "EXPONENTIAL",
    messageValiditySeconds: 1800,
    retryTemporaryFailures: true,
    retryPermanentFailures: false,
    sameSupplierRetryEnabled: false,
    alternativeSupplierRetryEnabled: true,
    dlrNotificationMode: "FINAL_ONLY",
    maxSupplierCostPerMessage: "",
  });

  // Add Country Override state inside modal
  const [countryForm, setCountryForm] = useState({
    mobileCountryId: "",
    targetDlrPercentage: 75,
    minimumDlrPercentage: 70,
    maxAttempts: 3,
    maxAlternativeSuppliers: 2,
    retryDelaySeconds: 30,
    messageValiditySeconds: 1800,
    retryEnabled: true,
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await dlrRetryApi.listCustomerRetryManagement({
        search: search.trim() || undefined,
        status: statusFilter,
      });
      if (res.data) {
        setRows(res.data.items || []);
        if (res.data.summary) setSummary(res.data.summary);
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load customer retry management");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    operatorMasterApi
      .listCountries()
      .then((res) => {
        if (res.data) setCountries(res.data);
      })
      .catch(() => {});
  }, []);

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(rows.map((r) => r.customerId));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleOne = (customerId: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? Array.from(new Set([...prev, customerId])) : prev.filter((id) => id !== customerId)
    );
  };

  const handleToggleSingle = async (row: CustomerRetrySummaryRow) => {
    try {
      setSubmitting(true);
      await dlrRetryApi.updateEnrollment(row.customerId, {
        enabled: !row.intelligentRetryEnabled,
      });
      toast.success(
        `${row.customerName}: Intelligent Retry ${!row.intelligentRetryEnabled ? "ENABLED" : "DISABLED"}`
      );
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update enrollment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkConfirm = async () => {
    if (!bulkConfirm || selectedIds.length === 0) return;
    try {
      setSubmitting(true);
      if (bulkConfirm === "ENABLE") {
        await dlrRetryApi.bulkEnable(selectedIds);
        toast.success(`Enabled Intelligent Retry for ${selectedIds.length} customer(s)`);
      } else {
        await dlrRetryApi.bulkDisable(selectedIds);
        toast.success(`Disabled Intelligent Retry for ${selectedIds.length} customer(s)`);
      }
      setBulkConfirm(null);
      setSelectedIds([]);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Bulk operation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const openConfigureModal = async (customerId: string) => {
    try {
      const res = await dlrRetryApi.getCustomerRetryDetail(customerId);
      if (res.data) {
        setConfigCustomer(res.data);
        const p = res.data.policy;
        setPolicyForm({
          policyName: p?.policyName || `${res.data.customer.displayName} Default DLR Policy`,
          targetDlrPercentage: p ? Number(p.targetDlrPercentage) : 75,
          minimumDlrPercentage: p ? Number(p.minimumDlrPercentage) : 70,
          warningThreshold: p ? Number(p.warningThreshold) : 72,
          criticalThreshold: p ? Number(p.criticalThreshold) : 65,
          maxAttempts: p?.maxAttempts ?? 3,
          maxAlternativeSuppliers: p?.maxAlternativeSuppliers ?? 2,
          retryDelaySeconds: p?.retryDelaySeconds ?? 30,
          backoffStrategy: p?.backoffStrategy || "EXPONENTIAL",
          messageValiditySeconds: p?.messageValiditySeconds ?? 1800,
          retryTemporaryFailures: p?.retryTemporaryFailures ?? true,
          retryPermanentFailures: p?.retryPermanentFailures ?? false,
          sameSupplierRetryEnabled: p?.sameSupplierRetryEnabled ?? false,
          alternativeSupplierRetryEnabled: p?.alternativeSupplierRetryEnabled ?? true,
          dlrNotificationMode: p?.dlrNotificationMode || "FINAL_ONLY",
          maxSupplierCostPerMessage:
            p?.maxSupplierCostPerMessage !== null && p?.maxSupplierCostPerMessage !== undefined
              ? String(p.maxSupplierCostPerMessage)
              : "",
        });
      }
    } catch (err) {
      toast.error("Failed to load customer policy details");
    }
  };

  const handleSaveCustomerPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configCustomer) return;
    try {
      setSubmitting(true);
      await dlrRetryApi.upsertCustomerPolicy(configCustomer.customer.id, {
        ...policyForm,
        maxSupplierCostPerMessage:
          policyForm.maxSupplierCostPerMessage.trim() === ""
            ? null
            : Number(policyForm.maxSupplierCostPerMessage),
      });
      toast.success("Customer DLR retry policy saved");
      await openConfigureModal(configCustomer.customer.id);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save policy");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPolicy = async () => {
    if (!configCustomer) return;
    try {
      setSubmitting(true);
      await dlrRetryApi.resetCustomerPolicy(configCustomer.customer.id);
      toast.success("Customer policy reset to global default");
      await openConfigureModal(configCustomer.customer.id);
      await loadData();
    } catch {
      toast.error("Failed to reset policy");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCountryOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configCustomer || !countryForm.mobileCountryId) return;
    try {
      setSubmitting(true);
      await dlrRetryApi.upsertCustomerCountryPolicy(
        configCustomer.customer.id,
        countryForm.mobileCountryId,
        countryForm
      );
      toast.success("Country DLR policy saved for customer");
      setCountryForm((prev) => ({ ...prev, mobileCountryId: "" }));
      await openConfigureModal(configCustomer.customer.id);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save country override");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCountryOverride = async (mobileCountryId: string) => {
    if (!configCustomer) return;
    try {
      await dlrRetryApi.deleteCustomerCountryPolicy(configCustomer.customer.id, mobileCountryId);
      toast.success("Country override removed");
      await openConfigureModal(configCustomer.customer.id);
      await loadData();
    } catch {
      toast.error("Failed to remove country override");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Customer Intelligent Retry &amp; DLR Management
            </h1>
            <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded uppercase">
              SUPERADMIN OPT-IN
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Default enrollment is DISABLED. Only explicitly enrolled customers use intelligent DLR retry and multi-gateway failover.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="h-8 text-xs font-mono">
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 text-xs font-mono">
            <Link href="/country-dlr">Country DLR Targets</Link>
          </Button>
          <Button asChild variant="dark" size="sm" className="h-8 text-xs font-mono">
            <Link href="/retry-monitoring">Retry Queue</Link>
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Enrolled Customers"
          value={summary.enrolledCount}
          subtitle={`Out of ${summary.totalCustomers} total accounts`}
          icon={CheckCircle2}
          highlightColor="emerald"
        />
        <StatCard
          title="Standard Routing Only"
          value={summary.disabledCount}
          subtitle="Intelligent Retry DISABLED"
          icon={Users}
          highlightColor="blue"
        />
        <StatCard
          title="Retried Logical SMS"
          value={formatNumber(summary.totalRetryVolume)}
          subtitle="Multi-attempt failover volume"
          icon={TrendingUp}
          highlightColor="cyan"
        />
        <StatCard
          title="Additional Retry Cost"
          value={formatCurrency(summary.totalAdditionalCost, "USD")}
          subtitle="Separate upstream retry cost"
          icon={DollarSign}
          highlightColor="amber"
        />
      </div>

      {/* Filters & Bulk Actions */}
      <Card className="p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <Input
              placeholder="Search customer name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs font-mono"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-44 h-8 text-xs font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Enrollment States</SelectItem>
              <SelectItem value="ENABLED">Enabled Only</SelectItem>
              <SelectItem value="DISABLED">Disabled Only</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-slate-500">
            {selectedIds.length} selected
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={selectedIds.length === 0 || submitting}
            onClick={() => setBulkConfirm("ENABLE")}
            className="h-8 text-xs font-mono border-emerald-300 text-emerald-700 hover:bg-emerald-50"
          >
            ENABLE INTELLIGENT RETRY FOR SELECTED CUSTOMERS
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={selectedIds.length === 0 || submitting}
            onClick={() => setBulkConfirm("DISABLE")}
            className="h-8 text-xs font-mono border-rose-300 text-rose-700 hover:bg-rose-50"
          >
            DISABLE INTELLIGENT RETRY FOR SELECTED CUSTOMERS
          </Button>
        </div>
      </Card>

      {/* Customer Table */}
      <Card className="overflow-hidden border border-slate-200">
        {loading ? (
          <div className="p-10 flex items-center justify-center text-slate-500 font-mono text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading customer retry enrollments...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3 w-8">
                    <Checkbox
                      checked={rows.length > 0 && selectedIds.length === rows.length}
                      onCheckedChange={(v) => toggleSelectAll(Boolean(v))}
                    />
                  </TableHead>
                  <TableHead className="py-2.5 px-3">Customer</TableHead>
                  <TableHead className="py-2.5 px-3">Type</TableHead>
                  <TableHead className="py-2.5 px-3">Intelligent Retry</TableHead>
                  <TableHead className="py-2.5 px-3">Assigned Policy</TableHead>
                  <TableHead className="py-2.5 px-3">Target DLR / Max</TableHead>
                  <TableHead className="py-2.5 px-3">Countries</TableHead>
                  <TableHead className="py-2.5 px-3">Retry Vol / Rec%</TableHead>
                  <TableHead className="py-2.5 px-3">Extra Cost</TableHead>
                  <TableHead className="py-2.5 px-3">Last Activity</TableHead>
                  <TableHead className="py-2.5 px-3 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <TableRow key={r.customerId} className="hover:bg-slate-50">
                    <TableCell className="py-2.5 px-3">
                      <Checkbox
                        checked={selectedIds.includes(r.customerId)}
                        onCheckedChange={(v) => toggleOne(r.customerId, Boolean(v))}
                      />
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <Link href={`/customers/${r.customerId}`} className="font-bold text-blue-600 hover:underline block font-sans">
                        {r.customerName}
                      </Link>
                      <span className="text-[10px] text-slate-500">{r.customerCode}</span>
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                        {r.connectionType}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <StatusBadge status={r.intelligentRetryEnabled ? "ACTIVE" : "INACTIVE"} />
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-sans text-slate-700">
                      {r.assignedPolicyName}
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      <strong>{r.defaultTargetDlr}%</strong> / {r.maxAttempts} att
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      {r.assignedCountriesCount > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">
                          {r.assignedCountriesCount} assigned
                        </span>
                      ) : (
                        <span className="text-slate-400">Default</span>
                      )}
                    </TableCell>
                    <TableCell className="py-2.5 px-3">
                      {r.retryVolume} ({r.recoveryRate}%)
                    </TableCell>
                    <TableCell className="py-2.5 px-3 font-semibold text-amber-700">
                      {formatCurrency(r.additionalSupplierCost, "USD")}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(r.lastActivity)}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={submitting}
                          onClick={() => handleToggleSingle(r)}
                          className={`h-6 px-2 text-[10px] ${
                            r.intelligentRetryEnabled
                              ? "border-rose-300 text-rose-700 hover:bg-rose-50"
                              : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {r.intelligentRetryEnabled ? "Disable" : "Enable"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openConfigureModal(r.customerId)}
                          className="h-6 px-2 text-[10px]"
                        >
                          <Sliders className="w-3 h-3 mr-1" />
                          Configure
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Bulk Confirmation Modal */}
      <Modal
        isOpen={Boolean(bulkConfirm)}
        onClose={() => setBulkConfirm(null)}
        title={
          bulkConfirm === "ENABLE"
            ? "Confirm Bulk Enable Intelligent Retry"
            : "Confirm Bulk Disable Intelligent Retry"
        }
        subtitle={`This action will apply to ${selectedIds.length} selected customer(s).`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700">
            {bulkConfirm === "ENABLE"
              ? "Selected customers will become eligible for intelligent DLR monitoring, automatic temporary-failure retry, and multi-gateway failover according to their assigned policies."
              : "Selected customers will return to standard SMS routing for new messages. In-flight attempt and DLR histories are preserved safely without interruption."}
          </p>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" onClick={() => setBulkConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant={bulkConfirm === "ENABLE" ? "dark" : "destructive"}
              onClick={handleBulkConfirm}
              disabled={submitting}
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
              Confirm {bulkConfirm}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Customer Policy & Country Overrides Modal */}
      <Modal
        isOpen={Boolean(configCustomer)}
        onClose={() => setConfigCustomer(null)}
        title={configCustomer ? `DLR Retry Policy — ${configCustomer.customer.displayName}` : "Customer Policy"}
        subtitle="Configure customer default retry policy and country-specific DLR targets"
        maxWidth="2xl"
      >
        {configCustomer && (
          <div className="space-y-5 text-xs">
            <form onSubmit={handleSaveCustomerPolicy} className="space-y-3 border-b border-slate-200 pb-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-600 font-semibold mb-1">Policy Name</label>
                  <Input
                    value={policyForm.policyName}
                    onChange={(e) => setPolicyForm({ ...policyForm, policyName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Target DLR (%)</label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={policyForm.targetDlrPercentage}
                    onChange={(e) => setPolicyForm({ ...policyForm, targetDlrPercentage: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Min Acceptable (%)</label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={policyForm.minimumDlrPercentage}
                    onChange={(e) => setPolicyForm({ ...policyForm, minimumDlrPercentage: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Max Attempts</label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={policyForm.maxAttempts}
                    onChange={(e) => setPolicyForm({ ...policyForm, maxAttempts: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Alt Suppliers</label>
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    value={policyForm.maxAlternativeSuppliers}
                    onChange={(e) => setPolicyForm({ ...policyForm, maxAlternativeSuppliers: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Retry Delay (sec)</label>
                  <Input
                    type="number"
                    min={1}
                    value={policyForm.retryDelaySeconds}
                    onChange={(e) => setPolicyForm({ ...policyForm, retryDelaySeconds: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Validity (sec)</label>
                  <Input
                    type="number"
                    min={60}
                    value={policyForm.messageValiditySeconds}
                    onChange={(e) => setPolicyForm({ ...policyForm, messageValiditySeconds: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Backoff Strategy</label>
                  <Select
                    value={policyForm.backoffStrategy}
                    onValueChange={(v) => setPolicyForm({ ...policyForm, backoffStrategy: v })}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FIXED">FIXED</SelectItem>
                      <SelectItem value="LINEAR">LINEAR</SelectItem>
                      <SelectItem value="EXPONENTIAL">EXPONENTIAL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Max Cost / Msg ($)</label>
                  <Input
                    type="number"
                    step="0.0001"
                    placeholder="Optional"
                    value={policyForm.maxSupplierCostPerMessage}
                    onChange={(e) => setPolicyForm({ ...policyForm, maxSupplierCostPerMessage: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-1.5">
                  <Checkbox
                    checked={policyForm.retryTemporaryFailures}
                    onCheckedChange={(v) => setPolicyForm({ ...policyForm, retryTemporaryFailures: Boolean(v) })}
                  />
                  Retry Temporary Failures
                </label>
                <label className="flex items-center gap-1.5">
                  <Checkbox
                    checked={policyForm.alternativeSupplierRetryEnabled}
                    onCheckedChange={(v) =>
                      setPolicyForm({ ...policyForm, alternativeSupplierRetryEnabled: Boolean(v) })
                    }
                  />
                  Alternative Suppliers
                </label>
                <label className="flex items-center gap-1.5">
                  <Checkbox
                    checked={policyForm.sameSupplierRetryEnabled}
                    onCheckedChange={(v) => setPolicyForm({ ...policyForm, sameSupplierRetryEnabled: Boolean(v) })}
                  />
                  Same Supplier Retry
                </label>
              </div>

              <div className="flex justify-between pt-2">
                <Button type="button" variant="outline" size="sm" onClick={handleResetPolicy} disabled={submitting}>
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Reset to Global Default
                </Button>
                <Button type="submit" variant="dark" size="sm" disabled={submitting}>
                  Save Customer Policy
                </Button>
              </div>
            </form>

            {/* Customer Country Overrides */}
            <div className="space-y-3">
              <h4 className="font-bold text-slate-900">Country-Specific Overrides</h4>
              <form onSubmit={handleAddCountryOverride} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                <div className="col-span-2">
                  <label className="block text-slate-600 mb-1">Country</label>
                  <Select
                    value={countryForm.mobileCountryId}
                    onValueChange={(v) => setCountryForm({ ...countryForm, mobileCountryId: v })}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select country..." />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.countryName} ({c.iso2})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Target %</label>
                  <Input
                    type="number"
                    className="h-8"
                    value={countryForm.targetDlrPercentage}
                    onChange={(e) => setCountryForm({ ...countryForm, targetDlrPercentage: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Max Att</label>
                  <Input
                    type="number"
                    className="h-8"
                    value={countryForm.maxAttempts}
                    onChange={(e) => setCountryForm({ ...countryForm, maxAttempts: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Delay (s)</label>
                  <Input
                    type="number"
                    className="h-8"
                    value={countryForm.retryDelaySeconds}
                    onChange={(e) => setCountryForm({ ...countryForm, retryDelaySeconds: Number(e.target.value) })}
                  />
                </div>
                <Button type="submit" variant="dark" size="sm" className="h-8" disabled={!countryForm.mobileCountryId}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add
                </Button>
              </form>

              <Table className="w-full text-[11px] font-mono">
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="py-1.5 px-2">Country</TableHead>
                    <TableHead className="py-1.5 px-2">Target DLR</TableHead>
                    <TableHead className="py-1.5 px-2">Max Attempts</TableHead>
                    <TableHead className="py-1.5 px-2">Delay</TableHead>
                    <TableHead className="py-1.5 px-2 text-right">Remove</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(configCustomer.countryPolicies || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-4 text-slate-400">
                        No country-specific overrides configured (using customer default policy).
                      </TableCell>
                    </TableRow>
                  ) : (
                    configCustomer.countryPolicies.map((cp: any) => (
                      <TableRow key={cp.id}>
                        <TableCell className="py-1.5 px-2 font-sans font-semibold">
                          {cp.country?.countryName} ({cp.country?.iso2})
                        </TableCell>
                        <TableCell className="py-1.5 px-2">{cp.targetDlrPercentage}%</TableCell>
                        <TableCell className="py-1.5 px-2">{cp.maxAttempts}</TableCell>
                        <TableCell className="py-1.5 px-2">{cp.retryDelaySeconds}s</TableCell>
                        <TableCell className="py-1.5 px-2 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 px-2 text-rose-600"
                            onClick={() => handleDeleteCountryOverride(cp.mobileCountryId)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
