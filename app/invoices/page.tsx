"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  Receipt,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Loader2,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Ban,
  Printer,
  CreditCard,
  Building2,
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp,
  FileCheck2,
  Zap,
  Trash2,
} from "lucide-react";
import {
  invoicesApi,
  customersApi,
  type CustomerInvoiceRecord,
  type CustomerRecord,
  type InvoiceSummary,
  ApiClientError,
} from "@/lib/api-client";
import { formatCurrency, formatNumber, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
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
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { CountrySelect } from "@/components/reference/standardized-selects";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableSortableHead } from "@/components/data-table/DataTableSortableHead";

function InvoicesContent() {
  const [invoices, setInvoices] = useState<CustomerInvoiceRecord[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [summary, setSummary] = useState<InvoiceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "issueDate",
    defaultFilters: { status: "ALL", customerId: "ALL" },
  });

  // Statement Detail / Print Modal
  const [selectedInvoice, setSelectedInvoice] = useState<CustomerInvoiceRecord | null>(null);
  const [isLoadingInvoice, setIsLoadingInvoice] = useState(false);

  // Manual Invoice Creation Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  const [manualForm, setManualForm] = useState({
    customerId: "",
    period: "November 2026 Wholesale Settlement",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-15",
    dueDate: "2026-11-30",
    paymentTerms: "Net-15",
    currency: "USD",
    taxRate: 0,
    discountAmount: 0,
    notes: "Wholesale SMS CDR volume settlement statement",
    items: [
      {
        destination: "Bangladesh Mobile (Grameenphone/Banglalink)",
        countryCode: "BD",
        prefix: "880",
        volume: 250000,
        segments: 260000,
        unitRate: 0.0125,
      },
    ],
  });

  // CDR Traffic Generation Modal
  const [isTrafficModalOpen, setIsTrafficModalOpen] = useState(false);
  const [isSubmittingTraffic, setIsSubmittingTraffic] = useState(false);
  const [trafficForm, setTrafficForm] = useState({
    customerId: "",
    periodStart: "2026-11-01",
    periodEnd: "2026-11-18",
    paymentTerms: "Net-15",
    notes: "Generated from live platform CDR message records",
  });

  // Record Payment Dialog
  const [paymentInvoice, setPaymentInvoice] = useState<CustomerInvoiceRecord | null>(null);
  const [isRecordingPayment, setIsRecordingPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    paymentMethod: "BANK_WIRE" as "BANK_WIRE" | "WALLET_DEDUCTION" | "CREDIT_CARD" | "CRYPTO_USDT" | "MANUAL_SETTLEMENT",
    transactionReference: "",
    notes: "Wire remittance credited to Standard Chartered Singapore",
  });

  // Fetch Summary and Customers once on mount
  useEffect(() => {
    Promise.all([invoicesApi.getSummary(), customersApi.list({ limit: 100 })])
      .then(([sumRes, custRes]) => {
        if (sumRes.success && sumRes.data) {
          setSummary(sumRes.data);
        }
        if (custRes.data) {
          const rawCustData = custRes.data as any;
          const custList: CustomerRecord[] =
            rawCustData.items ||
            rawCustData.customers ||
            (Array.isArray(rawCustData) ? rawCustData : []);
          setCustomers(custList);
          if (custList.length > 0) {
            setManualForm((prev) => ({
              ...prev,
              customerId: prev.customerId || custList[0].id,
            }));
            setTrafficForm((prev) => ({
              ...prev,
              customerId: prev.customerId || custList[0].id,
            }));
          }
        }
      })
      .catch(() => {});
  }, []);

  // Fetch Invoices
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const invRes = await invoicesApi.list({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        status: table.queryParams.filters.status,
        customerId:
          table.queryParams.filters.customerId === "ALL"
            ? undefined
            : table.queryParams.filters.customerId,
        search: table.queryParams.search || undefined,
        startDate: table.queryParams.startDate || undefined,
        endDate: table.queryParams.endDate || undefined,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        signal: table.getAbortSignal(),
      });

      if (invRes.success && invRes.data) {
        setInvoices(invRes.data.items || []);
        if (invRes.data.pagination) {
          const p = invRes.data.pagination as any;
          setPagination({
            page: p.page,
            limit: p.limit,
            total: p.total,
            totalRecords: p.totalRecords ?? p.total,
            totalPages: p.totalPages ?? p.pages ?? 1,
            hasNextPage: p.hasNextPage,
            hasPreviousPage: p.hasPreviousPage,
          });
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Failed to fetch invoices:", err);
        toast.error(err?.message || "Failed to load invoices from server");
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchData();
    toast.success("Invoices & statements refreshed");
  };

  // View full detailed invoice statement
  const handleViewStatement = async (id: string) => {
    try {
      setIsLoadingInvoice(true);
      const res = await invoicesApi.getById(id);
      if (res.success && res.data) {
        setSelectedInvoice(res.data);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load invoice details");
    } finally {
      setIsLoadingInvoice(false);
    }
  };

  // Add line item in manual invoice modal
  const handleAddLineItem = () => {
    setManualForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          destination: "Nepal Mobile Gateway",
          countryCode: "NP",
          prefix: "977",
          volume: 100000,
          segments: 100000,
          unitRate: 0.0185,
        },
      ],
    }));
  };

  const handleRemoveLineItem = (index: number) => {
    if (manualForm.items.length <= 1) {
      toast.error("Invoice must have at least one line item");
      return;
    }
    setManualForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const handleUpdateLineItem = (index: number, field: string, value: any) => {
    setManualForm((prev) => {
      const nextItems = [...prev.items];
      nextItems[index] = { ...nextItems[index], [field]: value };
      return { ...prev, items: nextItems };
    });
  };

  // Calculate preview subtotal for manual invoice
  const manualSubtotal = manualForm.items.reduce(
    (sum, item) => sum + (Number(item.volume) || 0) * (Number(item.unitRate) || 0),
    0
  );
  const manualTax = manualSubtotal * (Number(manualForm.taxRate || 0) / 100);
  const manualTotal = Math.max(0, manualSubtotal + manualTax - (Number(manualForm.discountAmount) || 0));

  // Submit manual invoice
  const handleCreateManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualForm.customerId) {
      toast.error("Please select a customer");
      return;
    }
    if (manualForm.items.length === 0) {
      toast.error("Please add at least one line item");
      return;
    }

    try {
      setIsSubmittingCreate(true);
      const res = await invoicesApi.createManual({
        customerId: manualForm.customerId,
        period: manualForm.period,
        periodStart: new Date(manualForm.periodStart).toISOString(),
        periodEnd: new Date(manualForm.periodEnd).toISOString(),
        dueDate: new Date(manualForm.dueDate).toISOString(),
        paymentTerms: manualForm.paymentTerms,
        currency: manualForm.currency,
        taxRate: Number(manualForm.taxRate) || 0,
        discountAmount: Number(manualForm.discountAmount) || 0,
        notes: manualForm.notes,
        items: manualForm.items.map((it) => ({
          destination: it.destination,
          countryCode: it.countryCode,
          prefix: it.prefix,
          volume: Number(it.volume) || 0,
          segments: Number(it.segments) || Number(it.volume) || 0,
          unitRate: Number(it.unitRate) || 0,
        })),
      });

      if (res.success && res.data) {
        toast.success(`Generated invoice #${res.data.invoiceNumber}`);
        setIsCreateModalOpen(false);
        fetchData();
        setSelectedInvoice(res.data);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create invoice");
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  // Submit CDR traffic generation
  const handleGenerateTrafficSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trafficForm.customerId) {
      toast.error("Please select a customer");
      return;
    }

    try {
      setIsSubmittingTraffic(true);
      const res = await invoicesApi.generateFromTraffic({
        customerId: trafficForm.customerId,
        periodStart: new Date(trafficForm.periodStart).toISOString(),
        periodEnd: new Date(trafficForm.periodEnd).toISOString(),
        paymentTerms: trafficForm.paymentTerms,
        notes: trafficForm.notes,
      });

      if (res.success && res.data) {
        toast.success(`Generated invoice #${res.data.invoiceNumber} from CDR traffic`);
        setIsTrafficModalOpen(false);
        fetchData();
        setSelectedInvoice(res.data);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate invoice from traffic");
    } finally {
      setIsSubmittingTraffic(false);
    }
  };

  // Record Payment Submit
  const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentInvoice) return;
    if (paymentForm.amount <= 0) {
      toast.error("Payment amount must be greater than zero");
      return;
    }

    try {
      setIsRecordingPayment(true);
      const res = await invoicesApi.recordPayment(paymentInvoice.id, {
        amount: Number(paymentForm.amount),
        paymentMethod: paymentForm.paymentMethod,
        transactionReference: paymentForm.transactionReference.trim() || undefined,
        notes: paymentForm.notes.trim() || undefined,
      });

      if (res.success) {
        toast.success(`Payment of $${paymentForm.amount.toFixed(2)} recorded successfully`);
        setPaymentInvoice(null);
        fetchData();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to record payment");
    } finally {
      setIsRecordingPayment(false);
    }
  };

  // Status Badge Helper
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            PAID
          </span>
        );
      case "PARTIALLY_PAID":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            PARTIAL
          </span>
        );
      case "OVERDUE":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-rose-100 text-rose-800 border border-rose-200 animate-pulse">
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            OVERDUE
          </span>
        );
      case "VOID":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-slate-100 text-slate-500 border border-slate-200">
            <Ban className="w-3 h-3 text-slate-400" />
            VOID
          </span>
        );
      case "DRAFT":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-slate-100 text-slate-700 border border-slate-200">
            DRAFT
          </span>
        );
      case "ISSUED":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-100 text-blue-800 border border-blue-200">
            ISSUED
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Wholesale Statements & Customer Invoices
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              BILLING CYCLES
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Periodic settlement statements, CDR volume summaries, and remittance tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            className="font-mono text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>

          <Button
            onClick={() => setIsTrafficModalOpen(true)}
            variant="outline"
            size="sm"
            className="font-mono text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50"
          >
            <Zap className="w-3.5 h-3.5 text-indigo-600" />
            <span>Generate from Traffic</span>
          </Button>

          <Button
            onClick={() => setIsCreateModalOpen(true)}
            size="sm"
            className="font-mono text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Invoice</span>
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Total Invoiced (Billed)"
          value={formatCurrency(summary?.totalBilled ?? 0)}
          subtitle={`${summary?.totalCount ?? 0} total statements issued`}
          icon={Receipt}
          highlightColor="blue"
        />
        <StatCard
          title="Outstanding Balance Due"
          value={formatCurrency(summary?.totalOutstanding ?? 0)}
          subtitle="Pending client remittance"
          icon={AlertTriangle}
          highlightColor="amber"
        />
        <StatCard
          title="Collected Remittances"
          value={formatCurrency(summary?.totalPaid ?? 0)}
          subtitle="Settled & reconciled"
          icon={CheckCircle2}
          highlightColor="emerald"
        />
        <StatCard
          title="Overdue Statements"
          value={summary?.overdueCount ?? 0}
          subtitle="Exceeded Net payment terms"
          icon={Clock}
          highlightColor="rose"
        />
      </div>

      {/* Main Table Card */}
      <Card className="overflow-hidden">
        {/* Controls Toolbar */}
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search Invoice #, customer, period..."
          filters={[
            {
              key: "status",
              label: "Status",
              value: table.filters.status,
              options: [
                { label: "All Status", value: "ALL" },
                { label: "Issued (Unpaid)", value: "ISSUED" },
                { label: "Partially Paid", value: "PARTIALLY_PAID" },
                { label: "Fully Paid", value: "PAID" },
                { label: "Overdue", value: "OVERDUE" },
                { label: "Draft", value: "DRAFT" },
                { label: "Void", value: "VOID" },
              ],
              onChange: (v) => table.setFilter("status", v),
            },
            {
              key: "customerId",
              label: "Customer",
              value: table.filters.customerId,
              options: [
                { label: "All Customers", value: "ALL" },
                ...customers.map((c) => ({
                  label: `${c.displayName} (${c.customerCode})`,
                  value: c.id,
                })),
              ],
              onChange: (v) => table.setFilter("customerId", v),
            },
          ]}
          startDate={table.startDate}
          endDate={table.endDate}
          onStartDateChange={table.setStartDate}
          onEndDateChange={table.setEndDate}
          hasActiveFilters={table.hasActiveFilters}
          onResetFilters={table.resetFilters}
        />

        {/* Table Content */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
              <p className="text-xs font-mono text-slate-500">Loading wholesale invoices...</p>
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-700">No Invoices Found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {table.hasActiveFilters
                  ? "No statements match the selected filter criteria."
                  : "No billing invoices currently exist in the database. Generate an invoice from CDR traffic records or create a manual statement."}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Button
                  onClick={() => setIsTrafficModalOpen(true)}
                  variant="outline"
                  size="sm"
                  className="font-mono text-xs"
                >
                  <Zap className="w-3.5 h-3.5 text-indigo-600 mr-1" />
                  <span>Generate from Traffic</span>
                </Button>
                <Button
                  onClick={() => setIsCreateModalOpen(true)}
                  size="sm"
                  className="font-mono text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  <span>Create Manual Invoice</span>
                </Button>
              </div>
            </div>
          ) : (
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3">Invoice #</TableHead>
                  <TableHead className="py-2.5 px-3 font-sans">Customer</TableHead>
                  <TableHead className="py-2.5 px-3">Billing Cycle Period</TableHead>
                  <TableHead className="py-2.5 px-3 text-right">SMS Volume</TableHead>
                  <DataTableSortableHead
                    label="Billed Amount"
                    field="totalAmount"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3 text-right"
                  />
                  <DataTableSortableHead
                    label="Due Date"
                    field="dueDate"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <DataTableSortableHead
                    label="Status"
                    field="status"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <TableHead className="py-2.5 px-3 text-right font-sans">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <TableRow key={inv.id} className="hover:bg-slate-50 transition-colors">
                    {/* Invoice Number */}
                    <TableCell className="py-2.5 px-3">
                      <button
                        onClick={() => handleViewStatement(inv.id)}
                        className="font-bold text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>{inv.invoiceNumber}</span>
                      </button>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Terms: {inv.paymentTerms}
                      </div>
                    </TableCell>

                    {/* Customer */}
                    <TableCell className="py-2.5 px-3 font-sans">
                      <Link
                        href={`/customers`}
                        className="font-bold text-slate-800 hover:underline"
                      >
                        {inv.customer?.displayName || "Customer"}
                      </Link>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {inv.customer?.customerCode}
                      </div>
                    </TableCell>

                    {/* Period */}
                    <TableCell className="py-2.5 px-3 text-slate-700">
                      <div className="font-semibold text-slate-800">{inv.period}</div>
                      <div className="text-[10px] text-slate-400">
                        {inv.periodStart.slice(0, 10)} to {inv.periodEnd.slice(0, 10)}
                      </div>
                    </TableCell>

                    {/* SMS Volume */}
                    <TableCell className="py-2.5 px-3 text-right">
                      <div className="font-bold text-slate-900">{formatNumber(inv.totalMessages)}</div>
                      <div className="text-[10px] text-slate-400">
                        avg ${Number(inv.averageRate).toFixed(4)}/msg
                      </div>
                    </TableCell>

                    {/* Billed Amount */}
                    <TableCell className="py-2.5 px-3 text-right">
                      <div className="font-bold text-slate-900 text-xs">
                        {formatCurrency(Number(inv.totalAmount), inv.currency)}
                      </div>
                      {Number(inv.balanceDue) > 0 && inv.status !== "PAID" ? (
                        <div className="text-[10px] text-amber-600 font-semibold">
                          Due: {formatCurrency(Number(inv.balanceDue), inv.currency)}
                        </div>
                      ) : (
                        <div className="text-[10px] text-emerald-600 font-semibold">Settled</div>
                      )}
                    </TableCell>

                    {/* Due Date */}
                    <TableCell className="py-2.5 px-3 text-slate-500">
                      <div>{formatDateTime(inv.dueDate)}</div>
                      {inv.paidAt && (
                        <div className="text-[10px] text-emerald-600">
                          Paid: {formatDateTime(inv.paidAt)}
                        </div>
                      )}
                    </TableCell>

                    {/* Status */}
                    <TableCell className="py-2.5 px-3">
                      {renderStatusBadge(inv.status)}
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="py-2.5 px-3 text-right font-sans">
                      <div className="flex items-center justify-end gap-1.5">
                        {Number(inv.balanceDue) > 0 && inv.status !== "VOID" && (
                          <Button
                            onClick={() => {
                              setPaymentInvoice(inv);
                              setPaymentForm({
                                amount: Number(inv.balanceDue),
                                paymentMethod: "BANK_WIRE",
                                transactionReference: "",
                                notes: `Settlement for invoice #${inv.invoiceNumber}`,
                              });
                            }}
                            variant="outline"
                            size="xs"
                            className="text-[10px] font-mono h-6 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          >
                            <CreditCard className="w-3 h-3 mr-1" />
                            Record Pay
                          </Button>
                        )}

                        <Button
                          onClick={() => handleViewStatement(inv.id)}
                          variant="ghost-primary"
                          size="xs"
                          className="text-[10px] font-mono h-6"
                        >
                          Statement &rarr;
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        <DataTablePagination
          pagination={pagination}
          onPageChange={table.setPage}
          onLimitChange={table.setLimit}
          loading={loading}
        />
      </Card>

      {/* MODAL 1: Carrier Printable Invoice Statement Modal */}
      {selectedInvoice && (
        <Modal
          isOpen={!!selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
          title={`Wholesale Settlement Statement: ${selectedInvoice.invoiceNumber}`}
          subtitle="Official billing statement and wire remittance advice"
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs font-sans print:p-0">
            {/* Action Bar (Top) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                {renderStatusBadge(selectedInvoice.status)}
                <span className="text-slate-400 font-mono text-[10px]">
                  Generated: {formatDateTime(selectedInvoice.createdAt)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  onClick={() => window.print()}
                  variant="outline"
                  size="xs"
                  className="font-mono text-xs"
                >
                  <Printer className="w-3.5 h-3.5 mr-1" />
                  Print Statement
                </Button>
              </div>
            </div>

            {/* Carrier Invoice Header */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <div className="font-bold text-slate-900 text-sm tracking-tight flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <span>REVOX TELECOM INTERNATIONAL</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Wholesale Carrier Services &bull; Singapore Hub
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  6 Battery Road, Marina Bay, Singapore 049909
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  billing@revoxtelecom.com &bull; +65 6721 9000
                </p>
              </div>

              <div className="text-right">
                <div className="text-lg font-bold font-mono text-blue-600">
                  {selectedInvoice.invoiceNumber}
                </div>
                <div className="text-[11px] text-slate-600 font-semibold">
                  Statement Period: {selectedInvoice.period}
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  Issue Date: {selectedInvoice.issueDate.slice(0, 10)}
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  Payment Due Date: {selectedInvoice.dueDate.slice(0, 10)} ({selectedInvoice.paymentTerms})
                </div>
              </div>
            </div>

            {/* Bill To Customer Information */}
            <div className="p-3 border border-slate-200 rounded-lg bg-white">
              <div className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wider mb-1">
                BILL TO (CLIENT ACCOUNT)
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-800 text-sm">
                    {selectedInvoice.customer?.displayName}
                  </div>
                  {selectedInvoice.customer?.companyName && (
                    <div className="text-slate-600">{selectedInvoice.customer.companyName}</div>
                  )}
                  <div className="text-slate-500 font-mono text-[11px]">
                    Customer Code: {selectedInvoice.customer?.customerCode}
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-600 space-y-0.5">
                  <div>Email: {selectedInvoice.customer?.email || "—"}</div>
                  <div>Country: {selectedInvoice.customer?.country || "International"}</div>
                  <div>Billing Currency: {selectedInvoice.currency}</div>
                </div>
              </div>
            </div>

            {/* Line Items / Destination CDR Breakdown */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <Table className="w-full text-xs font-mono text-[11px]">
                <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                  <TableRow>
                    <TableHead className="py-2 px-3 font-sans">Destination / Network</TableHead>
                    <TableHead className="py-2 px-3">Country</TableHead>
                    <TableHead className="py-2 px-3 text-right">Billable SMS</TableHead>
                    <TableHead className="py-2 px-3 text-right">Rate ({selectedInvoice.currency})</TableHead>
                    <TableHead className="py-2 px-3 text-right">Total Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {selectedInvoice.items && selectedInvoice.items.length > 0 ? (
                    selectedInvoice.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="py-2 px-3 font-sans font-medium text-slate-800">
                          {item.destination}
                          {item.prefix && (
                            <span className="text-[10px] text-slate-400 ml-1 font-mono">
                              (prefix: {item.prefix})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2 px-3">
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700">
                            {item.countryCode}
                          </span>
                        </TableCell>
                        <TableCell className="py-2 px-3 text-right font-bold text-slate-900">
                          {formatNumber(item.volume)}
                        </TableCell>
                        <TableCell className="py-2 px-3 text-right text-slate-600">
                          ${Number(item.unitRate).toFixed(4)}
                        </TableCell>
                        <TableCell className="py-2 px-3 text-right font-bold text-slate-900">
                          {formatCurrency(Number(item.totalAmount), selectedInvoice.currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="py-3 text-center text-slate-400">
                        Summary statement (detailed CDR volume: {formatNumber(selectedInvoice.totalMessages)} SMS)
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Financial Summary Calculation Box */}
            <div className="flex justify-end">
              <div className="w-72 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 font-mono text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Amount:</span>
                  <span className="font-bold">
                    {formatCurrency(Number(selectedInvoice.subtotal), selectedInvoice.currency)}
                  </span>
                </div>
                {Number(selectedInvoice.taxAmount) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>VAT / Tax ({selectedInvoice.taxRate}%):</span>
                    <span>{formatCurrency(Number(selectedInvoice.taxAmount), selectedInvoice.currency)}</span>
                  </div>
                )}
                {Number(selectedInvoice.discountAmount) > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount / Credits:</span>
                    <span>-{formatCurrency(Number(selectedInvoice.discountAmount), selectedInvoice.currency)}</span>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-1.5 flex justify-between text-sm font-bold text-slate-900">
                  <span>Total Due:</span>
                  <span className="text-blue-600">
                    {formatCurrency(Number(selectedInvoice.totalAmount), selectedInvoice.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 pt-1 border-t border-slate-200/60">
                  <span>Amount Paid:</span>
                  <span className="text-emerald-700 font-semibold">
                    {formatCurrency(Number(selectedInvoice.paidAmount), selectedInvoice.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold bg-amber-50 p-1.5 rounded border border-amber-200 text-xs">
                  <span>Balance Due:</span>
                  <span className="text-amber-800">
                    {formatCurrency(Number(selectedInvoice.balanceDue), selectedInvoice.currency)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bank Wire Remittance Advice */}
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-blue-950 font-sans text-xs">
              <div className="font-bold flex items-center gap-1.5 mb-1.5 font-mono uppercase text-[11px] text-blue-900">
                <Building2 className="w-3.5 h-3.5 text-blue-700" />
                <span>BANK WIRE REMITTANCE INSTRUCTIONS</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div>
                  <span className="text-slate-500">Beneficiary: </span>
                  <span className="font-semibold">
                    {selectedInvoice.bankDetails?.beneficiaryName || "Revox Telecom International Pte. Ltd."}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Bank: </span>
                  <span className="font-semibold">
                    {selectedInvoice.bankDetails?.bankName || "Standard Chartered Bank (Singapore)"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">SWIFT / BIC: </span>
                  <span className="font-bold text-blue-800">
                    {selectedInvoice.bankDetails?.swiftBic || "SCBLSG22XXX"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Account / IBAN: </span>
                  <span className="font-bold text-blue-800">
                    {selectedInvoice.bankDetails?.iban || selectedInvoice.bankDetails?.accountNumber || "SG72SCBL0108274919201"}
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-blue-800/80 mt-1.5 font-sans">
                Please quote statement reference <strong className="font-mono">{selectedInvoice.invoiceNumber}</strong> on wire advice.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <Button onClick={() => setSelectedInvoice(null)} variant="outline" size="sm">
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 2: Create Manual Invoice */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Wholesale Customer Invoice"
        subtitle="Generate a settlement statement with destination line items"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateManualSubmit} className="space-y-4 text-xs font-sans">
          {/* Customer Selection */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Customer *</label>
            <Select
              value={manualForm.customerId || (customers.length > 0 ? customers[0].id : undefined)}
              onValueChange={(v) => setManualForm({ ...manualForm, customerId: v })}
            >
              <SelectTrigger className="w-full font-mono text-xs">
                <SelectValue placeholder="Select Customer" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.displayName} ({c.customerCode})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Period Description */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Billing Period Description *</label>
            <Input
              type="text"
              value={manualForm.period}
              onChange={(e) => setManualForm({ ...manualForm, period: e.target.value })}
              placeholder="e.g. November 2026 Monthly Statement"
              className="w-full text-xs"
              required
            />
          </div>

          {/* Dates & Terms */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Cycle Start *</label>
              <Input
                type="date"
                value={manualForm.periodStart}
                onChange={(e) => setManualForm({ ...manualForm, periodStart: e.target.value })}
                className="w-full text-xs font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Cycle End *</label>
              <Input
                type="date"
                value={manualForm.periodEnd}
                onChange={(e) => setManualForm({ ...manualForm, periodEnd: e.target.value })}
                className="w-full text-xs font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Payment Due Date *</label>
              <Input
                type="date"
                value={manualForm.dueDate}
                onChange={(e) => setManualForm({ ...manualForm, dueDate: e.target.value })}
                className="w-full text-xs font-mono"
                required
              />
            </div>
          </div>

          {/* Line Items Builder */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-slate-700 font-semibold">
                Destination Traffic Line Items ({manualForm.items.length})
              </label>
              <Button
                type="button"
                onClick={handleAddLineItem}
                variant="outline"
                size="xs"
                className="font-mono text-[10px] h-6"
              >
                <Plus className="w-3 h-3 mr-1" />
                Add Line Item
              </Button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-slate-50">
              {manualForm.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 bg-white border border-slate-200 rounded-md grid grid-cols-12 gap-2 items-center text-xs"
                >
                  <div className="col-span-5">
                    <input
                      type="text"
                      placeholder="Destination / Network"
                      value={item.destination}
                      onChange={(e) => handleUpdateLineItem(idx, "destination", e.target.value)}
                      className="w-full px-2 py-1 border border-slate-200 rounded text-xs"
                      required
                    />
                  </div>
                  <div className="col-span-2">
                    <CountrySelect
                      valueKey="iso2"
                      value={item.countryCode}
                      onChange={(val) => handleUpdateLineItem(idx, "countryCode", val)}
                      placeholder="Country"
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      placeholder="Volume"
                      value={item.volume}
                      onChange={(e) => handleUpdateLineItem(idx, "volume", Number(e.target.value))}
                      className="w-full px-2 py-1 border border-slate-200 rounded text-xs font-mono text-right"
                      required
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      step="0.0001"
                      placeholder="Rate ($)"
                      value={item.unitRate}
                      onChange={(e) => handleUpdateLineItem(idx, "unitRate", Number(e.target.value))}
                      className="w-full px-2 py-1 border border-slate-200 rounded text-xs font-mono text-right"
                      required
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveLineItem(idx)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Remove Item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Calculated Preview */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between text-xs font-mono text-blue-900">
            <div>
              <span>Computed Total: </span>
              <strong className="text-sm font-bold text-blue-800">
                {formatCurrency(manualTotal, manualForm.currency)}
              </strong>
            </div>
            <div className="text-[11px] text-blue-700">
              {formatNumber(manualForm.items.reduce((s, i) => s + (Number(i.volume) || 0), 0))} SMS billable
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              variant="ghost"
              size="sm"
              disabled={isSubmittingCreate}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmittingCreate}>
              {isSubmittingCreate ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Generating...
                </>
              ) : (
                "Issue Statement"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: Generate from CDR Traffic */}
      <Modal
        isOpen={isTrafficModalOpen}
        onClose={() => setIsTrafficModalOpen(false)}
        title="Auto-Generate Invoice from Platform CDRs"
        subtitle="Calculates billable SMS volumes and rates directly from the CustomerMessage table"
        maxWidth="md"
      >
        <form onSubmit={handleGenerateTrafficSubmit} className="space-y-4 text-xs font-sans">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Customer *</label>
            <Select
              value={trafficForm.customerId || (customers.length > 0 ? customers[0].id : undefined)}
              onValueChange={(v) => setTrafficForm({ ...trafficForm, customerId: v })}
            >
              <SelectTrigger className="w-full font-mono text-xs">
                <SelectValue placeholder="Select Customer" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.displayName} ({c.customerCode})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Start Date *</label>
              <Input
                type="date"
                value={trafficForm.periodStart}
                onChange={(e) => setTrafficForm({ ...trafficForm, periodStart: e.target.value })}
                className="w-full text-xs font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">End Date *</label>
              <Input
                type="date"
                value={trafficForm.periodEnd}
                onChange={(e) => setTrafficForm({ ...trafficForm, periodEnd: e.target.value })}
                className="w-full text-xs font-mono"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Payment Terms</label>
            <Select
              value={trafficForm.paymentTerms}
              onValueChange={(v) => setTrafficForm({ ...trafficForm, paymentTerms: v })}
            >
              <SelectTrigger className="w-full font-mono text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Net-7">Net-7 (Due in 7 days)</SelectItem>
                <SelectItem value="Net-15">Net-15 (Standard Wholesale)</SelectItem>
                <SelectItem value="Net-30">Net-30 (Tier-1 Carrier)</SelectItem>
                <SelectItem value="Due on Receipt">Due on Receipt (Prepaid)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
            <div className="font-bold flex items-center gap-1 text-amber-800">
              <Zap className="w-3.5 h-3.5" />
              <span>Real-Time Traffic Aggregation</span>
            </div>
            <p className="mt-0.5">
              The billing engine will aggregate all delivered SMS records in this date window, group by destination prefix, and compute final settlement amounts using agreed customer rate cards.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              onClick={() => setIsTrafficModalOpen(false)}
              variant="ghost"
              size="sm"
              disabled={isSubmittingTraffic}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmittingTraffic}>
              {isSubmittingTraffic ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Aggregating CDRs...
                </>
              ) : (
                "Generate Statement"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 4: Record Payment / Remittance Dialog */}
      {paymentInvoice && (
        <Modal
          isOpen={!!paymentInvoice}
          onClose={() => setPaymentInvoice(null)}
          title={`Record Remittance: Invoice #${paymentInvoice.invoiceNumber}`}
          subtitle={`Client: ${paymentInvoice.customer?.displayName} &bull; Outstanding: ${formatCurrency(Number(paymentInvoice.balanceDue), paymentInvoice.currency)}`}
          maxWidth="md"
        >
          <form onSubmit={handleRecordPaymentSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Payment Amount ($) *</label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                max={Number(paymentInvoice.balanceDue)}
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                className="w-full text-xs font-mono font-bold"
                required
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Full or partial remittance against balance due
              </p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Settlement Channel *</label>
              <Select
                value={paymentForm.paymentMethod}
                onValueChange={(v: any) => setPaymentForm({ ...paymentForm, paymentMethod: v })}
              >
                <SelectTrigger className="w-full font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BANK_WIRE">Bank Wire (SWIFT / Fedwire)</SelectItem>
                  <SelectItem value="WALLET_DEDUCTION">Customer Wallet Debit</SelectItem>
                  <SelectItem value="CREDIT_CARD">Corporate Credit Card</SelectItem>
                  <SelectItem value="CRYPTO_USDT">Crypto Settlement (USDT TRC-20)</SelectItem>
                  <SelectItem value="MANUAL_SETTLEMENT">Manual Clearing / Offset</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Bank Reference / Wire Transaction ID
              </label>
              <Input
                type="text"
                placeholder="e.g. SCBL-WIRE-20261118-0912"
                value={paymentForm.transactionReference}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, transactionReference: e.target.value })
                }
                className="w-full text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Remittance Notes</label>
              <Input
                type="text"
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                className="w-full text-xs"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
              <Button
                type="button"
                onClick={() => setPaymentInvoice(null)}
                variant="ghost"
                size="sm"
                disabled={isRecordingPayment}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isRecordingPayment}>
                {isRecordingPayment ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                    Recording...
                  </>
                ) : (
                  "Record Remittance"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading invoices...</div>}>
      <InvoicesContent />
    </Suspense>
  );
}
