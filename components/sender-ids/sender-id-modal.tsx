"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SenderIdRecord,
  SenderIdGroupRecord,
  SenderType,
  SenderMessageCategory,
  SenderApprovalStatus,
  SenderOperationalStatus,
  CustomerRecord,
  SupplierRecord,
} from "@/lib/api-client";
import { toast } from "sonner";
import { ShieldCheck, Info, FileText, Globe, Building2, Layers } from "lucide-react";

interface SenderIdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: any) => void;
  initialData?: SenderIdRecord | null;
  groups: SenderIdGroupRecord[];
  customers: CustomerRecord[];
  suppliers: SupplierRecord[];
}

import { CountrySelect } from "@/components/reference/standardized-selects";

export function SenderIdModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  groups,
  customers,
  suppliers,
}: SenderIdModalProps) {
  const [activeTab, setActiveTab] = useState<"basic" | "assignment" | "authorization" | "supplier">("basic");

  // Form fields
  const [senderId, setSenderId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [senderType, setSenderType] = useState<SenderType>("ALPHANUMERIC");
  const [countryCode, setCountryCode] = useState("GLOBAL");
  const [messageCategory, setMessageCategory] = useState<SenderMessageCategory>("OTP");

  // Assignment
  const [customerId, setCustomerId] = useState<string>("NONE");
  const [groupId, setGroupId] = useState<string>("NONE");
  const [internalNotes, setInternalNotes] = useState("");

  // Authorization
  const [registrationReference, setRegistrationReference] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<SenderApprovalStatus>("APPROVED");
  const [approvalDate, setApprovalDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [isProductionEligible, setIsProductionEligible] = useState(true);
  const [isTest, setIsTest] = useState(false);

  // Supplier
  const [supplierId, setSupplierId] = useState<string>("NONE");
  const [supplierCompatibility, setSupplierCompatibility] = useState("VERIFIED");
  const [operationalStatus, setOperationalStatus] = useState<SenderOperationalStatus>("ACTIVE");

  useEffect(() => {
    if (initialData) {
      setSenderId(initialData.senderId);
      setDisplayName(initialData.displayName || "");
      setDescription(initialData.description || "");
      setSenderType(initialData.senderType);
      setCountryCode(initialData.countryCode || "GLOBAL");
      setMessageCategory(initialData.messageCategory);

      setCustomerId(initialData.customerAssignments?.[0]?.customerId || "NONE");
      setGroupId(initialData.groupMemberships?.[0]?.groupId || "NONE");
      setInternalNotes(initialData.internalNotes || "");

      setRegistrationReference(initialData.registrationReference || "");
      setApprovalStatus(initialData.approvalStatus);
      setApprovalDate(initialData.approvalDate ? initialData.approvalDate.substring(0, 10) : "");
      setExpiryDate(initialData.expiryDate ? initialData.expiryDate.substring(0, 10) : "");
      setIsProductionEligible(initialData.isProductionEligible);
      setIsTest(initialData.isTest);

      setSupplierId(initialData.supplierCompatibilities?.[0]?.supplierId || "NONE");
      setSupplierCompatibility(initialData.supplierCompatibilities?.[0]?.compatibilityStatus || "VERIFIED");
      setOperationalStatus(initialData.operationalStatus);
    } else {
      // Reset defaults
      setSenderId("");
      setDisplayName("");
      setDescription("");
      setSenderType("ALPHANUMERIC");
      setCountryCode("GLOBAL");
      setMessageCategory("OTP");

      setCustomerId("NONE");
      setGroupId("NONE");
      setInternalNotes("");

      setRegistrationReference("");
      setApprovalStatus("APPROVED");
      setApprovalDate(new Date().toISOString().substring(0, 10));
      setExpiryDate("");
      setIsProductionEligible(true);
      setIsTest(false);

      setSupplierId("NONE");
      setSupplierCompatibility("VERIFIED");
      setOperationalStatus("ACTIVE");
    }
    setActiveTab("basic");
  }, [initialData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanSenderId = senderId.trim().toUpperCase();
    if (!cleanSenderId) {
      toast.error("Sender ID is required");
      setActiveTab("basic");
      return;
    }

    if (cleanSenderId.length < 3 || cleanSenderId.length > 16) {
      toast.error("Sender ID must be between 3 and 16 characters for telecommunication compliance");
      setActiveTab("basic");
      return;
    }

    const payload: any = {
      senderId: cleanSenderId,
      displayName: displayName.trim() || cleanSenderId,
      description: description.trim() || null,
      senderType,
      countryCode: countryCode === "GLOBAL" ? null : countryCode,
      messageCategory,
      approvalStatus,
      operationalStatus,
      isTest,
      isProductionEligible: isTest ? false : isProductionEligible,
      registrationReference: registrationReference.trim() || null,
      approvalDate: approvalDate ? new Date(approvalDate).toISOString() : null,
      expiryDate: expiryDate ? new Date(expiryDate).toISOString() : null,
      internalNotes: internalNotes.trim() || null,
      customerId: customerId !== "NONE" ? customerId : null,
      groupId: groupId !== "NONE" ? groupId : null,
    };

    if (supplierId !== "NONE") {
      payload.supplierCompatibility = {
        supplierId,
        countryCode: countryCode === "GLOBAL" ? null : countryCode,
        compatibilityStatus: supplierCompatibility,
      };
    }

    onSave(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? `Edit Sender ID: ${initialData.senderId}` : "Register New Sender ID"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 gap-1 pb-1">
          <button
            type="button"
            onClick={() => setActiveTab("basic")}
            className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition-colors ${
              activeTab === "basic"
                ? "bg-slate-100 text-slate-900 border-b-2 border-blue-600 font-semibold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            1. Basic Information
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("assignment")}
            className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition-colors ${
              activeTab === "assignment"
                ? "bg-slate-100 text-slate-900 border-b-2 border-blue-600 font-semibold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            2. Customer & Pool
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("authorization")}
            className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition-colors ${
              activeTab === "authorization"
                ? "bg-slate-100 text-slate-900 border-b-2 border-blue-600 font-semibold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            3. Authorization & NOC
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("supplier")}
            className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition-colors ${
              activeTab === "supplier"
                ? "bg-slate-100 text-slate-900 border-b-2 border-blue-600 font-semibold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            4. Supplier Compatibility
          </button>
        </div>

        {/* TAB 1: BASIC INFORMATION */}
        {activeTab === "basic" && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Sender ID (Alphanumeric/Numeric) <span className="text-rose-500">*</span>
                </Label>
                <Input
                  value={senderId}
                  onChange={(e) => setSenderId(e.target.value.toUpperCase())}
                  placeholder="e.g. REVOX-OTP or 10655"
                  className="font-mono text-xs uppercase tracking-wider mt-1"
                  required
                />
                <p className="text-[10px] text-slate-400 mt-0.5">3-16 chars. Auto-converted to uppercase.</p>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Display Name / Brand</Label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Revox Security OTP"
                  className="text-xs mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Sender Type</Label>
                <Select value={senderType} onValueChange={(v: SenderType) => setSenderType(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALPHANUMERIC">Alphanumeric (Mask)</SelectItem>
                    <SelectItem value="NUMERIC">Numeric MSISDN</SelectItem>
                    <SelectItem value="OTHER">Other / Shortcode</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Destination Country</Label>
                <div className="mt-1">
                  <CountrySelect
                    valueKey="iso2"
                    includeGlobal
                    value={countryCode}
                    onChange={(v) => setCountryCode(v)}
                    placeholder="Select country"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Message Category</Label>
                <Select value={messageCategory} onValueChange={(v: SenderMessageCategory) => setMessageCategory(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OTP">OTP / 2FA</SelectItem>
                    <SelectItem value="TRANSACTIONAL">Transactional</SelectItem>
                    <SelectItem value="PROMOTIONAL">Promotional</SelectItem>
                    <SelectItem value="SERVICE">Service Alerts</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Description / Use Case</Label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the operational use case and message payload format..."
                rows={2}
                className="w-full text-xs p-2 border border-slate-200 rounded-md mt-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans"
              />
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOMER & POOL ASSIGNMENT */}
        {activeTab === "assignment" && (
          <div className="space-y-3.5">
            <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-md text-xs text-blue-800 flex items-start gap-2">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Assigning to a customer restricts this sender ID exclusively to their SMPP binds and HTTP API keys. Leave unassigned to allow multi-tenant platform pool access.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Assigned Customer</Label>
                <Select value={customerId} onValueChange={(v) => setCustomerId(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Unassigned (Shared Platform Pool)</SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.companyName || c.displayName} ({c.customerCode || "CODE"})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Sender Pool / Group</Label>
                <Select value={groupId} onValueChange={(v) => setGroupId(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Select group/pool" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Unassigned / Standalone</SelectItem>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Internal NOC Notes</Label>
              <textarea
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Any special routing notes, carrier quotas, or regulatory restrictions..."
                rows={2}
                className="w-full text-xs p-2 border border-slate-200 rounded-md mt-1 focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans"
              />
            </div>
          </div>
        )}

        {/* TAB 3: AUTHORIZATION & NOC COMPLIANCE */}
        {activeTab === "authorization" && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Approval Status</Label>
                <Select value={approvalStatus} onValueChange={(v: SenderApprovalStatus) => setApprovalStatus(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Approval status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APPROVED">Approved (Verified NOC)</SelectItem>
                    <SelectItem value="PENDING">Pending Regulatory Review</SelectItem>
                    <SelectItem value="TEST_ONLY">Test Only (Non-Production)</SelectItem>
                    <SelectItem value="SUSPENDED">Suspended by Operator</SelectItem>
                    <SelectItem value="REJECTED">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Registration / NOC Reference</Label>
                <Input
                  value={registrationReference}
                  onChange={(e) => setRegistrationReference(e.target.value)}
                  placeholder="e.g. NOC-NTA-2026-981 or BTRC-442"
                  className="font-mono text-xs mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Approval Date</Label>
                <Input
                  type="date"
                  value={approvalDate}
                  onChange={(e) => setApprovalDate(e.target.value)}
                  className="text-xs mt-1"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Expiry Date (Optional)</Label>
                <Input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="text-xs mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <label className="flex items-center gap-2 p-2 bg-slate-50 border rounded text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isProductionEligible}
                  onChange={(e) => setIsProductionEligible(e.target.checked)}
                  className="text-blue-600 rounded"
                />
                <span className="font-semibold text-slate-800">Production Eligible</span>
              </label>

              <label className="flex items-center gap-2 p-2 bg-slate-50 border rounded text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTest}
                  onChange={(e) => setIsTest(e.target.checked)}
                  className="text-purple-600 rounded"
                />
                <span className="font-semibold text-slate-800">Test-Only Identity</span>
              </label>
            </div>
          </div>
        )}

        {/* TAB 4: SUPPLIER COMPATIBILITY & LIFECYCLE */}
        {activeTab === "supplier" && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Associated Supplier Route</Label>
                <Select value={supplierId} onValueChange={(v) => setSupplierId(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Direct Carrier Tier-1 (Default)</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.country || "GLOBAL"})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Supplier Compatibility Status</Label>
                <Select value={supplierCompatibility} onValueChange={(v) => setSupplierCompatibility(v)}>
                  <SelectTrigger className="text-xs mt-1">
                    <SelectValue placeholder="Compatibility" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VERIFIED">Verified / Supported</SelectItem>
                    <SelectItem value="RESTRICTED">Restricted (Quota / Window)</SelectItem>
                    <SelectItem value="TESTING_REQUIRED">Testing Required</SelectItem>
                    <SelectItem value="NOT_SUPPORTED">Not Supported</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Account Operational Status</Label>
              <Select value={operationalStatus} onValueChange={(v: SenderOperationalStatus) => setOperationalStatus(v)}>
                <SelectTrigger className="text-xs mt-1">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE (Ready for live switching)</SelectItem>
                  <SelectItem value="INACTIVE">INACTIVE (Temporarily disabled)</SelectItem>
                  <SelectItem value="SUSPENDED">SUSPENDED</SelectItem>
                  <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <div className="text-[11px] text-slate-400">
            {initialData ? "Updating existing sender identity" : "Registering new authorized sender ID"}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium">
              {initialData ? "Save Changes" : "Register Sender ID"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
