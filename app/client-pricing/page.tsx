"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  Plus,
  Search,
  RefreshCw,
  Globe,
  Tag,
  DollarSign,
  Loader2,
  ArrowUpRight,
  TrendingUp,
} from "lucide-react";
import {
  customersApi,
  type CustomerRateRecord,
  type CustomerRecord,
  ApiClientError,
} from "@/lib/api-client";
import { CountrySelect, CurrencySelect } from "@/components/reference/standardized-selects";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Modal } from "@/components/ui/modal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ClientPricingPage() {
  const [rates, setRates] = useState<CustomerRateRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [formCountry, setFormCountry] = useState("Bangladesh");
  const [formPrefix, setFormPrefix] = useState("880");
  const [formRate, setFormRate] = useState<number>(0.015);
  const [formCurrency, setFormCurrency] = useState("USD");

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [ratesRes, custsRes] = await Promise.all([
        customersApi.listAllRates(),
        customersApi.list({ limit: 100 }),
      ]);

      if (ratesRes.data) {
        setRates(ratesRes.data || []);
      }
      if (custsRes.data) {
        setCustomers(custsRes.data.items || []);
        if (custsRes.data.items?.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(custsRes.data.items[0].id);
        }
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to load customer pricing";
      console.error(err);
      toast.error(msg);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedCustomerId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchData();
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) {
      toast.error("Please select a customer");
      return;
    }
    if (!formPrefix.trim() || formRate <= 0) {
      toast.error("Please enter a valid prefix and selling rate");
      return;
    }

    try {
      setIsSubmitting(true);
      await customersApi.setRate(selectedCustomerId, {
        country: formCountry.trim(),
        prefix: formPrefix.trim(),
        rate: Number(formRate),
        currency: formCurrency,
      });

      toast.success(`Selling rate for prefix ${formPrefix} saved successfully!`);
      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to save rate");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredRates = rates.filter((r) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      r.customerName.toLowerCase().includes(term) ||
      r.customerCode.toLowerCase().includes(term) ||
      r.country.toLowerCase().includes(term) ||
      r.prefix.includes(term)
    );
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Customer Selling Rate Decks
            </h1>
            <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded uppercase">
              DOWNSTREAM TARIFF
            </span>
            <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
              {rates.length} {rates.length === 1 ? "Rate" : "Rates"} Configured
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Configured wholesale SMS selling rates per destination country prefix, billing currency, and customer account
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
            onClick={() => setIsModalOpen(true)}
            variant="dark"
            size="sm"
            className="h-8 text-xs font-mono"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Assign Customer Rate
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          title="Configured Selling Rates"
          value={rates.length}
          subtitle="Customer custom rate overrides"
          icon={Tag}
          highlightColor="blue"
        />
        <StatCard
          title="Active Rate Decks"
          value={new Set(rates.map((r) => r.customerId)).size}
          subtitle="Customers with custom pricing"
          icon={FileSpreadsheet}
          highlightColor="cyan"
        />
        <StatCard
          title="Bangladesh Base Rate"
          value="$0.0150 / SMS"
          subtitle="Standard downstream selling rate (880)"
          icon={TrendingUp}
          highlightColor="emerald"
        />
      </div>

      {/* Rates Table */}
      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
          <div className="relative w-80 font-mono">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <Input
              type="text"
              placeholder="Filter by customer, country, or prefix..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 font-mono text-xs bg-white"
            />
          </div>
          <span className="text-xs font-mono text-slate-400">
            {filteredRates.length} Rate Cards
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500 font-sans">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
            Loading customer rate decks, please wait...
          </div>
        ) : filteredRates.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-sans space-y-3">
            <FileSpreadsheet className="w-8 h-8 mx-auto text-slate-400 stroke-[1.5]" />
            <div className="text-sm font-semibold text-slate-700">No custom customer rates found</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Customers without custom rates use default platform wholesale tariff (e.g. $0.015 for Bangladesh 880).
            </p>
            <Button onClick={() => setIsModalOpen(true)} variant="dark" size="sm">
              <Plus className="w-3.5 h-3.5 mr-1" />
              Assign Rate to Customer
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-xs text-left font-mono text-[11px]">
              <TableHeader className="bg-slate-100 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2.5 px-3 font-sans">Customer Gateway</TableHead>
                  <TableHead className="py-2.5 px-3">Country Destination</TableHead>
                  <TableHead className="py-2.5 px-3">Dial Prefix</TableHead>
                  <TableHead className="py-2.5 px-3">Selling Rate / SMS</TableHead>
                  <TableHead className="py-2.5 px-3">Billing Currency</TableHead>
                  <TableHead className="py-2.5 px-3">Effective Date</TableHead>
                  <TableHead className="py-2.5 px-3 text-right font-sans">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {filteredRates.map((prc) => (
                  <TableRow key={prc.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Customer */}
                    <TableCell className="py-3 px-3 font-sans">
                      <Link
                        href={`/customers/${prc.customerId}`}
                        className="font-bold text-blue-600 hover:underline flex items-center gap-1"
                      >
                        {prc.customerName}
                        <ArrowUpRight className="w-3 h-3 text-slate-400" />
                      </Link>
                      <span className="block text-[10px] text-slate-400 font-mono">
                        {prc.customerCode}
                      </span>
                    </TableCell>

                    {/* Country */}
                    <TableCell className="py-3 px-3 font-bold text-slate-900">
                      {prc.country}
                    </TableCell>

                    {/* Prefix */}
                    <TableCell className="py-3 px-3">
                      <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded font-mono font-bold border border-slate-200">
                        +{prc.prefix}
                      </span>
                    </TableCell>

                    {/* Rate */}
                    <TableCell className="py-3 px-3 font-bold text-blue-700 text-xs">
                      ${prc.rate.toFixed(4)}
                    </TableCell>

                    {/* Currency */}
                    <TableCell className="py-3 px-3 font-bold text-slate-700">
                      {prc.currency}
                    </TableCell>

                    {/* Effective Date */}
                    <TableCell className="py-3 px-3 text-slate-400">
                      {new Date(prc.updatedAt || prc.effectiveFrom).toLocaleDateString()}
                    </TableCell>

                    {/* Action */}
                    <TableCell className="py-3 px-3 text-right font-sans">
                      <Button asChild variant="outline" size="xs" className="h-7 text-[10px]">
                        <Link href={`/customers/${prc.customerId}`}>
                          Manage Card
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Assign Rate Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Assign Customer Selling Rate"
        subtitle="Configure custom per-SMS pricing for a customer and destination prefix"
        maxWidth="md"
      >
        <form onSubmit={handleSaveRate} className="space-y-4 text-xs font-sans">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Target Customer *</label>
            <Select
              value={selectedCustomerId}
              onValueChange={(v) => setSelectedCustomerId(v)}
            >
              <SelectTrigger className="w-full font-mono text-xs">
                <SelectValue placeholder="Select customer..." />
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

          <div className="grid grid-cols-2 gap-3 font-mono">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Destination Country *</label>
              <CountrySelect
                value={formCountry}
                onChange={(val, c) => {
                  setFormCountry(val);
                  if (c?.callingCode) setFormPrefix(c.callingCode);
                }}
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Dial Prefix *</label>
              <Input
                type="text"
                placeholder="Auto-filled from country"
                value={formPrefix}
                onChange={(e) => setFormPrefix(e.target.value)}
                className="w-full text-xs bg-slate-50"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Selling Rate / SMS *</label>
              <Input
                type="number"
                step="0.0001"
                min="0.0001"
                value={formRate}
                onChange={(e) => setFormRate(parseFloat(e.target.value) || 0)}
                className="w-full text-xs font-bold text-blue-700"
                required
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Currency</label>
              <CurrencySelect
                value={formCurrency}
                onValueChange={(v) => setFormCurrency(v)}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button type="button" onClick={() => setIsModalOpen(false)} variant="outline" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="dark" size="sm" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
              Save Selling Rate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
