"use client";

import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  startItem: number;
  endItem: number;

  onPageChange: (page: number) => void;

  // Jump
  jumpToPage: string;
  setJumpToPage: (value: string) => void;
  onJumpSubmit: (e: React.FormEvent) => void;

  // Page Size
  pageSize: number;
  onPageSizeChange: (size: number) => void;
};

export default function Pagination({
  currentPage,
  totalPages,
  totalCount,
  startItem,
  endItem,
  onPageChange,
  jumpToPage,
  setJumpToPage,
  onJumpSubmit,
  pageSize,
  onPageSizeChange,
}: PaginationProps) {
  const getPageNumbers = () => {
    const pages: (number | "ellipsis")[] = [];
    const delta = 2;

    const rangeStart = Math.max(2, currentPage - delta);
    const rangeEnd = Math.min(totalPages - 1, currentPage + delta);

    pages.push(1);

    if (rangeStart > 2) pages.push("ellipsis");

    for (let i = rangeStart; i <= rangeEnd; i++) {
      pages.push(i);
    }

    if (rangeEnd < totalPages - 1) pages.push("ellipsis");

    if (totalPages > 1) pages.push(totalPages);

    return pages;
  };

  if (totalCount === 0) return null;

  return (
    <div className="flex flex-col lg:flex-row items-center justify-between gap-4 pt-2">
      
      {/* LEFT: Summary + Page Size */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Showing <strong>{startItem.toLocaleString()}</strong> –{" "}
          <strong>{endItem.toLocaleString()}</strong> of{" "}
          <strong>{totalCount.toLocaleString()}</strong> sales
        </p>

        {/* Page Size Selector */}
        <div className="flex items-center gap-2 text-sm">
          <span style={{ color: "var(--text-muted)" }}>Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="border rounded-lg px-2 py-1 text-sm"
            style={{ borderColor: "var(--border)", background: "transparent" }}
          >
            {[10, 20, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* RIGHT: Navigation */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="flex items-center gap-1">
            {/* First */}
            <button
              onClick={() => onPageChange(1)}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border disabled:opacity-30 hover:bg-gray-50"
              style={{ borderColor: "var(--border)" }}
            >
              <ChevronsLeft size={16} />
            </button>

            {/* Prev */}
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border disabled:opacity-30 hover:bg-gray-50"
              style={{ borderColor: "var(--border)" }}
            >
              <ChevronLeft size={16} />
            </button>

            {/* Pages */}
            <div className="hidden md:flex items-center gap-1">
              {getPageNumbers().map((page, idx) =>
                page === "ellipsis" ? (
                  <span key={idx} className="px-2">…</span>
                ) : (
                  <button
                    key={page}
                    onClick={() => onPageChange(page)}
                    className="min-w-[36px] h-9 px-3 text-sm rounded-lg border"
                    style={{
                      borderColor:
                        page === currentPage
                          ? "var(--primary)"
                          : "var(--border)",
                      background:
                        page === currentPage
                          ? "var(--primary)"
                          : "transparent",
                      color:
                        page === currentPage ? "white" : "var(--text)",
                    }}
                  >
                    {page}
                  </button>
                )
              )}
            </div>

            {/* Mobile */}
            <span className="md:hidden px-3 text-sm">
              {currentPage} / {totalPages}
            </span>

            {/* Next */}
            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border disabled:opacity-30 hover:bg-gray-50"
              style={{ borderColor: "var(--border)" }}
            >
              <ChevronRight size={16} />
            </button>

            {/* Last */}
            <button
              onClick={() => onPageChange(totalPages)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border disabled:opacity-30 hover:bg-gray-50"
              style={{ borderColor: "var(--border)" }}
            >
              <ChevronsRight size={16} />
            </button>
          </div>

          {/* Jump */}
          <form onSubmit={onJumpSubmit} className="flex items-center gap-2">
            <span className="text-sm">Go to:</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpToPage}
              onChange={(e) => setJumpToPage(e.target.value)}
              className="input w-16 text-center"
            />
            <button type="submit" className="px-3 py-1 border rounded-lg">
              Go
            </button>
          </form>
        </div>
      )}
    </div>
  );
}