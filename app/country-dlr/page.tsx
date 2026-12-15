"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Globe, RefreshCw, Plus, Users, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  dlrRetryApi,
  operatorMasterApi,
  type OperatorMasterCountry,
  type CustomerRetrySummaryRow,
  ApiClientError,
} from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { toast } from "sonner";

export default function CountryDlrManagementPage() {
  const [policies, setPolicies] = useState<any[]>([]);
  const [countryMetrics, setCountryMetrics] = useState<any[]>([]);
  const [countries, setCountries] = useState<OperatorMasterCountry[]>([]);
  const [customers, setCustomers] = useState<CustomerRetrySummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    mobileCountryId: "",
    targetDlrPercentage: 75,
    minimumDlrPercentage: 70,
    warningThreshold: 72,
    criticalThreshold: 65,
    measurementWindowHours: 24,
    minimumSampleSize: 100,
    maxAttempts: 3,
    maxAlternativeSuppliers: 2,
    retryDelaySeconds: 30,
    backoffStrategy: "EXPONENTIAL",
    messageValiditySeconds: 1800,
    autoRouteManagement: true,
    retryEnabled: true,
  });

  const [assignModalCountryId, setAssignModalCountryId] = useState<string | null>(null);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [polRes, metRes, cRes, custRes] = await Promise.all([
        dlrRetryApi.listCountryPolicies(),
        dlrRetryApi.getCountryMetrics({ window: "24h" }),
        operatorMasterApi.listCountries(),
        dlrRetryApi.listCustomerRetryManagement(),
      ]);
      if (polRes.data) setPolicies(polRes.data);
      if (metRes.data?.items) setCountryMetrics(metRes.data.items);
      if (cRes.data) setCountries(cRes.data);
      if (custRes.data?.items) setCustomers(custRes.data.items);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load country DLR data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveCountryPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.mobileCountryId) {
      toast.error("Please select a country");
      return;
    }
    try {
      setSaving(true);
      await dlrRetryApi.upsertCountryPolicy(form.mobileCountryId, form);
      toast.success("Country DLR quality target saved");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save country policy");
    } finally {
      setSaving(false);
    }
  };

  const handleAssignToCustomers = async () => {
    if (!assignModalCountryId || selectedCustomerIds.length === 0) return;
    try {
      setSaving(true);
      await dlrRetryApi.assignCountryPolicy(assignModalCountryId, selectedCustomerIds);
      toast.success(`Assigned country policy to ${selectedCustomerIds.length} customer(s)`);
      setAssignModalCountryId(null);
      setSelectedCustomerIds([]);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to assign country policy");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Country DLR Quality Management
          </h1>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Configure target DLR thresholds per country and assign policies to enrolled customers.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadAll} disabled={loading} className="h-8 text-xs font-mono">
          <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Configure Country Target */}
      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Globe className="w-4 h-4 text-blue-600" />
          Configure Country DLR Policy
        </h2>
        <form onSubmit={handleSaveCountryPolicy} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
          <div className="col-span-2">
            <label className="block text-slate-600 font-semibold mb-1">Country *</label>
            <Select
              value={form.mobileCountryId}
              onValueChange={(v) => setForm({ ...form, mobileCountryId: v })}
            >
              <SelectTrigger className="h-9">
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
            <label className="block text-slate-600 font-semibold mb-1">Target DLR %</label>
            <Input
              type="number"
              value={form.targetDlrPercentage}
              onChange={(e) => setForm({ ...form, targetDlrPercentage: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Min DLR %</label>
            <Input
              type="number"
              value={form.minimumDlrPercentage}
              onChange={(e) => setForm({ ...form, minimumDlrPercentage: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Warning %</label>
            <Input
              type="number"
              value={form.warningThreshold}
              onChange={(e) => setForm({ ...form, warningThreshold: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Critical %</label>
            <Input
              type="number"
              value={form.criticalThreshold}
              onChange={(e) => setForm({ ...form, criticalThreshold: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Window (hrs)</label>
            <Input
              type="number"
              value={form.measurementWindowHours}
              onChange={(e) => setForm({ ...form, measurementWindowHours: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Min Sample</label>
            <Input
              type="number"
              value={form.minimumSampleSize}
              onChange={(e) => setForm({ ...form, minimumSampleSize: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Max Attempts</label>
            <Input
              type="number"
              value={form.maxAttempts}
              onChange={(e) => setForm({ ...form, maxAttempts: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Alt Suppliers</label>
            <Input
              type="number"
              value={form.maxAlternativeSuppliers}
              onChange={(e) => setForm({ ...form, maxAlternativeSuppliers: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Retry Delay (s)</label>
            <Input
              type="number"
              value={form.retryDelaySeconds}
              onChange={(e) => setForm({ ...form, retryDelaySeconds: Number(e.target.value) })}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" variant="dark" disabled={saving} className="w-full h-9">
              <Plus className="w-3.5 h-3.5 mr-1" />
              Save Country Policy
            </Button>
          </div>
        </form>
      </Card>

      {/* Configured Country Policies */}
      <Card className="overflow-hidden border border-slate-200">
        <div className="p-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold uppercase text-slate-700 font-mono">
            Configured Country DLR Policies ({policies.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <Table className="w-full text-xs font-mono text-[11px]">
            <TableHeader className="bg-slate-100 text-slate-600 uppercase">
              <TableRow>
                <TableHead className="py-2 px-3">Country</TableHead>
                <TableHead className="py-2 px-3">Target / Min</TableHead>
                <TableHead className="py-2 px-3">Warn / Crit</TableHead>
                <TableHead className="py-2 px-3">Window / Sample</TableHead>
                <TableHead className="py-2 px-3">Max Att / Alt</TableHead>
                <TableHead className="py-2 px-3">Delay / Backoff</TableHead>
                <TableHead className="py-2 px-3 text-right">Assign Customers</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {policies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-6 text-slate-400">
                    No country DLR targets configured yet.
                  </TableCell>
                </TableRow>
              ) : (
                policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="py-2 px-3 font-sans font-bold">
                      {p.country?.countryName} ({p.country?.iso2})
                    </TableCell>
                    <TableCell className="py-2 px-3">
                      {Number(p.targetDlrPercentage)}% / {Number(p.minimumDlrPercentage)}%
                    </TableCell>
                    <TableCell className="py-2 px-3">
                      {Number(p.warningThreshold)}% / {Number(p.criticalThreshold)}%
                    </TableCell>
                    <TableCell className="py-2 px-3">
                      {p.measurementWindowHours}h / {p.minimumSampleSize}
                    </TableCell>
                    <TableCell className="py-2 px-3">
                      {p.maxAttempts} / {p.maxAlternativeSuppliers}
                    </TableCell>
                    <TableCell className="py-2 px-3">
                      {p.retryDelaySeconds}s ({p.backoffStrategy})
                    </TableCell>
                    <TableCell className="py-2 px-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-[10px]"
                        onClick={() => {
                          setAssignModalCountryId(p.mobileCountryId);
                          setSelectedCustomerIds([]);
                        }}
                      >
                        <Users className="w-3 h-3 mr-1" />
                        Assign to Customers
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Country Live DLR Dashboard */}
      <Card className="overflow-hidden border border-slate-200">
        <div className="p-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold uppercase text-slate-700 font-mono">
            Country DLR Performance (Last 24 Hours — Logical Messages)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <Table className="w-full text-xs font-mono text-[11px]">
            <TableHeader className="bg-slate-100 text-slate-600 uppercase">
              <TableRow>
                <TableHead className="py-2 px-3">Country</TableHead>
                <TableHead className="py-2 px-3">Target / Actual DLR</TableHead>
                <TableHead className="py-2 px-3">Submitted</TableHead>
                <TableHead className="py-2 px-3">Delivered</TableHead>
                <TableHead className="py-2 px-3">Failed</TableHead>
                <TableHead className="py-2 px-3">Pending</TableHead>
                <TableHead className="py-2 px-3">Recovered</TableHead>
                <TableHead className="py-2 px-3">Health</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {countryMetrics.map((m) => (
                <TableRow key={m.countryName}>
                  <TableCell className="py-2 px-3 font-sans font-bold">{m.countryName}</TableCell>
                  <TableCell className="py-2 px-3">
                    {m.targetDlrPercentage}% / <strong>{m.dlrPercentage}%</strong>
                  </TableCell>
                  <TableCell className="py-2 px-3">{m.submittedCount}</TableCell>
                  <TableCell className="py-2 px-3 text-emerald-700 font-bold">{m.deliveredCount}</TableCell>
                  <TableCell className="py-2 px-3 text-rose-700">
                    {m.undeliveredCount + m.expiredCount + m.rejectedCount}
                  </TableCell>
                  <TableCell className="py-2 px-3 text-amber-700">{m.pendingCount}</TableCell>
                  <TableCell className="py-2 px-3 text-blue-700">{m.recoveredCount}</TableCell>
                  <TableCell className="py-2 px-3">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                        m.healthStatus === "HEALTHY"
                          ? "bg-emerald-100 text-emerald-800"
                          : m.healthStatus === "CRITICAL"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {m.healthStatus}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Assign Country Policy to Selected Customers Modal */}
      <Modal
        isOpen={Boolean(assignModalCountryId)}
        onClose={() => setAssignModalCountryId(null)}
        title="Assign Country DLR Policy to Customers"
        subtitle="Select enrolled customers to receive this country policy"
        maxWidth="lg"
      >
        <div className="space-y-3 text-xs">
          <div className="max-h-64 overflow-y-auto border border-slate-200 rounded divide-y divide-slate-100">
            {customers.map((c) => (
              <label key={c.customerId} className="flex items-center justify-between p-2.5 hover:bg-slate-50 cursor-pointer">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={selectedCustomerIds.includes(c.customerId)}
                    onCheckedChange={(v) =>
                      setSelectedCustomerIds((prev) =>
                        v ? [...prev, c.customerId] : prev.filter((id) => id !== c.customerId)
                      )
                    }
                  />
                  <span className="font-semibold">{c.customerName}</span>
                  <span className="text-slate-400 font-mono">({c.customerCode})</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  {c.intelligentRetryEnabled ? "Enrolled" : "Disabled"}
                </span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAssignModalCountryId(null)}>
              Cancel
            </Button>
            <Button variant="dark" disabled={selectedCustomerIds.length === 0 || saving} onClick={handleAssignToCustomers}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
              Assign to {selectedCustomerIds.length} Customer(s)
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
