"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Activity, RefreshCw, Loader2 } from "lucide-react";
import { dlrRetryApi, ApiClientError } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

export default function DlrAnalyticsPage() {
  const [tab, setTab] = useState<"customers" | "suppliers" | "countries">("customers");
  const [windowRange, setWindowRange] = useState("24h");
  const [customerRows, setCustomerRows] = useState<any[]>([]);
  const [supplierRows, setSupplierRows] = useState<any[]>([]);
  const [countryRows, setCountryRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMetrics = useCallback(async () => {
    try {
      setLoading(true);
      const [cRes, sRes, coRes] = await Promise.all([
        dlrRetryApi.getCustomerMetrics({ window: windowRange }),
        dlrRetryApi.getSupplierMetrics({ window: windowRange }),
        dlrRetryApi.getCountryMetrics({ window: windowRange }),
      ]);
      if (cRes.data?.items) setCustomerRows(cRes.data.items);
      if (sRes.data?.items) setSupplierRows(sRes.data.items);
      if (coRes.data?.items) setCountryRows(coRes.data.items);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load DLR analytics");
    } finally {
      setLoading(false);
    }
  }, [windowRange]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            DLR Quality, Supplier Performance &amp; Margin Analytics
          </h1>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Isolated per-customer, per-country, and per-supplier DLR quality calculated over unique logical SMS outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select value={windowRange} onValueChange={setWindowRange}>
            <SelectTrigger className="w-36 h-8 text-xs font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1h">Last 1 Hour</SelectItem>
              <SelectItem value="6h">Last 6 Hours</SelectItem>
              <SelectItem value="24h">Last 24 Hours</SelectItem>
              <SelectItem value="7d">Last 7 Days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={loadMetrics} disabled={loading} className="h-8 text-xs font-mono">
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-lg">
          <TabsTrigger value="customers" className="text-xs font-mono">Customer DLR &amp; Margin</TabsTrigger>
          <TabsTrigger value="suppliers" className="text-xs font-mono">Supplier Performance</TabsTrigger>
          <TabsTrigger value="countries" className="text-xs font-mono">Country DLR Breakdown</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <Card className="p-10 flex items-center justify-center text-slate-500 font-mono text-xs gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Calculating DLR metrics...
        </Card>
      ) : (
        <Card className="overflow-hidden border border-slate-200">
          {tab === "customers" && (
            <div className="overflow-x-auto">
              <Table className="w-full text-xs font-mono text-[11px]">
                <TableHeader className="bg-slate-100 text-slate-600 uppercase">
                  <TableRow>
                    <TableHead className="py-2.5 px-3">Customer</TableHead>
                    <TableHead className="py-2.5 px-3">Retry</TableHead>
                    <TableHead className="py-2.5 px-3">Submitted</TableHead>
                    <TableHead className="py-2.5 px-3">Delivered</TableHead>
                    <TableHead className="py-2.5 px-3">Failed</TableHead>
                    <TableHead className="py-2.5 px-3">Pending</TableHead>
                    <TableHead className="py-2.5 px-3">Actual / Target DLR</TableHead>
                    <TableHead className="py-2.5 px-3">Recovered</TableHead>
                    <TableHead className="py-2.5 px-3">Revenue</TableHead>
                    <TableHead className="py-2.5 px-3">Sup Cost (Retry)</TableHead>
                    <TableHead className="py-2.5 px-3">Gross Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {customerRows.map((r) => (
                    <TableRow key={r.customerId}>
                      <TableCell className="py-2.5 px-3 font-sans font-bold">
                        <Link href={`/customers/${r.customerId}`} className="text-blue-600 hover:underline">
                          {r.customerName}
                        </Link>
                      </TableCell>
                      <TableCell className="py-2.5 px-3">
                        <StatusBadge status={r.intelligentRetryEnabled ? "ACTIVE" : "INACTIVE"} />
                      </TableCell>
                      <TableCell className="py-2.5 px-3">{r.submittedCount}</TableCell>
                      <TableCell className="py-2.5 px-3 text-emerald-700 font-bold">{r.deliveredCount}</TableCell>
                      <TableCell className="py-2.5 px-3 text-rose-700">
                        {r.undeliveredCount + r.expiredCount + r.rejectedCount}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-amber-700">{r.pendingCount}</TableCell>
                      <TableCell className="py-2.5 px-3">
                        <strong>{r.dlrPercentage}%</strong> / {r.targetDlrPercentage}%
                      </TableCell>
                      <TableCell className="py-2.5 px-3">
                        {r.recoveredCount} ({r.retryRecoveryRate}%)
                      </TableCell>
                      <TableCell className="py-2.5 px-3">{formatCurrency(r.revenue, "USD")}</TableCell>
                      <TableCell className="py-2.5 px-3">
                        {formatCurrency(r.totalSupplierCost, "USD")} ({formatCurrency(r.retrySupplierCost, "USD")})
                      </TableCell>
                      <TableCell
                        className={`py-2.5 px-3 font-bold ${
                          r.grossProfit < 0 ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        {formatCurrency(r.grossProfit, "USD")} ({r.marginPercentage}%)
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {tab === "suppliers" && (
            <div className="overflow-x-auto">
              <Table className="w-full text-xs font-mono text-[11px]">
                <TableHeader className="bg-slate-100 text-slate-600 uppercase">
                  <TableRow>
                    <TableHead className="py-2.5 px-3">Supplier</TableHead>
                    <TableHead className="py-2.5 px-3">Status</TableHead>
                    <TableHead className="py-2.5 px-3">Attempts</TableHead>
                    <TableHead className="py-2.5 px-3">Delivered</TableHead>
                    <TableHead className="py-2.5 px-3">Failed</TableHead>
                    <TableHead className="py-2.5 px-3">DLR %</TableHead>
                    <TableHead className="py-2.5 px-3">Acceptance %</TableHead>
                    <TableHead className="py-2.5 px-3">Error %</TableHead>
                    <TableHead className="py-2.5 px-3">Avg Latency</TableHead>
                    <TableHead className="py-2.5 px-3">Avg / Total Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {supplierRows.map((s) => (
                    <TableRow key={s.supplierId}>
                      <TableCell className="py-2.5 px-3 font-sans font-bold">
                        {s.supplierName}
                        <span className="block text-[10px] font-mono text-slate-400">{s.supplierCode}</span>
                      </TableCell>
                      <TableCell className="py-2.5 px-3">
                        <StatusBadge status={s.status} />
                      </TableCell>
                      <TableCell className="py-2.5 px-3">{s.totalAttempts}</TableCell>
                      <TableCell className="py-2.5 px-3 text-emerald-700 font-bold">{s.deliveredCount}</TableCell>
                      <TableCell className="py-2.5 px-3 text-rose-700">{s.failedCount}</TableCell>
                      <TableCell className="py-2.5 px-3 font-bold">{s.dlrPercentage}%</TableCell>
                      <TableCell className="py-2.5 px-3">{s.acceptanceRate}%</TableCell>
                      <TableCell className="py-2.5 px-3">{s.errorRate}%</TableCell>
                      <TableCell className="py-2.5 px-3">{s.avgLatencyMs} ms</TableCell>
                      <TableCell className="py-2.5 px-3">
                        ${s.avgCost.toFixed(4)} / {formatCurrency(s.totalCost, "USD")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {tab === "countries" && (
            <div className="overflow-x-auto">
              <Table className="w-full text-xs font-mono text-[11px]">
                <TableHeader className="bg-slate-100 text-slate-600 uppercase">
                  <TableRow>
                    <TableHead className="py-2.5 px-3">Country</TableHead>
                    <TableHead className="py-2.5 px-3">Logical SMS</TableHead>
                    <TableHead className="py-2.5 px-3">Delivered</TableHead>
                    <TableHead className="py-2.5 px-3">Pending</TableHead>
                    <TableHead className="py-2.5 px-3">Coverage %</TableHead>
                    <TableHead className="py-2.5 px-3">Actual / Target DLR</TableHead>
                    <TableHead className="py-2.5 px-3">Retry Recovery %</TableHead>
                    <TableHead className="py-2.5 px-3">Health</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {countryRows.map((c) => (
                    <TableRow key={c.countryName}>
                      <TableCell className="py-2.5 px-3 font-sans font-bold">{c.countryName}</TableCell>
                      <TableCell className="py-2.5 px-3">{c.submittedCount}</TableCell>
                      <TableCell className="py-2.5 px-3 text-emerald-700 font-bold">{c.deliveredCount}</TableCell>
                      <TableCell className="py-2.5 px-3 text-amber-700">{c.pendingCount}</TableCell>
                      <TableCell className="py-2.5 px-3">{c.reportingCoverage}%</TableCell>
                      <TableCell className="py-2.5 px-3">
                        <strong>{c.dlrPercentage}%</strong> / {c.targetDlrPercentage}%
                      </TableCell>
                      <TableCell className="py-2.5 px-3">{c.retryRecoveryRate}%</TableCell>
                      <TableCell className="py-2.5 px-3 font-bold">{c.healthStatus}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
