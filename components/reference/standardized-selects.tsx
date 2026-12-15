"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, Loader2, X } from "lucide-react";
import {
  referenceApi,
  type ReferenceCountry,
  type ReferenceCurrency,
  type ReferenceTimezone,
  type ReferenceLanguage,
} from "@/lib/api-client";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SearchableOption {
  value: string;
  label: string;
  searchText?: string;
}

interface StandardizedSearchSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  loading?: boolean;
  error?: string | null;
  disabled?: boolean;
  className?: string;
  allowClear?: boolean;
}

export function StandardizedSearchSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select option...",
  searchPlaceholder = "Search...",
  loading = false,
  error = null,
  disabled = false,
  className = "h-8 text-xs",
  allowClear = false,
}: StandardizedSearchSelectProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 120);
    return options
      .filter(
        (opt) =>
          opt.label.toLowerCase().includes(q) ||
          opt.value.toLowerCase().includes(q) ||
          (opt.searchText || "").toLowerCase().includes(q)
      )
      .slice(0, 120);
  }, [options, query]);

  return (
    <div className="relative flex items-center gap-1">
      <Select value={value} onValueChange={onValueChange} disabled={disabled || loading}>
        <SelectTrigger className={`w-full ${className}`}>
          <SelectValue placeholder={loading ? "Loading..." : error ? "Failed to load" : placeholder} />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <div className="p-1.5 border-b border-slate-100 sticky top-0 bg-white z-10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={searchPlaceholder}
                className="h-7 pl-7 text-xs"
              />
            </div>
          </div>
          {loading ? (
            <div className="p-3 text-xs text-slate-500 flex items-center gap-2 justify-center">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading...
            </div>
          ) : error ? (
            <div className="p-3 text-xs text-rose-600 text-center">{error}</div>
          ) : filtered.length === 0 ? (
            <div className="p-3 text-xs text-slate-400 text-center">No matching options</div>
          ) : (
            filtered.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
      {allowClear && value && (
        <button
          type="button"
          onClick={() => onValueChange("")}
          className="p-1 text-slate-400 hover:text-slate-700"
          title="Clear selection"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

interface CountrySelectProps {
  value: string;
  valueKey?: "countryName" | "iso2" | "id";
  onChange: (value: string, country?: ReferenceCountry) => void;
  placeholder?: string;
  includeInternational?: boolean;
  includeGlobal?: boolean;
  className?: string;
  disabled?: boolean;
}

export function CountrySelect({
  value,
  valueKey = "countryName",
  onChange,
  placeholder = "Select country...",
  includeInternational = false,
  includeGlobal = false,
  className = "h-8 text-xs",
  disabled = false,
}: CountrySelectProps) {
  const [countries, setCountries] = useState<ReferenceCountry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    referenceApi
      .listCountries()
      .then((res) => {
        if (!active) return;
        setCountries(res.data || []);
        setError(null);
      })
      .catch(() => {
        if (active) setError("Failed to load countries");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo<SearchableOption[]>(() => {
    const mapped = countries.map((c) => ({
      value: c[valueKey],
      label: `${c.countryName} (${c.iso2}) — +${c.callingCode}`,
      searchText: `${c.countryName} ${c.iso2} ${c.iso3} +${c.callingCode} ${c.mcc}`,
    }));
    if (includeInternational) {
      mapped.unshift({
        value: "International",
        label: "International / Global",
        searchText: "international global worldwide",
      });
    }
    if (includeGlobal) {
      mapped.unshift({
        value: "GLOBAL",
        label: "Global / Multi-Destination",
        searchText: "global multi destination worldwide",
      });
    }
    return mapped;
  }, [countries, valueKey, includeInternational, includeGlobal]);

  return (
    <StandardizedSearchSelect
      value={value}
      onValueChange={(val) => {
        const found = countries.find((c) => c[valueKey] === val);
        onChange(val, found);
      }}
      options={options}
      placeholder={placeholder}
      searchPlaceholder="Search country, ISO, or +code..."
      loading={loading}
      error={error}
      disabled={disabled}
      className={className}
    />
  );
}

interface CurrencySelectProps {
  value: string;
  onValueChange: (code: string, currency?: ReferenceCurrency) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function CurrencySelect({
  value,
  onValueChange,
  placeholder = "Select currency...",
  className = "h-8 text-xs font-mono",
  disabled = false,
}: CurrencySelectProps) {
  const [currencies, setCurrencies] = useState<ReferenceCurrency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    referenceApi
      .listCurrencies()
      .then((res) => {
        if (!active) return;
        setCurrencies(res.data || []);
        setError(null);
      })
      .catch(() => {
        if (active) setError("Failed to load currencies");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo<SearchableOption[]>(
    () =>
      currencies.map((c) => ({
        value: c.code,
        label: `${c.code} — ${c.name} (${c.symbol})`,
        searchText: `${c.code} ${c.name} ${c.symbol}`,
      })),
    [currencies]
  );

  return (
    <StandardizedSearchSelect
      value={value}
      onValueChange={(val) => {
        const found = currencies.find((c) => c.code === val);
        onValueChange(val, found);
      }}
      options={options}
      placeholder={placeholder}
      searchPlaceholder="Search ISO currency..."
      loading={loading}
      error={error}
      disabled={disabled}
      className={className}
    />
  );
}

export function TimezoneSelect({
  value,
  onValueChange,
  placeholder = "Select timezone...",
  className = "h-8 text-xs",
}: {
  value: string;
  onValueChange: (tz: string, item?: ReferenceTimezone) => void;
  placeholder?: string;
  className?: string;
}) {
  const [zones, setZones] = useState<ReferenceTimezone[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    referenceApi
      .listTimezones()
      .then((res) => {
        if (active) setZones(res.data || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo<SearchableOption[]>(
    () =>
      zones.map((z) => ({
        value: z.identifier,
        label: z.displayName,
        searchText: `${z.identifier} ${z.utcOffset} ${z.region || ""}`,
      })),
    [zones]
  );

  return (
    <StandardizedSearchSelect
      value={value}
      onValueChange={(val) => onValueChange(val, zones.find((z) => z.identifier === val))}
      options={options}
      placeholder={placeholder}
      searchPlaceholder="Search IANA timezone..."
      loading={loading}
      className={className}
    />
  );
}

export function LanguageSelect({
  value,
  onValueChange,
  placeholder = "Select language...",
  className = "h-8 text-xs",
}: {
  value: string;
  onValueChange: (code: string, item?: ReferenceLanguage) => void;
  placeholder?: string;
  className?: string;
}) {
  const [languages, setLanguages] = useState<ReferenceLanguage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    referenceApi
      .listLanguages()
      .then((res) => {
        if (active) setLanguages(res.data || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo<SearchableOption[]>(
    () =>
      languages.map((l) => ({
        value: l.code,
        label: l.nativeName ? `${l.name} (${l.nativeName}) [${l.code}]` : `${l.name} [${l.code}]`,
        searchText: `${l.code} ${l.name} ${l.nativeName || ""}`,
      })),
    [languages]
  );

  return (
    <StandardizedSearchSelect
      value={value}
      onValueChange={(val) => onValueChange(val, languages.find((l) => l.code === val))}
      options={options}
      placeholder={placeholder}
      searchPlaceholder="Search language..."
      loading={loading}
      className={className}
    />
  );
}
