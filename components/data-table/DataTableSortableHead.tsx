"use client";

import React from "react";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { TableHead } from "@/components/ui/table";
import type { SortOrder } from "@/hooks/use-server-table";

interface DataTableSortableHeadProps {
  label: string;
  field: string;
  sortBy: string;
  sortOrder: SortOrder;
  onSort: (field: string) => void;
  className?: string;
}

export function DataTableSortableHead({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
  className = "",
}: DataTableSortableHeadProps) {
  const isActive = sortBy === field;

  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex items-center gap-1 font-medium hover:text-slate-900 transition-colors select-none"
      >
        <span>{label}</span>
        {isActive ? (
          sortOrder === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
          )
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 opacity-70" />
        )}
      </button>
    </TableHead>
  );
}
