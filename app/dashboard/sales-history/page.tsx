'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Link from 'next/link'
import { salesApi, productApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { formatCurrency } from '@/lib/utils'
import {
  Search, RotateCcw, Receipt, ArrowLeft, Filter,
  ChevronLeft, ChevronRight, X, ChevronsLeft, ChevronsRight,
  RefreshCw, Minus, Plus, Calendar
} from 'lucide-react'
import Pagination from '@/components/ui/Pagination'


interface SaleItem {
  id: number
  product_name: string
  quantity: number
  refunded_quantity: number
  price: string
  refund_quantity?: number
}

interface Sale {
  id: number
  invoice_number: string
  created_at: string
  customer_name: string
  total_amount: string
  payment_method: string
  status: string
  items: SaleItem[]
}

interface Filters {
  status: string
  payment_method: string
  date_from: string
  date_to: string
  category_id: string
}

const defaultFilters: Filters = {
  status: '',
  payment_method: '',
  date_from: '',
  date_to: '',
  category_id: '',
}

export default function SalesHistoryPage() {
  const { activeStore } = useStoreState()
  const [sales, setSales] = useState<Sale[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refundingId, setRefundingId] = useState<number | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [showFilters, setShowFilters] = useState(false)
  const [refundingSale, setRefundingSale] = useState<Sale | null>(null)
  const [refundItems, setRefundItems] = useState<(SaleItem & { refund_quantity: number })[]>([])
  const [pageSize, setPageSize] = useState(10)
  const [jumpToPage, setJumpToPage] = useState('')
  const [page, setPage] = useState(1);
  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  // Reset page on filter change
  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, filters, pageSize])

  // Load categories
  useEffect(() => {
    if (activeStore) loadCategories()
  }, [activeStore])

  // Load sales
  useEffect(() => {
    if (activeStore) load()
  }, [activeStore, debouncedSearch, currentPage, filters, pageSize])

  const loadCategories = async () => {
    try {
      const { data } = await productApi.categories()
      setCategories(data.results || data)
    } catch {
      setCategories([])
    }
  }

  const load = async () => {
    if (!activeStore) return
    setLoading(true)
    try {
      const params: Record<string, any> = {
        page: currentPage,
        page_size: pageSize,
      }

      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
      if (filters.status) params.status = filters.status
      if (filters.payment_method) params.payment_method = filters.payment_method
      if (filters.date_from) params.date_from = filters.date_from
      if (filters.date_to) params.date_to = filters.date_to
      if (filters.category_id) params.category_id = filters.category_id

      const { data } = await salesApi.list(params)
      const list = data.results || data
      setSales(Array.isArray(list) ? list : [])
      const count = data.count ?? list.length
      setTotalCount(count)
      setTotalPages(Math.max(1, Math.ceil(count / pageSize)))
    } catch {
      toast.error('Could not load sales.')
      setSales([])
      setTotalCount(0)
      setTotalPages(1)
    } finally {
      setLoading(false)
    }
  }

  const handleRefund = async (sale: Sale, type: 'full' | 'partial') => {
    if (type === 'full') {
      if (!confirm(`Refund entire sale ${sale.invoice_number}? Stock will be restored.`)) return
      setRefundingId(sale.id)
      try {
        await salesApi.refund(sale.id, { type: 'full' })
        toast.success('Sale fully refunded.')
        load()
      } catch (err: any) {
        const msg = err?.response?.data?.error || err?.response?.data?.detail || 'Refund failed.'
        toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
      } finally {
        setRefundingId(null)
      }
    } else {
      setRefundingSale(sale)
      setRefundItems(sale.items.map((item) => ({
        ...item,
        refund_quantity: 0,
      })))
    }
  }

  const handlePartialRefund = async () => {
    if (!refundingSale) return
    const itemsToRefund = refundItems.filter(item => item.refund_quantity > 0)
    if (itemsToRefund.length === 0) {
      toast.error('Select items to refund.')
      return
    }
    setRefundingId(refundingSale.id)
    try {
      await salesApi.refund(refundingSale.id, {
        type: 'partial',
        items: itemsToRefund.map(item => ({
          item_id: item.id,
          quantity: item.refund_quantity,
        }))
      })
      toast.success('Partial refund processed.')
      setRefundingSale(null)
      load()
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.detail || 'Refund failed.'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    } finally {
      setRefundingId(null)
    }
  }

  const updateRefundQuantity = (itemId: number, quantity: number) => {
    setRefundItems(items =>
      items.map(item =>
        item.id === itemId
          ? { ...item, refund_quantity: Math.max(0, Math.min(quantity, item.quantity - (item.refunded_quantity || 0))) }
          : item
      )
    )
  }

  const clearFilters = () => {
    setFilters(defaultFilters)
    setSearch('')
  }

  const updateFilter = (key: keyof Filters, value: string) => {
    setFilters(f => ({ ...f, [key]: value }))
  }

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault()
    const page = parseInt(jumpToPage)
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page)
      setJumpToPage('')
    } else {
      toast.error(`Enter a page between 1 and ${totalPages}`)
    }
  }

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page)
  }

  const getPageNumbers = (): (number | 'ellipsis')[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)

    const pages: (number | 'ellipsis')[] = [1]
    if (currentPage > 4) pages.push('ellipsis')

    const start = Math.max(2, currentPage - 1)
    const end = Math.min(totalPages - 1, currentPage + 1)

    for (let i = start; i <= end; i++) {
      if (!pages.includes(i)) pages.push(i)
    }

    if (currentPage < totalPages - 3) pages.push('ellipsis')
    if (!pages.includes(totalPages)) pages.push(totalPages)

    return pages
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length
  const hasAnyFilter = activeFilterCount > 0 || search.trim().length > 0
  const currency = activeStore?.currency || 'PKR'
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalCount)

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/dashboard/sales"
            className="inline-flex items-center gap-1 text-sm font-medium mb-2 hover:underline"
            style={{ color: 'var(--primary)' }}
          >
            <ArrowLeft size={14} /> New Sale
          </Link>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>
            Sales History
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            View and manage completed sales — {totalCount.toLocaleString()} total
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => load()}
            disabled={loading}
            className="p-2 rounded-lg border hover:bg-gray-50 transition-colors disabled:opacity-50"
            style={{ borderColor: 'var(--border)' }}
            title="Refresh"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} style={{ color: 'var(--text)' }} />
          </button>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition-colors"
            style={{
              borderColor: hasAnyFilter ? 'var(--primary)' : 'var(--border)',
              color: hasAnyFilter ? 'var(--primary)' : 'var(--text)',
              background: showFilters ? 'var(--surface-2)' : 'transparent'
            }}
          >
            <Filter size={14} />
            Filters
            {activeFilterCount > 0 && (
              <span
                className="px-1.5 py-0.5 text-xs rounded-full text-white"
                style={{ background: 'var(--primary)' }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              Filter Sales
            </h3>
            {hasAnyFilter && (
              <button
                onClick={clearFilters}
                className="text-xs font-medium flex items-center gap-1 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                style={{ color: 'var(--danger)' }}
              >
                <X size={12} />
                Clear All
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Status */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => updateFilter('status', e.target.value)}
                className="input"
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="refunded">Refunded</option>
                <option value="partial_refund">Partial Refund</option>
                <option value="pending">Pending</option>
              </select>
            </div>

            {/* Payment Method */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Payment Method
              </label>
              <select
                value={filters.payment_method}
                onChange={(e) => updateFilter('payment_method', e.target.value)}
                className="input"
              >
                <option value="">All Methods</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="online">Online</option>
                <option value="credit">Credit</option>
              </select>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Category
              </label>
              <select
                value={filters.category_id}
                onChange={(e) => updateFilter('category_id', e.target.value)}
                className="input"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            {/* From Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                From Date
              </label>
              <input
                type="date"
                value={filters.date_from}
                max={filters.date_to || undefined}
                onChange={(e) => updateFilter('date_from', e.target.value)}
                className="input"
              />
            </div>

            {/* To Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                To Date
              </label>
              <input
                type="date"
                value={filters.date_to}
                min={filters.date_from || undefined}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => updateFilter('date_to', e.target.value)}
                className="input"
              />
            </div>
          </div>

          {/* Active Filter Tags */}
          {hasAnyFilter && (
            <div className="flex flex-wrap gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
              {search && (
                <FilterTag label={`Search: "${search}"`} onRemove={() => setSearch('')} />
              )}
              {filters.status && (
                <FilterTag label={`Status: ${filters.status.replace('_', ' ')}`} onRemove={() => updateFilter('status', '')} />
              )}
              {filters.payment_method && (
                <FilterTag label={`Payment: ${filters.payment_method}`} onRemove={() => updateFilter('payment_method', '')} />
              )}
              {filters.category_id && (
                <FilterTag
                  label={`Category: ${categories.find(c => c.id.toString() === filters.category_id)?.name}`}
                  onRemove={() => updateFilter('category_id', '')}
                />
              )}
              {filters.date_from && (
                <FilterTag label={`From: ${filters.date_from}`} onRemove={() => updateFilter('date_from', '')} />
              )}
              {filters.date_to && (
                <FilterTag label={`To: ${filters.date_to}`} onRemove={() => updateFilter('date_to', '')} />
              )}
            </div>
          )}
        </div>
      )}

      {/* Search and Controls */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            placeholder="Search invoice # or customer…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-9 pr-9"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-gray-100"
              style={{ color: 'var(--text-muted)' }}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium whitespace-nowrap" style={{ color: 'var(--text)' }}>
            Show:
          </span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="input w-20"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span className="text-sm" style={{ color: 'var(--text-muted)' }}>per page</span>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="animate-spin w-8 h-8 border-2 border-t-transparent rounded-full" style={{ borderColor: 'var(--primary)' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading sales...</p>
        </div>
      ) : (
        <>
          <div className="card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                    {['ID', 'Invoice', 'Date & Time', 'Customer', 'Total', 'Payment', 'Status', 'Actions'].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide whitespace-nowrap"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sales.map((s) => {
                    const { date, time } = s.created_at ? formatDate(s.created_at) : { date: '—', time: '' }
                    return (
                      <tr
                        key={s.id}
                        className="border-b transition-colors hover:bg-gray-50"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                          #{s.id}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <Receipt size={14} style={{ color: 'var(--primary)' }} />
                            {s.invoice_number}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                          {date}
                          <span className="text-xs ml-1 opacity-70">{time}</span>
                        </td>
                        <td className="px-4 py-3 max-w-[140px] truncate">
                          {s.customer_name || <span style={{ color: 'var(--text-muted)' }}>Walk-in</span>}
                        </td>
                        <td className="px-4 py-3 font-semibold" style={{ color: 'var(--primary)' }}>
                          {formatCurrency(parseFloat(s.total_amount), currency)}
                        </td>
                        <td className="px-4 py-3 capitalize" style={{ color: 'var(--text-muted)' }}>
                          {s.payment_method || 'cash'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={s.status} />
                        </td>
                        <td className="px-4 py-3">
                          {(s.status === 'completed' || s.status === 'partial_refund') && (
                            <div className="flex gap-1">
                              {s.status === 'completed' && (
                                <button
                                  disabled={refundingId === s.id}
                                  onClick={() => handleRefund(s, 'full')}
                                  className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded border transition-all disabled:opacity-50 hover:bg-red-50"
                                  style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                                >
                                  <RotateCcw size={12} />
                                  Full
                                </button>
                              )}
                              <button
                                disabled={refundingId === s.id}
                                onClick={() => handleRefund(s, 'partial')}
                                className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded border transition-all disabled:opacity-50 hover:bg-orange-50"
                                style={{ borderColor: 'var(--border)', color: '#d97706' }}
                              >
                                {s.status === 'partial_refund' ? 'More' : 'Partial'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {sales.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-16 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <Receipt size={40} style={{ color: 'var(--text-muted)', opacity: 0.3 }} />
                          <p style={{ color: 'var(--text-muted)' }}>
                            {hasAnyFilter ? 'No sales match your filters.' : 'No sales found.'}
                          </p>
                          {hasAnyFilter && (
                            <button
                              onClick={clearFilters}
                              className="text-sm font-medium hover:underline"
                              style={{ color: 'var(--primary)' }}
                            >
                              Clear all filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>


          {/* Pagination */}

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalCount={totalCount}
            startItem={startItem}
            endItem={endItem}
            onPageChange={goToPage}
            jumpToPage={jumpToPage}
            setJumpToPage={setJumpToPage}
            onJumpSubmit={handlePageJump}
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1); // reset to first page when size changes
            }}
          />


        </>
      )}

      {/* Partial Refund Modal */}
      {refundingSale && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={(e) => e.target === e.currentTarget && setRefundingSale(null)}
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-xl">
            {/* Modal Header */}
            <div className="p-5 border-b flex items-center justify-between shrink-0" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h3 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
                  Partial Refund
                </h3>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Invoice: {refundingSale.invoice_number}
                </p>
              </div>
              <button
                onClick={() => setRefundingSale(null)}
                className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
                Select items and quantities to refund. Stock will be restored automatically.
              </p>
              {refundItems.map((item) => {
                const availableQty = item.quantity - (item.refunded_quantity || 0)
                const isSelected = item.refund_quantity > 0

                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-xl transition-all"
                    style={{
                      borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                      background: isSelected ? 'rgba(59, 130, 246, 0.05)' : 'transparent'
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate" style={{ color: 'var(--text)' }}>
                        {item.product_name}
                      </p>
                      <div className="text-sm mt-1 space-x-2" style={{ color: 'var(--text-muted)' }}>
                        <span>Sold: {item.quantity}</span>
                        <span>•</span>
                        <span>Refunded: {item.refunded_quantity || 0}</span>
                        <span>•</span>
                        <span style={{ color: availableQty > 0 ? 'var(--success)' : 'var(--danger)' }}>
                          Available: {availableQty}
                        </span>
                      </div>
                      <p className="text-sm font-medium mt-1" style={{ color: 'var(--primary)' }}>
                        {formatCurrency(parseFloat(item.price), currency)} each
                        {isSelected && (
                          <span className="ml-2" style={{ color: 'var(--danger)' }}>
                            → {formatCurrency(parseFloat(item.price) * item.refund_quantity, currency)}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => updateRefundQuantity(item.id, item.refund_quantity - 1)}
                        disabled={item.refund_quantity <= 0}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border text-lg font-medium disabled:opacity-30 hover:bg-gray-50 transition-colors"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min="0"
                        max={availableQty}
                        value={item.refund_quantity}
                        onChange={(e) => updateRefundQuantity(item.id, parseInt(e.target.value) || 0)}
                        className="input w-16 text-center"
                      />
                      <button
                        onClick={() => updateRefundQuantity(item.id, item.refund_quantity + 1)}
                        disabled={item.refund_quantity >= availableQty}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border text-lg font-medium disabled:opacity-30 hover:bg-gray-50 transition-colors"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <Plus size={14} />
                      </button>
                      {availableQty > 0 && (
                        <button
                          onClick={() => updateRefundQuantity(item.id, availableQty)}
                          className="text-xs font-medium px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                          style={{ color: 'var(--primary)' }}
                        >
                          All
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t shrink-0" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}>
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                  Total Refund:
                </span>
                <span className="text-xl font-bold" style={{ color: 'var(--danger)' }}>
                  {formatCurrency(
                    refundItems.reduce((sum, item) => sum + (parseFloat(item.price) * item.refund_quantity), 0),
                    currency
                  )}
                </span>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setRefundingSale(null)}
                  className="px-4 py-2.5 text-sm font-medium rounded-lg border hover:bg-gray-50 transition-colors"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={handlePartialRefund}
                  disabled={refundingId === refundingSale.id || refundItems.every(item => item.refund_quantity === 0)}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg text-white disabled:opacity-50 transition-all hover:opacity-90"
                  style={{ background: 'var(--danger)' }}
                >
                  {refundingId === refundingSale.id ? (
                    <span className="flex items-center gap-2">
                      <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                      Processing...
                    </span>
                  ) : (
                    'Process Refund'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Helper Components
function FilterTag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full capitalize"
      style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
    >
      {label}
      <button
        onClick={onRemove}
        className="p-0.5 rounded hover:bg-gray-200 transition-colors"
      >
        <X size={12} />
      </button>
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    completed: { bg: '#dcfce7', color: '#166534' },
    refunded: { bg: '#fee2e2', color: '#991b1b' },
    partial_refund: { bg: '#fef3c7', color: '#92400e' },
    pending: { bg: '#e0e7ff', color: '#3730a3' },
  }

  const style = styles[status] || styles.pending

  return (
    <span
      className="px-2 py-0.5 rounded-full text-xs font-medium capitalize whitespace-nowrap"
      style={{ background: style.bg, color: style.color }}
    >
      {(status || 'completed').replace('_', ' ')}
    </span>
  )
}