"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Users,
  KeyRound,
  Terminal,
  Shield,
  Layers,
  FileText,
  Wallet,
  Receipt,
  FileSpreadsheet,
  History,
  Activity,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Globe,
  Plus,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  Trash2,
  RotateCw,
  ExternalLink,
} from "lucide-react";
import {
  customersApi,
  ipWhitelistApi,
  type CustomerRecord,
  type CustomerCredentialRecord,
  type CustomerIpWhitelistRecord,
} from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/status-badge";
import { CountrySelect, CurrencySelect } from "@/components/reference/standardized-selects";
import { StatCard } from "@/components/ui/stat-card";
import { Modal } from "@/components/ui/modal";
import { formatCurrency, formatNumber, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = (params?.id as string) || "";

  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("overview");

  // Sub-data states
  const [credentials, setCredentials] = useState<CustomerCredentialRecord[]>([]);
  const [traffic, setTraffic] = useState<{ totalSent: number; statusCounts: any; messages: any[] }>({
    totalSent: 0,
    statusCounts: {},
    messages: [],
  });
  const [walletData, setWalletData] = useState<{
    balance: number;
    currency: string;
    creditLimit: number;
    transactions: any[];
  }>({
    balance: 0,
    currency: "USD",
    creditLimit: 0,
    transactions: [],
  });
  const [logs, setLogs] = useState<{ requestLogs: any[]; auditLogs: any[] }>({
    requestLogs: [],
    auditLogs: [],
  });

  // Modals
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [walletForm, setWalletForm] = useState({
    type: "DEPOSIT" as "DEPOSIT" | "REFUND" | "CREDIT_ADJUSTMENT",
    amount: 100,
    description: "Prepayment top-up",
  });

  const [whitelistRules, setWhitelistRules] = useState<CustomerIpWhitelistRecord[]>([]);

  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const [rateForm, setRateForm] = useState({ country: "Nepal", prefix: "977", rate: 0.0095, currency: "USD" });

  // Key generation reveal modal
  const [revealedKey, setRevealedKey] = useState<{ apiKeyId: string; apiSecret: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const fetchCustomer = useCallback(async () => {
    if (!customerId) return;
    try {
      setLoading(true);
      const [res, wlRes] = await Promise.all([
        customersApi.getById(customerId),
        ipWhitelistApi.list({ customerId }).catch(() => ({ success: false, data: [] as CustomerIpWhitelistRecord[] })),
      ]);
      if (res.data) {
        setCustomer(res.data);
        setCredentials(res.data.apiCredentials || []);
      }
      if (wlRes?.data) {
        setWhitelistRules(wlRes.data);
      }
    } catch (err: any) {
      toast.error("Customer not found or failed to load");
      router.push("/customers");
    } finally {
      setLoading(false);
    }
  }, [customerId, router]);

  const loadTabData = useCallback(
    async (tab: string) => {
      if (!customerId) return;
      try {
        if (tab === "traffic") {
          const res = await customersApi.getTraffic(customerId);
          if (res.data) setTraffic(res.data);
        } else if (tab === "wallet") {
          const res = await customersApi.getWallet(customerId);
          if (res.data) setWalletData(res.data);
        } else if (tab === "logs") {
          const res = await customersApi.getLogs(customerId);
          if (res.data) setLogs(res.data);
        } else if (tab === "http") {
          const res = await customersApi.listApiCredentials(customerId);
          if (res.data) setCredentials(res.data);
        }
      } catch (err) {
        console.error("Tab data load error:", err);
      }
    },
    [customerId]
  );

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

  useEffect(() => {
    loadTabData(activeTab);
  }, [activeTab, loadTabData]);

  const handleGenerateKey = async () => {
    if (!customer) return;
    try {
      const res = await customersApi.createApiCredential(customer.id, {
        name: `Key generated ${new Date().toLocaleDateString()}`,
        environment: "live",
      });
      if (res.data) {
        setRevealedKey({
          apiKeyId: res.data.credential.apiKeyId,
          apiSecret: res.data.apiSecret,
        });
        toast.success("API key generated successfully!");
        loadTabData("http");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate key");
    }
  };

  const handleRevokeKey = async (credId: string) => {
    if (!customer) return;
    if (!confirm("Are you sure you want to revoke this API credential? Immediate cutoff applies.")) return;
    try {
      await customersApi.revokeApiCredential(customer.id, credId);
      toast.success("API key revoked");
      loadTabData("http");
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke key");
    }
  };

  const handleRotateKey = async (credId: string) => {
    if (!customer) return;
    if (!confirm("Rotate this API credential? The previous key will be immediately revoked.")) return;
    try {
      const res = await customersApi.rotateApiCredential(customer.id, credId);
      if (res.data) {
        setRevealedKey({
          apiKeyId: res.data.credential.apiKeyId,
          apiSecret: res.data.apiSecret,
        });
        toast.success("API key rotated. Save the new secret.");
        loadTabData("http");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to rotate key");
    }
  };

  const handleWalletAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    try {
      await customersApi.adjustWallet(customer.id, {
        type: walletForm.type,
        amount: Number(walletForm.amount),
        description: walletForm.description,
      });
      toast.success("Wallet adjustment applied successfully!");
      setIsWalletModalOpen(false);
      fetchCustomer();
      loadTabData("wallet");
    } catch (err: any) {
      toast.error(err?.message || "Failed to adjust wallet");
    }
  };

  const handleSetRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    try {
      await customersApi.setRate(customer.id, {
        country: rateForm.country,
        prefix: rateForm.prefix,
        rate: Number(rateForm.rate),
        currency: rateForm.currency,
      });
      toast.success("Custom rate assigned successfully");
      setIsRateModalOpen(false);
      fetchCustomer();
    } catch (err: any) {
      toast.error(err?.message || "Failed to set rate");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedKey(false), 2000);
  };

  if (loading || !customer) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-6 bg-slate-200 animate-pulse rounded w-1/4" />
        <div className="grid grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-100 animate-pulse rounded" />
          ))}
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "overview", label: "1. Overview", icon: Users },
    { id: "http", label: "2. HTTP API Keys", icon: KeyRound, count: credentials.length },
    { id: "config", label: "3. API Whitelist & TPS", icon: Shield },
    { id: "pricing", label: "4. Pricing & Rates", icon: FileSpreadsheet, count: customer.rates?.length || 0 },
    { id: "traffic", label: "5. SMS Traffic", icon: Layers },
    { id: "wallet", label: "6. Wallet & Ledger", icon: Wallet },
    { id: "logs", label: "7. Logs & Audit", icon: History },
  ];

  return (
    <div className="space-y-5">
      {/* Back Button & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <Link
            href="/customers"
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {customer.displayName}
              </h1>
              <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                {customer.customerCode}
              </span>
              <StatusBadge status={customer.accountStatus} />
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {customer.companyName || customer.displayName} &bull; {customer.country} &bull; {customer.connectionType} Termination
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={() => setIsWalletModalOpen(true)} variant="outline" size="sm" className="text-xs">
            <Wallet className="w-3.5 h-3.5 mr-1" />
            <span>Top-up Wallet</span>
          </Button>
          <Button onClick={handleGenerateKey} variant="dark" size="sm" className="text-xs">
            <KeyRound className="w-3.5 h-3.5 mr-1" />
            <span>Generate API Key</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <StatCard
          title="Available Balance"
          value={formatCurrency(customer.walletBalance, customer.billingCurrency)}
          subtitle={`Credit Limit: ${formatCurrency(customer.creditLimit, customer.billingCurrency)}`}
          icon={Wallet}
          highlightColor="emerald"
        />
        <StatCard
          title="Provisioned Max TPS"
          value={`${customer.maximumTPS} TPS`}
          subtitle="Rate limit throttle point"
          icon={Zap}
          highlightColor="blue"
        />
        <StatCard
          title="Connection Mode"
          value={customer.connectionType}
          subtitle="Downstream Interface"
          icon={Globe}
          highlightColor="purple"
        />
        <StatCard
          title="API Keys Active"
          value={`${credentials.filter((c) => c.status === "ACTIVE").length} Key(s)`}
          subtitle="Provisioned HTTP Bearer"
          icon={KeyRound}
          highlightColor="emerald"
        />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v)}>
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-lg flex flex-wrap gap-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <TabsTrigger
                key={t.id}
                value={t.id}
                className="text-xs font-mono data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-sm px-3 py-1.5 rounded"
              >
                <Icon className="w-3.5 h-3.5 mr-1.5" />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="ml-1.5 px-1.5 py-0.2 bg-slate-200 text-slate-700 text-[10px] rounded-full">
                    {t.count}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <Card className="p-4 space-y-3">
            <h3 className="font-bold text-slate-900 font-sans text-sm border-b border-slate-100 pb-2">
              Customer Master Profile
            </h3>
            <div className="space-y-2 text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-400">Display Name:</span>
                <strong>{customer.displayName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Company Legal Name:</span>
                <span>{customer.companyName || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Customer Code:</span>
                <span className="text-blue-600 font-bold">{customer.customerCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Country:</span>
                <span>{customer.country}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Billing Currency:</span>
                <span>{customer.billingCurrency}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Account Status:</span>
                <StatusBadge status={customer.accountStatus} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Connection Protocol:</span>
                <span className="font-bold">{customer.connectionType}</span>
              </div>
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="font-bold text-slate-900 font-sans text-sm border-b border-slate-100 pb-2">
              Wholesale Gateway Interconnect
            </h3>
            <div className="space-y-2 text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-400">Maximum Provisioned TPS:</span>
                <strong>{customer.maximumTPS} req/sec</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Rate Limit Per Minute:</span>
                <span>{customer.apiConfiguration?.rateLimitPerMinute || customer.maximumTPS * 24} req/min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">IP Whitelist Enforcement:</span>
                <span className={customer.apiConfiguration?.ipWhitelistEnabled ? "text-emerald-600 font-bold" : "text-slate-500"}>
                  {customer.apiConfiguration?.ipWhitelistEnabled ? "ENABLED" : "DISABLED (Any IP)"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Whitelisted IPs:</span>
                <Link
                  href={`/ip-whitelist?customerId=${customer.id}`}
                  className="text-blue-600 hover:underline font-semibold"
                >
                  {whitelistRules.length + (customer.allowedIps?.length || 0)} address(es)
                </Link>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Delivery Webhook URL:</span>
                <span className="truncate max-w-[200px] text-slate-800">
                  {customer.apiConfiguration?.webhookUrl || "Not configured"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Customer Registered:</span>
                <span>{formatDateTime(customer.createdAt)}</span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: HTTP API KEYS */}
      {activeTab === "http" && (
        <Card className="p-4 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 font-sans text-sm">Customer HTTP API Credentials</h3>
              <p className="text-[11px] text-slate-500 font-sans">
                Each key uses SHA-256 hash verification. Secrets are displayed once and never stored plaintext in PostgreSQL.
              </p>
            </div>
            <Button onClick={handleGenerateKey} variant="dark" size="xs">
              <Plus className="w-3.5 h-3.5 mr-1" />
              Generate API Key
            </Button>
          </div>

          <div className="overflow-x-auto">
            <Table className="w-full text-left text-[11px]">
              <TableHeader className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2 px-3">Key Name</TableHead>
                  <TableHead className="py-2 px-3">API Key ID (Public)</TableHead>
                  <TableHead className="py-2 px-3">Secret Mask</TableHead>
                  <TableHead className="py-2 px-3">Status</TableHead>
                  <TableHead className="py-2 px-3">Last Used</TableHead>
                  <TableHead className="py-2 px-3">Created</TableHead>
                  <TableHead className="py-2 px-3 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {credentials.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-6 text-slate-400">
                      No API credentials provisioned for this customer yet. Click "Generate API Key" above.
                    </TableCell>
                  </TableRow>
                ) : (
                  credentials.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="py-2.5 px-3 font-sans font-semibold text-slate-800">
                        {c.name}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 font-bold text-blue-600">
                        {c.apiKeyId}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-slate-500">
                        {c.secretPrefix}••••••••••••
                      </TableCell>
                      <TableCell className="py-2.5 px-3">
                        <StatusBadge status={c.status} />
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-slate-600">
                        {c.lastUsedAt ? formatDateTime(c.lastUsedAt) : "Never"}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-slate-600">
                        {formatDateTime(c.createdAt)}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-right space-x-1 font-sans">
                        {c.status === "ACTIVE" && (
                          <>
                            <Button
                              onClick={() => handleRotateKey(c.id)}
                              variant="outline"
                              size="xs"
                              className="text-[10px]"
                              title="Rotate Key (Revoke and Generate New)"
                            >
                              <RotateCw className="w-3 h-3 mr-1" />
                              Rotate
                            </Button>
                            <Button
                              onClick={() => handleRevokeKey(c.id)}
                              variant="ghost"
                              size="xs"
                              className="text-rose-600 text-[10px]"
                            >
                              Revoke
                            </Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* TAB 3: API CONFIGURATION & WHITELIST */}
      {activeTab === "config" && (
        <div className="space-y-4 font-mono text-xs">
          <Card className="p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="font-bold text-slate-900 font-sans text-sm">Allowed Client IP Whitelist</h3>
                <p className="text-[11px] text-slate-500 font-sans">
                  Associated IP whitelist rules for this customer. All IP additions and management are centralized in{" "}
                  <Link href={`/ip-whitelist?customerId=${customer.id}`} className="text-blue-600 hover:underline font-medium">
                    IP Whitelist &amp; Security
                  </Link>
                  .
                </p>
              </div>
              <Button asChild variant="dark" size="xs">
                <Link href={`/ip-whitelist?customerId=${customer.id}&action=add`}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add Allowed IP
                </Link>
              </Button>
            </div>

            <Table className="w-full text-left text-[11px]">
              <TableHeader className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <TableRow>
                  <TableHead className="py-2 px-3">IP Address</TableHead>
                  <TableHead className="py-2 px-3">Protocol</TableHead>
                  <TableHead className="py-2 px-3 font-sans">Description</TableHead>
                  <TableHead className="py-2 px-3">Status</TableHead>
                  <TableHead className="py-2 px-3">Created</TableHead>
                  <TableHead className="py-2 px-3 text-right">Manage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {whitelistRules.length === 0 && (!customer.allowedIps || customer.allowedIps.length === 0) ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-6 text-slate-400">
                      No IP restrictions configured. Requests allowed from any source IP.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {whitelistRules.map((rule) => (
                      <TableRow key={rule.id}>
                        <TableCell className="py-2.5 px-3 font-bold text-slate-900">{rule.ipAddress}</TableCell>
                        <TableCell className="py-2.5 px-3 text-slate-700">{rule.targetProtocol}</TableCell>
                        <TableCell className="py-2.5 px-3 font-sans text-slate-700">{rule.description || "-"}</TableCell>
                        <TableCell className="py-2.5 px-3">
                          <StatusBadge status={rule.status} />
                        </TableCell>
                        <TableCell className="py-2.5 px-3 text-slate-500">{formatDateTime(rule.createdAt)}</TableCell>
                        <TableCell className="py-2.5 px-3 text-right">
                          <Link
                            href={`/ip-whitelist?customerId=${customer.id}`}
                            className="text-blue-600 hover:underline text-[11px] inline-flex items-center gap-1"
                          >
                            Manage
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                    {(customer.allowedIps || [])
                      .filter((ip: any) => !whitelistRules.some((r) => r.ipAddress === ip.ipAddress))
                      .map((ip: any) => (
                      <TableRow key={ip.id}>
                        <TableCell className="py-2.5 px-3 font-bold text-slate-900">{ip.ipAddress}</TableCell>
                        <TableCell className="py-2.5 px-3 text-slate-700">HTTP_API</TableCell>
                        <TableCell className="py-2.5 px-3 font-sans text-slate-700">{ip.description || "-"}</TableCell>
                        <TableCell className="py-2.5 px-3">
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            ACTIVE
                          </span>
                        </TableCell>
                        <TableCell className="py-2.5 px-3 text-slate-500">{formatDateTime(ip.createdAt)}</TableCell>
                        <TableCell className="py-2.5 px-3 text-right">
                          <Link
                            href={`/ip-whitelist?customerId=${customer.id}`}
                            className="text-blue-600 hover:underline text-[11px] inline-flex items-center gap-1"
                          >
                            Manage
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* TAB 4: PRICING & RATES */}
      {activeTab === "pricing" && (
        <Card className="p-4 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-bold text-slate-900 font-sans text-sm">Customer Selling Rates</h3>
              <p className="text-[11px] text-slate-500 font-sans">
                Assigned per-SMS rates charged to this customer when terminating traffic.
              </p>
            </div>
            <Button onClick={() => setIsRateModalOpen(true)} variant="dark" size="xs">
              <Plus className="w-3.5 h-3.5 mr-1" />
              Assign Destination Rate
            </Button>
          </div>

          <Table className="w-full text-left text-[11px]">
            <TableHeader className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
              <TableRow>
                <TableHead className="py-2 px-3 font-sans">Destination Country</TableHead>
                <TableHead className="py-2 px-3">Prefix</TableHead>
                <TableHead className="py-2 px-3">Selling Rate / SMS</TableHead>
                <TableHead className="py-2 px-3">Currency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {!customer.rates || customer.rates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-6 text-slate-400">
                    No custom rates set. Standard default rate applies ($0.01 / SMS or 0.35 BDT for Bangladesh).
                  </TableCell>
                </TableRow>
              ) : (
                customer.rates.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="py-2.5 px-3 font-sans font-semibold text-slate-900">{r.country}</TableCell>
                    <TableCell className="py-2.5 px-3 font-bold text-blue-600">{r.prefix}</TableCell>
                    <TableCell className="py-2.5 px-3 font-bold text-emerald-700">
                      {formatCurrency(Number(r.rate), r.currency)}
                    </TableCell>
                    <TableCell className="py-2.5 px-3 text-slate-600">{r.currency}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* TAB 5: SMS TRAFFIC */}
      {activeTab === "traffic" && (
        <Card className="p-4 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-bold text-slate-900 font-sans text-sm">Submitted SMS Messages</h3>
              <p className="text-[11px] text-slate-500 font-sans">
                Real-time message traffic submitted by this customer via HTTP API.
              </p>
            </div>
            <Button onClick={() => loadTabData("traffic")} variant="outline" size="xs">
              <RotateCw className="w-3.5 h-3.5 mr-1" />
              Refresh Traffic
            </Button>
          </div>

          <Table className="w-full text-left text-[11px]">
            <TableHeader className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
              <TableRow>
                <TableHead className="py-2 px-3">Message ID</TableHead>
                <TableHead className="py-2 px-3">Recipient Phone</TableHead>
                <TableHead className="py-2 px-3">Sender ID</TableHead>
                <TableHead className="py-2 px-3 font-sans">Message Preview</TableHead>
                <TableHead className="py-2 px-3">Status</TableHead>
                <TableHead className="py-2 px-3">Rate Charged</TableHead>
                <TableHead className="py-2 px-3">Created At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {traffic.messages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-slate-400">
                    No SMS messages submitted yet by this customer.
                  </TableCell>
                </TableRow>
              ) : (
                traffic.messages.map((m: any) => (
                  <TableRow key={m.id}>
                    <TableCell className="py-2 px-3 font-bold text-blue-600">{m.messageId}</TableCell>
                    <TableCell className="py-2 px-3 font-semibold text-slate-900">{m.recipient}</TableCell>
                    <TableCell className="py-2 px-3">{m.senderId}</TableCell>
                    <TableCell className="py-2 px-3 font-sans text-slate-600 truncate max-w-[200px]">
                      {m.content}
                    </TableCell>
                    <TableCell className="py-2 px-3">
                      <StatusBadge status={m.status} />
                    </TableCell>
                    <TableCell className="py-2 px-3 font-bold text-emerald-700">
                      ${m.rate?.toFixed(4)}
                    </TableCell>
                    <TableCell className="py-2 px-3 text-slate-500">{formatDateTime(m.createdAt)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* TAB 6: WALLET & LEDGER */}
      {activeTab === "wallet" && (
        <Card className="p-4 space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-bold text-slate-900 font-sans text-sm">Customer Wallet & Transaction Ledger</h3>
              <p className="text-[11px] text-slate-500 font-sans">
                Audit trail of all deposits, SMS deductions, and manual credit adjustments.
              </p>
            </div>
            <Button onClick={() => setIsWalletModalOpen(true)} variant="dark" size="xs">
              <Plus className="w-3.5 h-3.5 mr-1" />
              Deposit Funds
            </Button>
          </div>

          <Table className="w-full text-left text-[11px]">
            <TableHeader className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
              <TableRow>
                <TableHead className="py-2 px-3">Type</TableHead>
                <TableHead className="py-2 px-3 font-sans">Description</TableHead>
                <TableHead className="py-2 px-3">Amount</TableHead>
                <TableHead className="py-2 px-3">Balance Before</TableHead>
                <TableHead className="py-2 px-3">Balance After</TableHead>
                <TableHead className="py-2 px-3">Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {walletData.transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-400">
                    No wallet transactions recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                walletData.transactions.map((tx: any) => (
                  <TableRow key={tx.id}>
                    <TableCell className="py-2 px-3 font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          tx.type === "DEPOSIT"
                            ? "bg-emerald-100 text-emerald-800"
                            : tx.type === "SMS_DEDUCTION"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {tx.type}
                      </span>
                    </TableCell>
                    <TableCell className="py-2 px-3 font-sans text-slate-800">{tx.description}</TableCell>
                    <TableCell
                      className={`py-2 px-3 font-bold ${
                        tx.type === "DEPOSIT" ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {tx.type === "DEPOSIT" ? "+" : "-"}
                      {formatCurrency(tx.amount, tx.currency)}
                    </TableCell>
                    <TableCell className="py-2 px-3 text-slate-500">
                      {formatCurrency(tx.balanceBefore, tx.currency)}
                    </TableCell>
                    <TableCell className="py-2 px-3 font-bold text-slate-900">
                      {formatCurrency(tx.balanceAfter, tx.currency)}
                    </TableCell>
                    <TableCell className="py-2 px-3 text-slate-500">{formatDateTime(tx.createdAt)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* TAB 7: LOGS & AUDIT */}
      {activeTab === "logs" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
          <Card className="p-4 space-y-3">
            <h3 className="font-bold text-slate-900 font-sans text-sm border-b border-slate-100 pb-2">
              Recent API Request Logs
            </h3>
            <div className="space-y-2">
              {logs.requestLogs.length === 0 ? (
                <div className="text-center py-6 text-slate-400">No API requests recorded yet.</div>
              ) : (
                logs.requestLogs.slice(0, 15).map((log: any) => (
                  <div key={log.id} className="p-2 bg-slate-50 rounded border border-slate-200 text-[11px]">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-blue-600">
                        {log.method} {log.endpoint}
                      </span>
                      <span
                        className={`font-bold px-1 rounded text-[10px] ${
                          log.statusCode < 300 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {log.statusCode}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-400 text-[10px]">
                      <span>IP: {log.ipAddress} &bull; {log.latencyMs}ms</span>
                      <span>{formatDateTime(log.createdAt)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="font-bold text-slate-900 font-sans text-sm border-b border-slate-100 pb-2">
              Administrative Audit Logs
            </h3>
            <div className="space-y-2">
              {logs.auditLogs.length === 0 ? (
                <div className="text-center py-6 text-slate-400">No audit events recorded yet.</div>
              ) : (
                logs.auditLogs.slice(0, 15).map((log: any) => (
                  <div key={log.id} className="p-2 bg-slate-50 rounded border border-slate-200 text-[11px]">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-slate-800">{log.action}</span>
                      <span className="text-[10px] text-slate-400">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <div className="text-slate-600 font-sans">{log.details}</div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* MODAL: One-Time API Key Reveal */}
      {revealedKey && (
        <Modal
          isOpen={true}
          onClose={() => setRevealedKey(null)}
          title="New HTTP API Credential Generated"
          subtitle={`Provisioned for: ${customer.displayName}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs font-mono">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-amber-900 text-[11px] flex gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>IMPORTANT:</strong> This API Secret is hashed in the database and shown only once. Store it securely.
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-500 text-[11px] block">API Key ID:</label>
              <div className="p-2 bg-slate-100 rounded border border-slate-200 text-slate-800 select-all">
                {revealedKey.apiKeyId}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-500 text-[11px] block">API Secret (Bearer Token):</label>
              <div className="p-2 bg-slate-900 text-emerald-400 rounded border border-slate-800 flex items-center justify-between select-all">
                <span className="truncate pr-2">{revealedKey.apiSecret}</span>
                <Button
                  onClick={() => copyToClipboard(revealedKey.apiSecret)}
                  variant="dark"
                  size="xs"
                  className="bg-slate-800 hover:bg-slate-700 text-white shrink-0"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  {copiedKey ? "Copied" : "Copy Secret"}
                </Button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button onClick={() => setRevealedKey(null)} variant="dark" size="sm">
                Done & Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: Wallet Deposit */}
      <Modal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
        title="Adjust Customer Wallet Balance"
        subtitle={`Current balance: ${formatCurrency(customer.walletBalance, customer.billingCurrency)}`}
        maxWidth="md"
      >
        <form onSubmit={handleWalletAdjust} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Transaction Type</label>
            <Select
              value={walletForm.type}
              onValueChange={(v: any) => setWalletForm({ ...walletForm, type: v })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DEPOSIT">Credit Deposit (Add Funds)</SelectItem>
                <SelectItem value="REFUND">Debit / Refund (Deduct Funds)</SelectItem>
                <SelectItem value="CREDIT_ADJUSTMENT">Manual Credit Adjustment</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">
              Amount ({customer.billingCurrency}) *
            </label>
            <Input
              type="number"
              min={0.01}
              step="any"
              value={walletForm.amount}
              onChange={(e) => setWalletForm({ ...walletForm, amount: Number(e.target.value) })}
              className="w-full font-mono"
              required
            />
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">Transaction Description *</label>
            <Input
              type="text"
              value={walletForm.description}
              onChange={(e) => setWalletForm({ ...walletForm, description: e.target.value })}
              className="w-full"
              required
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsWalletModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="dark">
              Apply Adjustment
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Assign Rate */}
      <Modal
        isOpen={isRateModalOpen}
        onClose={() => setIsRateModalOpen(false)}
        title="Assign Selling Rate to Destination"
        subtitle="Custom rate applied when this customer terminates traffic to this country prefix"
        maxWidth="md"
      >
        <form onSubmit={handleSetRate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Country Name *</label>
              <CountrySelect
                value={rateForm.country}
                onChange={(val, c) =>
                  setRateForm({
                    ...rateForm,
                    country: val,
                    prefix: c?.callingCode || rateForm.prefix,
                  })
                }
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Calling Code / Prefix *</label>
              <Input
                type="text"
                placeholder="Auto-filled from country"
                value={rateForm.prefix}
                onChange={(e) => setRateForm({ ...rateForm, prefix: e.target.value })}
                className="w-full font-mono bg-slate-50"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Rate per SMS *</label>
              <Input
                type="number"
                step="any"
                min={0.0001}
                value={rateForm.rate}
                onChange={(e) => setRateForm({ ...rateForm, rate: Number(e.target.value) })}
                className="w-full font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Currency</label>
              <CurrencySelect
                value={rateForm.currency}
                onValueChange={(v) => setRateForm({ ...rateForm, currency: v })}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>
          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsRateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="dark">
              Save Rate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
