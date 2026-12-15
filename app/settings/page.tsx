"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Settings, CheckCircle2, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencySelect } from "@/components/reference/standardized-selects";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export default function SettingsPage() {
  const [platformName, setPlatformName] = useState("Revox Telecom");
  const [tagline, setTagline] = useState("Wholesale SMS Connectivity & Switching");
  const [dlrValidityHours, setDlrValidityHours] = useState(48);
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const [autoRebalance, setAutoRebalance] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("revox_platform_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.platformName) setPlatformName(parsed.platformName);
        if (parsed.tagline) setTagline(parsed.tagline);
        if (parsed.dlrValidityHours !== undefined) setDlrValidityHours(parsed.dlrValidityHours);
        if (parsed.defaultCurrency) setDefaultCurrency(parsed.defaultCurrency);
        if (parsed.autoRebalance !== undefined) setAutoRebalance(parsed.autoRebalance);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(
        "revox_platform_settings",
        JSON.stringify({
          platformName,
          tagline,
          dlrValidityHours,
          defaultCurrency,
          autoRebalance,
        })
      );
    } catch {
      // ignore
    }
    toast.success("Platform settings updated successfully!");
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          Platform Operational Settings
        </h1>
        <p className="text-xs text-slate-500 font-mono mt-0.5">
          General carrier switching parameters, DLR retention, billing currencies, and automated settlement cycles
        </p>
      </div>

      <Card className="p-5 max-w-2xl font-mono text-xs">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-slate-600 font-semibold mb-1 font-sans">Platform Brand Name</label>
            <Input
              type="text"
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1 font-sans">Tagline / Mission</label>
            <Input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1 font-sans">DLR Retention Validity (Hours)</label>
              <Input
                type="number"
                value={dlrValidityHours}
                onChange={(e) => setDlrValidityHours(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1 font-sans">Base Settlement Currency</label>
              <CurrencySelect
                value={defaultCurrency}
                onValueChange={(v) => setDefaultCurrency(v)}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div>
              <strong className="text-slate-900 block font-sans">Auto-Rate Limit on Zero Balance</strong>
              <span className="text-[11px] text-slate-500">Automatically pause downstream ingress when wallet balance drops below $0</span>
            </div>
            <Switch
              checked={autoRebalance}
              onCheckedChange={setAutoRebalance}
            />
          </div>

          <div className="pt-2">
            <Button
              type="submit"
            >
              Save Platform Configuration
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
