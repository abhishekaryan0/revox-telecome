"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  SenderIdRecord,
  SenderIdGroupRecord,
  SenderIdSelectionPolicyRecord,
  SenderSelectionStrategy,
  SenderMessageCategory,
  CustomerRecord,
  senderIdPoliciesApi,
} from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sliders,
  Plus,
  Play,
  RotateCcw,
  AlertTriangle,
  Info,
  Trash2,
  Edit,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface SenderRotationPolicyViewProps {
  policies: SenderIdSelectionPolicyRecord[];
  senderIds: SenderIdRecord[];
  groups: SenderIdGroupRecord[];
  customers: CustomerRecord[];
  onRefresh: () => void;
}

const STRATEGIES: { id: SenderSelectionStrategy; name: string; desc: string }[] = [
  {
    id: "FIXED",
    name: "1. Fixed Sender ID",
    desc: "Always route through one primary authorized sender identity without rotation.",
  },
  {
    id: "ROUND_ROBIN",
    name: "2. Round Robin",
    desc: "Rotate sequentially through all eligible authorized identities in equal queue slots.",
  },
  {
    id: "WEIGHTED",
    name: "3. Weighted Selection",
    desc: "Allocate proportional traffic percentages (e.g., 70% primary, 30% secondary).",
  },
  {
    id: "LEAST_USED",
    name: "4. Least Used",
    desc: "Dynamically prefer the authorized sender identity with the lowest dispatched counter.",
  },
  {
    id: "MANUAL",
    name: "5. Manual Selection",
    desc: "Super Admin explicitly fixes the sender identity on demand.",
  },
];

import { CountrySelect } from "@/components/reference/standardized-selects";

export function SenderRotationPolicyView({
  policies,
  senderIds,
  groups,
  customers,
  onRefresh,
}: SenderRotationPolicyViewProps) {
  // Policy Modal
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<SenderIdSelectionPolicyRecord | null>(null);

  // Form fields
  const [policyName, setPolicyName] = useState("");
  const [policyCustomerId, setPolicyCustomerId] = useState("NONE");
  const [policyGroupId, setPolicyGroupId] = useState("NONE");
  const [policyCategory, setPolicyCategory] = useState<SenderMessageCategory | "ALL">("OTP");
  const [policyCountry, setPolicyCountry] = useState("GLOBAL");
  const [policyStrategy, setPolicyStrategy] = useState<SenderSelectionStrategy>("ROUND_ROBIN");
  const [selectedSenderIdIds, setSelectedSenderIdIds] = useState<string[]>([]);
  const [senderWeights, setSenderWeights] = useState<Record<string, number>>({});
  const [policyNotes, setPolicyNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Interactive Simulation State
  const [simulatedPolicyId, setSimulatedPolicyId] = useState<string>(policies[0]?.id || "");
  const [simulationIterations, setSimulationIterations] = useState(10);
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<{
    selections: Array<{ step: number; selectedSenderId: string; senderType: string; countryCode: string | null; category: string }>;
    summary: Record<string, number>;
    error?: string;
  } | null>(null);

  // Keep simulatedPolicyId synced with available policies
  useEffect(() => {
    if (!simulatedPolicyId && policies.length > 0) {
      setSimulatedPolicyId(policies[0].id);
    }
  }, [policies, simulatedPolicyId]);

  // Run backend simulation
  const runSimulation = useCallback(
    async (policyId: string, iterations: number) => {
      if (!policyId) {
        setSimResult(null);
        return;
      }
      setSimLoading(true);
      try {
        const res = await senderIdPoliciesApi.preview(policyId, iterations);
        if (res.data) {
          setSimResult(res.data as any);
        } else {
          setSimResult({ selections: [], summary: {}, error: res.message || "Simulation failed" });
        }
      } catch (err: any) {
        setSimResult({ selections: [], summary: {}, error: err?.message || "Failed to execute simulation" });
      } finally {
        setSimLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (simulatedPolicyId) {
      runSimulation(simulatedPolicyId, simulationIterations);
    }
  }, [simulatedPolicyId, simulationIterations, runSimulation]);

  const openCreateModal = () => {
    setEditingPolicy(null);
    setPolicyName("");
    setPolicyCustomerId("NONE");
    setPolicyGroupId("NONE");
    setPolicyCategory("OTP");
    setPolicyCountry("GLOBAL");
    setPolicyStrategy("ROUND_ROBIN");
    setSelectedSenderIdIds([]);
    setSenderWeights({});
    setPolicyNotes("");
    setIsPolicyModalOpen(true);
  };

  const openEditModal = (p: SenderIdSelectionPolicyRecord) => {
    setEditingPolicy(p);
    setPolicyName(p.name);
    setPolicyCustomerId(p.customerId || "NONE");
    setPolicyGroupId(p.groupId || "NONE");
    setPolicyCategory(p.messageCategory || "ALL");
    setPolicyCountry(p.countryCode || "GLOBAL");
    setPolicyStrategy(p.selectionStrategy);
    const memberIds = p.members?.map((m) => m.senderIdId) || [];
    setSelectedSenderIdIds(memberIds);
    const weights: Record<string, number> = {};
    p.members?.forEach((m) => {
      weights[m.senderIdId] = m.weight || 100;
    });
    setSenderWeights(weights);
    setPolicyNotes(p.description || "");
    setIsPolicyModalOpen(true);
  };

  const handleToggleSenderInPolicy = (senderIdId: string) => {
    if (selectedSenderIdIds.includes(senderIdId)) {
      setSelectedSenderIdIds((prev) => prev.filter((id) => id !== senderIdId));
      const newW = { ...senderWeights };
      delete newW[senderIdId];
      setSenderWeights(newW);
    } else {
      setSelectedSenderIdIds((prev) => [...prev, senderIdId]);
      setSenderWeights((prev) => ({
        ...prev,
        [senderIdId]: 100,
      }));
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policyName.trim()) {
      toast.error("Policy name is required");
      return;
    }

    if (selectedSenderIdIds.length === 0) {
      toast.error("Please select at least one eligible sender ID for this policy");
      return;
    }

    try {
      setIsSubmitting(true);
      const membersPayload = selectedSenderIdIds.map((sId) => ({
        senderIdId: sId,
        weight: Number(senderWeights[sId]) || 100,
        priority: 1,
        enabled: true,
      }));

      const payload: any = {
        name: policyName.trim(),
        description: policyNotes.trim() || undefined,
        customerId: policyCustomerId === "NONE" ? null : policyCustomerId,
        groupId: policyGroupId === "NONE" ? null : policyGroupId,
        messageCategory: policyCategory === "ALL" ? undefined : policyCategory,
        countryCode: policyCountry === "GLOBAL" ? undefined : policyCountry,
        selectionStrategy: policyStrategy,
        status: editingPolicy ? editingPolicy.status : "ACTIVE",
        members: membersPayload,
      };

      if (editingPolicy) {
        await senderIdPoliciesApi.update(editingPolicy.id, payload);
        toast.success(`Updated policy ${policyName}`);
      } else {
        await senderIdPoliciesApi.create(payload);
        toast.success(`Created rotation policy ${policyName}`);
      }

      setIsPolicyModalOpen(false);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save policy");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePolicyStatus = async (id: string) => {
    try {
      const res = await senderIdPoliciesApi.toggleStatus(id);
      if (res.data) {
        toast.success(`Policy ${res.data.name} is now ${res.data.status}`);
      } else {
        toast.success("Policy status updated");
      }
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to toggle policy status");
    }
  };

  const handleDeletePolicy = async (id: string, name: string) => {
    try {
      await senderIdPoliciesApi.delete(id);
      toast.success(`Deleted rotation policy ${name}`);
      if (simulatedPolicyId === id) {
        setSimulatedPolicyId("");
        setSimResult(null);
      }
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete policy");
    }
  };

  const activeSimPolicy = policies.find((p) => p.id === simulatedPolicyId) || policies[0] || null;

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            Sender Selection & Rotation Policy
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure carrier-grade selection algorithms across authorized sender identities. Enforces regulatory country matching, customer authorization, and verified approval status.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          size="sm"
          className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
        >
          <Plus className="w-3.5 h-3.5 mr-1" /> Create Rotation Policy
        </Button>
      </div>

      {/* Policies List & Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Active Policies ({policies.length})
          </span>
          <span className="text-[11px] text-slate-400">
            Click &quot;Simulate&quot; on any policy to run live visual dispatch tests
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {policies.length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-xs">
              No rotation policies configured yet. Click &quot;Create Rotation Policy&quot; above.
            </div>
          ) : (
            policies.map((p) => {
              const isSelectedForSim = simulatedPolicyId === p.id;
              const customerName = p.customer?.companyName || p.customer?.displayName || "All Enterprise Customers";
              const memberNames = p.members?.map((m) => m.senderId?.senderId || m.senderIdId).filter(Boolean) || [];

              return (
                <div
                  key={p.id}
                  className={`p-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                    isSelectedForSim ? "bg-blue-50/40" : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-900">{p.name}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-100 text-blue-800">
                        {p.selectionStrategy}
                      </span>
                      <button
                        onClick={() => handleTogglePolicyStatus(p.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          p.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {p.status}
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 font-sans leading-relaxed">
                      {p.description || "Configured carrier identity rotation policy."}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                      <span>Scope: <strong className="text-slate-700">{customerName}</strong></span>
                      <span>Country: <strong className="font-mono text-slate-700">{p.countryCode || "GLOBAL"}</strong></span>
                      <span>Category: <strong className="text-slate-700">{p.messageCategory || "MULTI"}</strong></span>
                      <span>
                        Sender Pool:{" "}
                        <strong className="text-slate-700">
                          {memberNames.length > 0 ? memberNames.join(", ") : "None assigned"}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant={isSelectedForSim ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSimulatedPolicyId(p.id)}
                      className={`text-xs h-8 ${
                        isSelectedForSim
                          ? "bg-blue-600 text-white"
                          : "text-blue-600 border-blue-200 hover:bg-blue-50"
                      }`}
                    >
                      <Play className="w-3 h-3 mr-1" />
                      {isSelectedForSim ? "Simulating Now" : "Simulate Selection"}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(p)}
                      className="h-8 w-8 p-0 text-slate-600 hover:text-slate-900"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeletePolicy(p.id, p.name)}
                      className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* INTERACTIVE VISUAL POLICY SIMULATOR */}
      {activeSimPolicy && (
        <div className="bg-white border-2 border-blue-200 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Live Selection Preview & Simulation Engine
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulating how RevoxTelecom switching core executes policy:{" "}
                <span className="font-semibold text-slate-800">{activeSimPolicy.name}</span> ({activeSimPolicy.selectionStrategy})
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Test Dispatches:</span>
              <select
                value={simulationIterations}
                onChange={(e) => setSimulationIterations(Number(e.target.value))}
                className="text-xs border border-slate-300 rounded px-2 py-1 bg-white font-mono"
              >
                <option value={5}>5 messages</option>
                <option value={10}>10 messages</option>
                <option value={20}>20 messages</option>
              </select>

              <Button
                variant="outline"
                size="sm"
                onClick={() => runSimulation(activeSimPolicy.id, simulationIterations)}
                disabled={simLoading}
                className="text-xs h-7"
              >
                {simLoading ? (
                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3 mr-1" />
                )}
                Re-run Test
              </Button>
            </div>
          </div>

          {/* Validation & Ineligibility Alert */}
          {simResult?.error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong>{simResult.error}</strong>
                <p className="mt-1 text-[11px] text-rose-700">
                  Switching core will reject dispatches until at least one approved and active sender ID matching the destination country and category criteria is assigned.
                </p>
              </div>
            </div>
          )}

          {simResult && !simResult.error && simResult.selections && (
            <>
              {/* Distribution Ratio Bar Graph */}
              <div>
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-2">
                  Simulated Traffic Distribution ({simulationIterations} dispatches):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(simResult.summary || {}).map(([senderIdName, count]) => {
                    const pct = Math.round((count / simulationIterations) * 100);
                    return (
                      <div
                        key={senderIdName}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-xs text-slate-900">{senderIdName}</span>
                          <span className="text-xs font-semibold text-blue-600">{pct}%</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2 mt-2 overflow-hidden">
                          <div
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 font-mono">
                          {count} / {simulationIterations} dispatches
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step-by-Step Dispatch Timeline */}
              <div>
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-2">
                  Simulated Sequential Dispatch Execution:
                </span>
                <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {simResult.selections.map((step) => (
                    <div
                      key={step.step}
                      className="p-2.5 flex items-center justify-between text-xs hover:bg-slate-50/80"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded bg-slate-100 text-slate-600 font-mono text-[10px] flex items-center justify-center font-bold">
                          #{step.step}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 text-xs bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-blue-800">
                            {step.selectedSenderId}
                          </span>
                          <span className="text-slate-500 text-[11px]">
                            Type: {step.senderType} • Country: {step.countryCode || "GLOBAL"}
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] font-mono text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                        DISPATCH READY
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* CREATE / EDIT ROTATION POLICY MODAL */}
      <Modal
        isOpen={isPolicyModalOpen}
        onClose={() => setIsPolicyModalOpen(false)}
        title={editingPolicy ? `Edit Policy: ${editingPolicy.name}` : "Create Sender Rotation Policy"}
      >
        <form onSubmit={handleSavePolicy} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div>
            <Label className="text-xs font-semibold text-slate-700">
              Policy Name <span className="text-rose-500">*</span>
            </Label>
            <Input
              value={policyName}
              onChange={(e) => setPolicyName(e.target.value)}
              placeholder="e.g. Bangladesh OTP Round Robin or High Volume Promo"
              className="text-xs mt-1"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Selection Algorithm Strategy</Label>
              <Select value={policyStrategy} onValueChange={(v: any) => setPolicyStrategy(v)}>
                <SelectTrigger className="text-xs mt-1">
                  <SelectValue placeholder="Strategy" />
                </SelectTrigger>
                <SelectContent>
                  {STRATEGIES.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Destination Country</Label>
              <div className="mt-1">
                <CountrySelect
                  valueKey="iso2"
                  includeGlobal
                  value={policyCountry}
                  onChange={(v) => setPolicyCountry(v)}
                  placeholder="Country"
                  className="h-9 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Customer Scope</Label>
              <Select value={policyCustomerId} onValueChange={(v) => setPolicyCustomerId(v)}>
                <SelectTrigger className="text-xs mt-1">
                  <SelectValue placeholder="Customer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">All Customers (Platform Wide)</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.companyName || c.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Message Category</Label>
              <Select value={policyCategory} onValueChange={(v: any) => setPolicyCategory(v)}>
                <SelectTrigger className="text-xs mt-1">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Categories</SelectItem>
                  <SelectItem value="OTP">OTP / 2FA Verification</SelectItem>
                  <SelectItem value="TRANSACTIONAL">Transactional Alerts</SelectItem>
                  <SelectItem value="PROMOTIONAL">Marketing & Promotional</SelectItem>
                  <SelectItem value="SERVICE">Service Notifications</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-700">Associate with Sender Pool (Optional)</Label>
            <Select value={policyGroupId} onValueChange={(v) => setPolicyGroupId(v)}>
              <SelectTrigger className="text-xs mt-1">
                <SelectValue placeholder="Pool" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Standalone (Custom Identities Selection)</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name} ({g.messageCategory || "MULTI"})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* SENDER IDENTITY SELECTION LIST */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-slate-700">
                Eligible Sender Identities <span className="text-rose-500">*</span>
              </Label>
              <span className="text-[11px] text-slate-500 font-mono">
                {selectedSenderIdIds.length} selected
              </span>
            </div>

            <div className="border border-slate-200 rounded-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
              {senderIds.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  No registered sender IDs available in system.
                </div>
              ) : (
                senderIds.map((s) => {
                  const isChecked = selectedSenderIdIds.includes(s.id);
                  const isEligible = s.operationalStatus === "ACTIVE" && s.approvalStatus === "APPROVED";

                  return (
                    <div
                      key={s.id}
                      className={`p-2.5 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors ${
                        !isEligible ? "opacity-60 bg-slate-50/50" : ""
                      }`}
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSenderInPolicy(s.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-900">{s.senderId}</span>
                            <span className="text-[10px] text-slate-500">({s.displayName || s.senderType})</span>
                            {!isEligible && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-amber-100 text-amber-800">
                                {s.approvalStatus}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {s.countryCode || "GLOBAL"} • {s.messageCategory}
                          </span>
                        </div>
                      </label>

                      {isChecked && policyStrategy === "WEIGHTED" && (
                        <div className="flex items-center gap-1.5 ml-2">
                          <span className="text-[10px] text-slate-400 font-mono">Weight:</span>
                          <Input
                            type="number"
                            min={1}
                            max={1000}
                            value={senderWeights[s.id] ?? 100}
                            onChange={(e) =>
                              setSenderWeights((prev) => ({
                                ...prev,
                                [s.id]: Number(e.target.value),
                              }))
                            }
                            className="w-16 h-7 text-xs font-mono text-center"
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-700">Internal Policy Notes</Label>
            <textarea
              value={policyNotes}
              onChange={(e) => setPolicyNotes(e.target.value)}
              placeholder="e.g. Primary route for retail bank 2FA delivery in Bangladesh via direct aggregator."
              rows={2}
              className="w-full text-xs p-2 border border-slate-200 rounded-md mt-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPolicyModalOpen(false)}
              className="text-xs"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              {editingPolicy ? "Save Changes" : "Create Policy"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
