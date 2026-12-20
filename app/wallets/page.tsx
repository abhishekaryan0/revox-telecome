"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  Wallet,
  Plus,
  Minus,
  Sliders,
  History,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Loader2,
  ArrowUpRight,
  ShieldAlert,
} from "lucide-react";
import {
  customersApi,
  type CustomerWalletRecord,
  ApiClientError,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { Modal } from "@/components/ui/modal";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServerTable, type ServerPaginationMeta } from "@/hooks/use-server-table";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableSortableHead } from "@/components/data-table/DataTableSortableHead";

function WalletsContent() {
  const [wallets, setWallets] = useState<CustomerWalletRecord[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [stats, setStats] = useState({
    totalBalance: 0,
    totalCreditLimit: 0,
    totalWallets: 0,
  });

  const table = useServerTable({
    defaultLimit: 25,
    defaultSortBy: "updatedAt",
    defaultFilters: { status: "ALL" },
  });

  // Modal State
  const [selectedWallet, setSelectedWallet] = useState<CustomerWalletRecord | null>(null);
  const [actionType, setActionType] = useState<"DEPOSIT" | "REFUND" | "CREDIT_ADJUSTMENT">("DEPOSIT");
  const [amount, setAmount] = useState<number>(100);
  const [description, setDescription] = useState("Wire transfer prepayment top-up");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchWallets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await customersApi.listAllWallets({
        page: table.queryParams.page,
        limit: table.queryParams.limit,
        search: table.queryParams.search || undefined,
        status: table.queryParams.filters.status,
        sortBy: table.queryParams.sortBy,
        sortOrder: table.queryParams.sortOrder,
        signal: table.getAbortSignal(),
      });
      if (res.data) {
        setWallets(res.data.items || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        const msg = err instanceof ApiClientError ? err.message : "Failed to load customer wallets";
        console.error(err);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [table.queryParams, table.getAbortSignal]);

  useEffect(() => {
    fetchWallets();
  }, [fetchWallets]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchWallets();
  };

  const handleOpenAction = (wallet: CustomerWalletRecord, type: typeof actionType) => {
    setSelectedWallet(wallet);
    setActionType(type);
    setAmount(100);
    setDescription(
      type === "DEPOSIT"
        ? "Prepaid wire deposit top-up"
        : type === "REFUND"
        ? "Reconciliation refund credit"
        : "Credit limit expansion adjustment"
    );
    setIsModalOpen(true);
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWallet) return;
    if (amount <= 0) {
      toast.error("Please enter an amount greater than 0");
      return;
    }
    if (!description.trim()) {
      toast.error("Please provide a reason for this financial adjustment");
      return;
    }

    try {
      setIsSubmitting(true);
      await customersApi.adjustWallet(selectedWallet.customerId, {
        type: actionType,
        amount: Number(amount),
        description: description.trim(),
      });

      toast.success(
        `${actionType === "DEPOSIT" ? "Deposit" : actionType === "REFUND" ? "Refund" : "Credit adjustment"} of $${amount} processed!`,
        { description: `Customer: ${selectedWallet.customerName}` }
      );
      setIsModalOpen(false);
      fetchWallets();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to adjust wallet balance");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredWallets = wallets;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Customer Wallet & Wholesale Credit Console
            </h1>
            <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded uppercase">
              BILLING ENGINE
            </span>
            <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
              {wallets.length} Customer {wallets.length === 1 ? "Wallet" : "Wallets"}
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Manage prepaid customer account balances, credit ceilings, available funds, and double-entry ledger entries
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
            <Link href="/customers">
              Customer Directory
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          title="Total Customer Balance"
          value={formatCurrency(stats.totalBalance)}
          subtitle="Prepaid Ingress Reserve"
          icon={Wallet}
          highlightColor="emerald"
        />
        <StatCard
          title="Total Credit Approved"
          value={formatCurrency(stats.totalCreditLimit)}
          subtitle="Post-paid Credit Ceilings"
          icon={DollarSign}
          highlightColor="blue"
        />
        <StatCard
          title="Total Available Funds"
          value={formatCurrency(stats.totalBalance + stats.totalCreditLimit)}
          subtitle="Combined Purchasing Power"
          icon={CheckCircle2}
          highlightColor="amber"
        />
      </div>

      {/* Wallets Table */}
      <Card className="overflow-hidden">
        <DataTableToolbar
          searchValue={table.searchInput}
          onSearchChange={table.setSearchInput}
          searchPlaceholder="Search customer wallet, code, currency..."
          filters={[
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
          hasActiveFilters={table.hasActiveFilters}
          onResetFilters={table.resetFilters}
        />

        {loading ? (
          <div className="p-12 text-center text-slate-500 font-sans">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
            Loading customer wallets, please wait...
          </div>
        ) : filteredWallets.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-sans space-y-3">
            <Wallet className="w-8 h-8 mx-auto text-slate-400 stroke-[1.5]" />
            <div className="text-sm font-semibold text-slate-700">No customer wallets found</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Wallets are automatically created when new customers are provisioned.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3 font-sans">Customer Gateway</TableHead>
                  <TableHead className="py-2.5 px-3">Available Balance</TableHead>
                  <DataTableSortableHead
                    label="Prepaid Reserve"
                    field="balance"
                    sortBy={table.sortBy}
                    sortOrder={table.sortOrder}
                    onSort={table.toggleSort}
                    className="py-2.5 px-3"
                  />
                  <TableHead className="py-2.5 px-3">Credit Limit</TableHead>
                  <TableHead className="py-2.5 px-3">Currency</TableHead>
                  <TableHead className="py-2.5 px-3">Last Ledger Action</TableHead>
                  <TableHead className="py-2.5 px-3">Status</TableHead>
                  <TableHead className="py-2.5 px-3 text-right font-sans">Financial Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {filteredWallets.map((w) => {
                  const lastTx = w.transactions && w.transactions[0];

                  return (
                    <TableRow key={w.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Customer */}
                      <TableCell className="py-3 px-3 font-sans">
                        <Link
                          href={`/customers/${w.customerId}`}
                          className="font-bold text-blue-600 hover:underline flex items-center gap-1"
                        >
                          {w.customerName}
                          <ArrowUpRight className="w-3 h-3 text-slate-400" />
                        </Link>
                        <span className="block text-[10px] text-slate-400 font-mono">
                          {w.customerCode}
                          {w.companyName && w.companyName !== w.customerName ? ` • ${w.companyName}` : ""}
                        </span>
                      </TableCell>

                      {/* Available Balance */}
                      <TableCell className="py-3 px-3 font-bold text-emerald-700 text-xs">
                        ${w.availableBalance.toFixed(4)}
                      </TableCell>

                      {/* Prepaid Balance */}
                      <TableCell className="py-3 px-3 text-slate-800 font-semibold">
                        ${w.balance.toFixed(4)}
                      </TableCell>

                      {/* Credit Limit */}
                      <TableCell className="py-3 px-3 text-slate-600">
                        {w.creditLimit > 0 ? (
                          <span className="text-blue-700 font-bold">${w.creditLimit.toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-400">$0.00</span>
                        )}
                      </TableCell>

                      {/* Currency */}
                      <TableCell className="py-3 px-3 font-bold text-slate-700">
                        {w.currency}
                      </TableCell>

                      {/* Last Ledger Action */}
                      <TableCell className="py-3 px-3 text-slate-500">
                        {lastTx ? (
                          <div>
                            <span className="font-bold text-slate-800 block text-[10px]">
                              {lastTx.type}: ${lastTx.amount.toFixed(2)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(lastTx.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Initial Setup</span>
                        )}
                      </TableCell>

                      {/* Status */}
                      <TableCell className="py-3 px-3">
                        <StatusBadge status={w.accountStatus} />
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="py-3 px-3 text-right font-sans">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            onClick={() => handleOpenAction(w, "DEPOSIT")}
                            variant="secondary"
                            size="xs"
                            className="h-7 text-[10px]"
                          >
                            <Plus className="w-3 h-3 mr-0.5 text-emerald-600" />
                            Deposit
                          </Button>

                          <Button
                            onClick={() => handleOpenAction(w, "CREDIT_ADJUSTMENT")}
                            variant="outline"
                            size="xs"
                            className="h-7 text-[10px]"
                          >
                            <Sliders className="w-3 h-3 mr-0.5 text-blue-600" />
                            Credit
                          </Button>

                          <Button asChild variant="ghost" size="icon-xs" className="h-7 w-7">
                            <Link href={`/customers/${w.customerId}`} title="View Full Ledger History">
                              <History className="w-3.5 h-3.5 text-slate-500" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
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

      {/* Financial Action Modal */}
      {selectedWallet && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={`Financial Ledger: ${selectedWallet.customerName}`}
          subtitle={`Current Available Balance: $${selectedWallet.availableBalance.toFixed(4)} ${selectedWallet.currency}`}
          maxWidth="md"
        >
          <form onSubmit={handleConfirmAction} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Transaction Type *</label>
              <Select
                value={actionType}
                onValueChange={(v) => setActionType(v as any)}
              >
                <SelectTrigger className="w-full font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DEPOSIT">Credit Deposit (Prepaid Wire Top-up)</SelectItem>
                  <SelectItem value="REFUND">Refund / Settlement Adjustment</SelectItem>
                  <SelectItem value="CREDIT_ADJUSTMENT">Post-paid Credit Limit Adjustment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Adjustment Amount ({selectedWallet.currency}) *
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="w-full text-xs font-mono font-bold text-blue-700"
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Audit Reason / Ledger Description *
              </label>
              <Input
                type="text"
                placeholder="e.g. Wire transfer ref WT-904128"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs font-mono"
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Recorded permanently in the customer's financial double-entry ledger.
              </span>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
              <Button type="button" onClick={() => setIsModalOpen(false)} variant="outline" size="sm">
                Cancel
              </Button>
              <Button type="submit" variant="dark" size="sm" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                Execute Transaction
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function WalletsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading wallets...</div>}>
      <WalletsContent />
    </Suspense>
  );
}
