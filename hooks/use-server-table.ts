"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

export type SortOrder = "asc" | "desc";

export interface ServerPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalRecords?: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface UseServerTableOptions<TFilters extends Record<string, string>> {
  defaultLimit?: number;
  defaultSortBy?: string;
  defaultSortOrder?: SortOrder;
  defaultFilters?: TFilters;
  debounceMs?: number;
  syncUrl?: boolean;
}

export interface ServerTableQuery<TFilters extends Record<string, string>> {
  page: number;
  limit: number;
  search: string;
  sortBy: string;
  sortOrder: SortOrder;
  startDate: string;
  endDate: string;
  filters: TFilters;
}

const VALID_LIMITS = new Set([10, 25, 50, 100]);

export function useServerTable<TFilters extends Record<string, string> = Record<string, string>>(
  options: UseServerTableOptions<TFilters> = {}
) {
  const {
    defaultLimit = 25,
    defaultSortBy = "createdAt",
    defaultSortOrder = "desc",
    defaultFilters = {} as TFilters,
    debounceMs = 450,
    syncUrl = true,
  } = options;

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialPage = useMemo(() => {
    if (!syncUrl) return 1;
    const p = Number(searchParams.get("page"));
    return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
  }, []);

  const initialLimit = useMemo(() => {
    if (!syncUrl) return defaultLimit;
    const l = Number(searchParams.get("limit"));
    return VALID_LIMITS.has(l) ? l : defaultLimit;
  }, []);

  const initialSearch = useMemo(() => {
    if (!syncUrl) return "";
    return searchParams.get("search") || "";
  }, []);

  const initialSortBy = useMemo(() => {
    if (!syncUrl) return defaultSortBy;
    return searchParams.get("sortBy") || defaultSortBy;
  }, []);

  const initialSortOrder = useMemo<SortOrder>(() => {
    if (!syncUrl) return defaultSortOrder;
    const o = searchParams.get("sortOrder");
    return o === "asc" || o === "desc" ? o : defaultSortOrder;
  }, []);

  const initialStartDate = useMemo(() => {
    if (!syncUrl) return "";
    return searchParams.get("startDate") || "";
  }, []);

  const initialEndDate = useMemo(() => {
    if (!syncUrl) return "";
    return searchParams.get("endDate") || "";
  }, []);

  const initialFilters = useMemo<TFilters>(() => {
    const out = { ...defaultFilters } as Record<string, string>;
    if (syncUrl) {
      for (const key of Object.keys(defaultFilters)) {
        const val = searchParams.get(key);
        if (val !== null) {
          out[key] = val;
        }
      }
    }
    return out as TFilters;
  }, []);

  const [page, setPageState] = useState<number>(initialPage);
  const [limit, setLimitState] = useState<number>(initialLimit);
  const [searchInput, setSearchInput] = useState<string>(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialSearch);
  const [sortBy, setSortByState] = useState<string>(initialSortBy);
  const [sortOrder, setSortOrderState] = useState<SortOrder>(initialSortOrder);
  const [startDate, setStartDateState] = useState<string>(initialStartDate);
  const [endDate, setEndDateState] = useState<string>(initialEndDate);
  const [filters, setFiltersState] = useState<TFilters>(initialFilters);

  const abortRef = useRef<AbortController | null>(null);

  // Debounce search input
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPageState(1);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch, debounceMs]);

  // Sync URL query params
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams();
    if (page > 1) params.set("page", String(page));
    if (limit !== defaultLimit) params.set("limit", String(limit));
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (sortBy !== defaultSortBy) params.set("sortBy", sortBy);
    if (sortOrder !== defaultSortOrder) params.set("sortOrder", sortOrder);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    for (const [k, v] of Object.entries(filters)) {
      if (v && v !== defaultFilters[k]) {
        params.set(k, v);
      }
    }

    const qs = params.toString();
    const target = qs ? `${pathname}?${qs}` : pathname;
    router.replace(target, { scroll: false });
  }, [page, limit, debouncedSearch, sortBy, sortOrder, startDate, endDate, filters, syncUrl, pathname, router]);

  const setPage = useCallback((nextPage: number) => {
    setPageState(Math.max(1, nextPage));
  }, []);

  const setLimit = useCallback((nextLimit: number) => {
    setLimitState(VALID_LIMITS.has(nextLimit) ? nextLimit : defaultLimit);
    setPageState(1);
  }, [defaultLimit]);

  const setFilter = useCallback(<K extends keyof TFilters>(key: K, value: TFilters[K]) => {
    setFiltersState((prev) => {
      if (prev[key] === value) return prev;
      return { ...prev, [key]: value };
    });
    setPageState(1);
  }, []);

  const setStartDate = useCallback((val: string) => {
    setStartDateState(val);
    setPageState(1);
  }, []);

  const setEndDate = useCallback((val: string) => {
    setEndDateState(val);
    setPageState(1);
  }, []);

  const toggleSort = useCallback((field: string) => {
    setSortByState((prevField) => {
      if (prevField === field) {
        setSortOrderState((prevOrder) => (prevOrder === "asc" ? "desc" : "asc"));
        return prevField;
      }
      setSortOrderState("desc");
      return field;
    });
    setPageState(1);
  }, []);

  const resetFilters = useCallback(() => {
    setSearchInput("");
    setDebouncedSearch("");
    setStartDateState("");
    setEndDateState("");
    setFiltersState({ ...defaultFilters });
    setSortByState(defaultSortBy);
    setSortOrderState(defaultSortOrder);
    setLimitState(defaultLimit);
    setPageState(1);
  }, [defaultFilters, defaultSortBy, defaultSortOrder, defaultLimit]);

  const getAbortSignal = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    return controller.signal;
  }, []);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  const queryParams = useMemo<ServerTableQuery<TFilters>>(
    () => ({
      page,
      limit,
      search: debouncedSearch,
      sortBy,
      sortOrder,
      startDate,
      endDate,
      filters,
    }),
    [page, limit, debouncedSearch, sortBy, sortOrder, startDate, endDate, filters]
  );

  const hasActiveFilters = useMemo(() => {
    if (searchInput.trim() !== "") return true;
    if (startDate !== "" || endDate !== "") return true;
    return Object.entries(filters).some(([k, v]) => v !== (defaultFilters[k] ?? ""));
  }, [searchInput, startDate, endDate, filters, defaultFilters]);

  return {
    queryParams,
    page,
    limit,
    searchInput,
    debouncedSearch,
    sortBy,
    sortOrder,
    startDate,
    endDate,
    filters,
    hasActiveFilters,
    setPage,
    setLimit,
    setSearchInput,
    setFilter,
    setStartDate,
    setEndDate,
    toggleSort,
    resetFilters,
    getAbortSignal,
  };
}
