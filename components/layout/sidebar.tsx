"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Server,
  Users,
  Radio,
  Network,
  Share2,
  FileText,
  CreditCard,
  ShieldAlert,
  Settings,
  ChevronDown,
  ChevronRight,
  Terminal,
  Layers,
  ArrowRightLeft,
  Search,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Globe,
  KeyRound,
  FileSpreadsheet,
  Wallet,
  Receipt,
  Cpu,
  History,
  Lock,
  UserCog,
  Bell,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  Hash,
  BookOpen,
  Database,
} from "lucide-react";
import { cn } from "@/lib/utils";
// Mock store replaced with live backend telemetry
import { monitoringApi, smppAccountsApi } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeColor?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function Sidebar({ collapsed, setCollapsed }: { collapsed: boolean; setCollapsed: (val: boolean) => void }) {
  const pathname = usePathname();
  const [activeBinds, setActiveBinds] = useState(0);
  const [flaggedFrauds, setFlaggedFrauds] = useState(0);

  // Live SMPP telemetry from backend daemon
  useEffect(() => {
    smppAccountsApi
      .getServerStatus()
      .then((res) => {
        if (res.success && res.data) {
          setActiveBinds(res.data.activeConnectionsCount || 0);
        }
      })
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    monitoringApi
      .getFraudAlerts()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setFlaggedFrauds(res.data.filter((f) => f.status === "Flagged").length);
        }
      })
      .catch(() => {});
  }, [pathname]);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    "Operations Overview": true,
    "Customer Management": true,
    "Supplier Management": true,
    "SMS Switching": true,
    "Delivery Management": true,
    "DLR & Retry Management": true,
    "Commercial Management": false,
    "Monitoring & Security": false,
    "System Configuration": false,
  });

  const toggleSection = (title: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  const navSections: NavSection[] = [
    {
      title: "Operations Overview",
      items: [
        { name: "Dashboard", href: "/", icon: Activity },
        { name: "Live Traffic Monitor", href: "/traffic-monitor", icon: Radio, badge: "LIVE", badgeColor: "bg-emerald-500" },
        { name: "System Health", href: "/system-health", icon: Server },
        { name: "Network Overview", href: "/network-overview", icon: Network },
      ],
    },
    {
      title: "Customer Management",
      items: [
        { name: "Customers", href: "/customers", icon: Users },
        { name: "Customer Connections", href: "/customer-connections", icon: ArrowRightLeft },
        { name: "SMPP Accounts", href: "/smpp-accounts", icon: Terminal },
        { name: "HTTP API Accounts", href: "/http-accounts", icon: KeyRound },
        { name: "Active Sessions", href: "/sessions", icon: Radio, badge: activeBinds, badgeColor: "bg-blue-500" },
        { name: "Customer IP Whitelist", href: "/ip-whitelist", icon: ShieldAlert },
        { name: "Sender ID Management", href: "/sender-ids", icon: Hash },
      ],
    },
    {
      title: "Supplier Management",
      items: [
        { name: "Suppliers", href: "/suppliers", icon: Globe },
        { name: "Supplier Connections", href: "/supplier-connections", icon: Network },
        { name: "Supplier API Accounts", href: "/supplier-api-accounts", icon: KeyRound },
        { name: "Supplier SMPP", href: "/supplier-smpp", icon: Terminal },
        { name: "Supplier Balance", href: "/supplier-balance", icon: Wallet },
        { name: "Supplier Health", href: "/supplier-health", icon: Activity },
      ],
    },
    {
      title: "SMS Switching",
      items: [
        { name: "Switching Engine", href: "/switching", icon: Cpu, badge: "CORE", badgeColor: "bg-cyan-500" },
        { name: "SMS Traffic", href: "/traffic", icon: Layers },
        { name: "Message Search", href: "/message-search", icon: Search },
        { name: "Message ID Mapping", href: "/message-mapping", icon: ArrowRightLeft },
        { name: "Routing Management", href: "/routing", icon: Share2 },
        { name: "Operator Master DB", href: "/operator-master", icon: Database },
        { name: "Route Groups", href: "/route-groups", icon: Network },
        { name: "Failover Config", href: "/failover", icon: AlertTriangle },
      ],
    },
    {
      title: "Delivery Management",
      items: [
        { name: "Delivery Reports", href: "/dlr", icon: FileText },
        { name: "DLR Logs", href: "/dlr-logs", icon: History },
        { name: "DLR Callbacks", href: "/dlr-callbacks", icon: ArrowRightLeft },
        { name: "Failed Messages", href: "/failed-messages", icon: AlertTriangle },
        { name: "Pending Messages", href: "/pending-messages", icon: History },
      ],
    },
    {
      title: "DLR & Retry Management",
      items: [
        { name: "Customer Retry Mgmt", href: "/customer-retry", icon: ShieldAlert },
        { name: "Country DLR Targets", href: "/country-dlr", icon: Globe },
        { name: "DLR & Supplier Analytics", href: "/dlr-analytics", icon: Activity },
        { name: "Retry Monitoring", href: "/retry-monitoring", icon: History },
      ],
    },
    {
      title: "Commercial Management",
      items: [
        { name: "Customer Pricing", href: "/client-pricing", icon: FileSpreadsheet },
        { name: "Supplier Pricing", href: "/supplier-pricing", icon: FileSpreadsheet },
        { name: "Customer Wallets", href: "/wallets", icon: Wallet },
        { name: "Credit Management", href: "/credit-management", icon: CreditCard },
        { name: "Transactions", href: "/transactions", icon: History },
        { name: "Invoices", href: "/invoices", icon: Receipt },
        { name: "Revenue & Profit", href: "/revenue-profit", icon: Activity },
      ],
    },
    {
      title: "Monitoring & Security",
      items: [
        { name: "API Logs", href: "/api-logs", icon: Terminal },
        { name: "SMPP Logs", href: "/smpp-logs", icon: Terminal },
        { name: "Supplier Logs", href: "/supplier-request-logs", icon: Globe },
        { name: "System Events", href: "/system-events", icon: Bell },
        { name: "Audit Logs", href: "/audit-logs", icon: History },
        { name: "Fraud Monitoring", href: "/fraud-monitoring", icon: Lock, badge: flaggedFrauds > 0 ? flaggedFrauds : undefined, badgeColor: "bg-rose-500" },
      ],
    },
    {
      title: "System Configuration",
      items: [
        { name: "Admin Users", href: "/admin-users", icon: UserCog },
        { name: "Roles & Permissions", href: "/roles-permissions", icon: Lock },
        { name: "API Configuration", href: "/api-configuration", icon: KeyRound },
        { name: "API Documentation", href: "/docs", icon: BookOpen, badge: "v2.0", badgeColor: "bg-cyan-500" },
        { name: "System Settings", href: "/settings", icon: Settings },
        { name: "Notifications", href: "/notifications", icon: Bell },
      ],
    },
  ];

  return (
    <aside
      className={cn(
        "fixed top-0 left-0 h-screen z-30 flex flex-col bg-navy-950 text-slate-200 border-r border-navy-800 transition-all duration-300 select-none",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between h-14 px-3.5 border-b border-navy-800 bg-navy-900/60">
        {!collapsed && (
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-black tracking-wider text-sm shadow-md shadow-blue-500/20 shrink-0">
              RT
            </div>
            <div className="flex flex-col truncate">
              <span className="font-bold text-white tracking-tight text-sm font-sans flex items-center gap-1.5">
                REVOX TELECOM
                <span className="text-[9px] px-1 py-0.2 rounded bg-blue-500/20 text-blue-300 font-mono font-medium">NOC</span>
              </span>
              <span className="text-[10px] text-slate-400 truncate tracking-wide uppercase font-mono">
                SMS SWITCHING & GATEWAY
              </span>
            </div>
          </div>
        )}

        {collapsed && (
          <div className="w-8 h-8 mx-auto rounded bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-black text-sm">
            RT
          </div>
        )}

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "text-slate-400 hover:text-white hover:bg-navy-800",
            collapsed && "mx-auto mt-2"
          )}
          title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </Button>
      </div>

      {/* Navigation List */}
      <TooltipProvider delayDuration={100}>
      <div className="flex-1 overflow-y-auto navy-scroll py-2 px-2 space-y-4">
        {navSections.map((section) => {
          const isExpanded = expandedSections[section.title] ?? true;

          return (
            <div key={section.title} className="space-y-0.5">
              {!collapsed && (
                <button
                  onClick={() => toggleSection(section.title)}
                  className="w-full flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase hover:text-slate-200 transition-colors"
                >
                  <span className="truncate">{section.title}</span>
                  {isExpanded ? (
                    <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                  )}
                </button>
              )}

              {/* Items */}
              {(isExpanded || collapsed) && (
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const isActive =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;

                    const link = (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all group relative",
                          isActive
                            ? "bg-blue-600 text-white font-semibold shadow-sm"
                            : "text-slate-300 hover:text-white hover:bg-navy-850"
                        )}
                      >
                        <Icon
                          className={cn(
                            "w-4 h-4 shrink-0 transition-colors",
                            isActive ? "text-white" : "text-slate-400 group-hover:text-blue-400"
                          )}
                        />
                        {!collapsed && (
                          <span className="truncate flex-1 tracking-normal">{item.name}</span>
                        )}

                        {!collapsed && item.badge !== undefined && (
                          <span
                            className={cn(
                              "text-[10px] font-mono px-1.5 py-0.2 rounded font-semibold text-white",
                              item.badgeColor || "bg-navy-700"
                            )}
                          >
                            {item.badge}
                          </span>
                        )}

                      </Link>
                    );

                    if (!collapsed) return link;
                    return (
                      <Tooltip key={item.href}>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
                        <TooltipContent side="right" className="bg-navy-900 text-white border border-navy-700">
                          {item.name}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      </TooltipProvider>

      {/* Bottom Telecom Status */}
      <div className="p-3 border-t border-navy-800 bg-navy-900/80 text-[11px]">
        {!collapsed ? (
          <div className="space-y-1.5 font-mono">
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 status-pulse-green"></span>
                SMPP 2775
              </span>
              <span className="text-emerald-400 font-semibold">{activeBinds} Binds</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Nepal Gateway:</span>
              <span className="text-blue-400 font-medium">38ms HTTP</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 status-pulse-green" title="SMPP Gateway Online"></span>
          </div>
        )}
      </div>
    </aside>
  );
}
