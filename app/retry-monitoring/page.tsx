"use client";

import React, { useState, useEffect, useCallback } from "react";
import { RefreshCw, Search, Loader2, GitBranch } from "lucide-react";
import { dlrRetryApi, ApiClientError } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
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
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

export default function RetryMonitoringPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [lookupId, setLookupId] = useState("");
  const [timeline, setTimeline] = useState<any | null>(null);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await dlrRetryApi.listRetryJobs({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        limit: 100,
      });
      if (res.data) setJobs(res.data);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load retry jobs");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const inspectTimeline = async (messageId: string) => {
    if (!messageId.trim()) return;
    try {
      setLoadingTimeline(true);
      const res = await dlrRetryApi.getMessageTimeline(messageId.trim());
      if (res.data) {
        setTimeline(res.data);
        setLookupId(messageId.trim());
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Message timeline not found");
      setTimeline(null);
    } finally {
      setLoadingTimeline(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Retry Queue &amp; Message Attempt Timeline
          </h1>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Monitor durable retry jobs, multi-gateway failover attempts, raw vs normalized DLRs, and customer notification outbox.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40 h-8 text-xs font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Job States</SelectItem>
              <SelectItem value="PENDING">PENDING</SelectItem>
              <SelectItem value="PROCESSING">PROCESSING</SelectItem>
              <SelectItem value="COMPLETED">COMPLETED</SelectItem>
              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
              <SelectItem value="DEAD_LETTER">DEAD_LETTER</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={loadJobs} disabled={loading} className="h-8 text-xs font-mono">
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Message Timeline Lookup */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <Input
              placeholder="Enter Internal Message ID (e.g. REV-MSG-...) to inspect retry timeline..."
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              className="pl-8 h-9 text-xs font-mono"
            />
          </div>
          <Button
            variant="dark"
            size="sm"
            className="h-9 text-xs font-mono"
            disabled={loadingTimeline || !lookupId.trim()}
            onClick={() => inspectTimeline(lookupId)}
          >
            {loadingTimeline ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <GitBranch className="w-3.5 h-3.5 mr-1" />}
            Inspect Timeline
          </Button>
        </div>

        {timeline && (
          <div className="border-t border-slate-200 pt-4 space-y-4 text-xs font-mono">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-400 block">Logical Message</span>
                <strong className="text-blue-700">{timeline.logicalMessage.messageId}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Customer</span>
                <strong>{timeline.logicalMessage.customerName}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Final Status / DLR</span>
                <strong>
                  {timeline.logicalMessage.status} ({timeline.logicalMessage.dlrStatus || "PENDING"})
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Attempts</span>
                <strong>
                  {timeline.logicalMessage.currentAttempt} / {timeline.logicalMessage.maxAttempts}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Total / Retry Cost</span>
                <strong>
                  {formatCurrency(timeline.logicalMessage.totalSupplierCost, "USD")} (Retry:{" "}
                  {formatCurrency(timeline.logicalMessage.retrySupplierCost, "USD")})
                </strong>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-slate-800 uppercase text-[11px]">Delivery Attempts</h3>
              {(timeline.attempts || []).map((a: any) => (
                <div
                  key={a.id}
                  className="p-2.5 rounded border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white"
                >
                  <div>
                    <span className="font-bold text-slate-900">
                      Attempt {a.attemptNumber}: {a.supplierName}
                    </span>
                    <span className="text-[10px] text-slate-500 ml-2">
                      Raw: {a.rawProviderStatus || a.status} | Normalized: {a.deliveryStatus || a.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Cost: ${Number(a.cost || 0).toFixed(4)} • Latency: {a.latencyMs || 0}ms
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-slate-800 uppercase text-[11px]">Customer DLR Outbox</h3>
              {(timeline.notifications || []).length === 0 ? (
                <p className="text-slate-400">No final customer DLR notification dispatched yet.</p>
              ) : (
                timeline.notifications.map((n: any) => (
                  <div key={n.id} className="p-2.5 rounded border border-slate-200 bg-emerald-50/40 flex justify-between">
                    <span>
                      <strong>{n.protocol}</strong> • DLR: <strong>{n.dlrStatus}</strong>
                    </span>
                    <StatusBadge status={n.notificationStatus} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Retry Jobs Table */}
      <Card className="overflow-hidden border border-slate-200">
        <div className="p-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold uppercase text-slate-700 font-mono">
            Scheduled &amp; Processed Retry Jobs ({jobs.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-8 flex items-center justify-center text-slate-500 text-xs font-mono gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading retry jobs...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase">
                <TableRow>
                  <TableHead className="py-2 px-3">Message ID</TableHead>
                  <TableHead className="py-2 px-3">Customer</TableHead>
                  <TableHead className="py-2 px-3">Attempt #</TableHead>
                  <TableHead className="py-2 px-3">Job Status</TableHead>
                  <TableHead className="py-2 px-3">Reason</TableHead>
                  <TableHead className="py-2 px-3">Next Run</TableHead>
                  <TableHead className="py-2 px-3 text-right">Inspect</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {jobs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-6 text-slate-400">
                      No retry jobs found.
                    </TableCell>
                  </TableRow>
                ) : (
                  jobs.map((j) => (
                    <TableRow key={j.id}>
                      <TableCell className="py-2 px-3 font-bold text-blue-600">{j.message?.messageId}</TableCell>
                      <TableCell className="py-2 px-3 font-sans">{j.message?.customer?.displayName}</TableCell>
                      <TableCell className="py-2 px-3">Attempt {j.attemptNumber}</TableCell>
                      <TableCell className="py-2 px-3">
                        <StatusBadge status={j.status} />
                      </TableCell>
                      <TableCell className="py-2 px-3 text-slate-600">{j.reason || "-"}</TableCell>
                      <TableCell className="py-2 px-3 text-slate-500">{formatDateTime(j.nextRunAt)}</TableCell>
                      <TableCell className="py-2 px-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 px-2 text-[10px]"
                          onClick={() => inspectTimeline(j.message?.messageId)}
                        >
                          Timeline
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
