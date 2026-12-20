"use client";

import React from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ServerPaginationMeta } from "@/hooks/use-server-table";

interface DataTablePaginationProps {
  pagination: ServerPaginationMeta;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  pageSizeOptions?: number[];
  loading?: boolean;
}

export function DataTablePagination({
  pagination,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 25, 50, 100],
  loading = false,
}: DataTablePaginationProps) {
  const totalRecords = pagination.totalRecords ?? pagination.total ?? 0;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const currentPage = Math.min(Math.max(1, pagination.page || 1), totalPages);
  const limit = pagination.limit || 25;

  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endRecord = Math.min(currentPage * limit, totalRecords);

  const hasPrevious = pagination.hasPreviousPage ?? currentPage > 1;
  const hasNext = pagination.hasNextPage ?? currentPage < totalPages;

  // Build compact page number list with ellipsis
  const pageNumbers: (number | "...")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (currentPage > 3) pageNumbers.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pageNumbers.push(i);
    if (currentPage < totalPages - 2) pageNumbers.push("...");
    pageNumbers.push(totalPages);
  }

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/60 text-xs text-slate-600">
      <div className="flex items-center gap-4">
        <span>
          Showing{" "}
          <span className="font-semibold text-slate-900">
            {startRecord.toLocaleString()}–{endRecord.toLocaleString()}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-slate-900">
            {totalRecords.toLocaleString()}
          </span>{" "}
          records
        </span>

        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Rows per page:</span>
            <select
              value={limit}
              disabled={loading}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-7 p-0"
          disabled={loading || !hasPrevious}
          onClick={() => onPageChange(1)}
          title="First page"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 gap-1"
          disabled={loading || !hasPrevious}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </Button>

        <div className="hidden md:flex items-center gap-1 mx-1">
          {pageNumbers.map((item, idx) =>
            item === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">
                ...
              </span>
            ) : (
              <Button
                key={item}
                variant={item === currentPage ? "default" : "outline"}
                size="sm"
                className="h-7 min-w-[28px] px-2 text-xs"
                disabled={loading}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            )
          )}
        </div>

        <span className="md:hidden px-2 font-medium text-slate-700">
          Page {currentPage} / {totalPages}
        </span>

        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 gap-1"
          disabled={loading || !hasNext}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-7 p-0"
          disabled={loading || !hasNext}
          onClick={() => onPageChange(totalPages)}
          title="Last page"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
